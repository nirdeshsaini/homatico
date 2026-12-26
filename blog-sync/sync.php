<?php
/* Publishes every article in the blog feed as a static page under /blogs/<slug>/.
   Runs from cron. Usage: php sync.php [--root=/path/to/public_html] [--feed=/path/to/feed.json]
   If the feed cannot be read completely, nothing on the site is changed. */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
set_error_handler(function ($no, $msg, $file, $line) { if (error_reporting() & $no) throw new ErrorException($msg, 0, $no, $file, $line); return true; });

const FEED = 'https://script.google.com/macros/s/AKfycby-pVLEnQAiElXc9s-B8YTztKllNcMo1hI3i_Rj0-swWsdLlC9h4YgwTnVw1A0x23wPGA/exec';
const SITE = 'https://homatico.com';
$opt = getopt('', ['root:', 'feed:']);
$root = rtrim($opt['root'] ?? dirname(__DIR__) . '/public_html', '/');
$tpl = __DIR__ . '/templates';
$manifestFile = "$root/blogs/.articles.json";
$lock = fopen(__DIR__ . '/sync.lock', 'c');
if (!flock($lock, LOCK_EX | LOCK_NB)) exit("Another sync is running.\n");

function stop(string $why): never { fwrite(STDERR, date('c') . " Nothing changed: $why\n"); exit(1); }
function e(mixed $s): string { return htmlspecialchars((string) $s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8'); }
function one(mixed $s): string { return trim((string) preg_replace('/\s+/u', ' ', (string) $s)); }

function feed(string $query): array {
    global $opt;
    if (isset($opt['feed'])) {
        $all = json_decode((string) file_get_contents($opt['feed']), true);
        if ($query === '') return $all;
        parse_str($query, $q);
        foreach ($all['blogs'] as $b) if ($b['slug'] === $q['slug']) return ['success' => true, 'blog' => $b];
        return ['success' => false];
    }
    $c = curl_init(FEED . ($query === '' ? '' : "?$query"));
    curl_setopt_array($c, [CURLOPT_RETURNTRANSFER => true, CURLOPT_FOLLOWLOCATION => true, CURLOPT_MAXREDIRS => 5, CURLOPT_CONNECTTIMEOUT => 15, CURLOPT_TIMEOUT => 60, CURLOPT_PROTOCOLS => CURLPROTO_HTTPS]);
    $body = curl_exec($c);
    $code = curl_getinfo($c, CURLINFO_RESPONSE_CODE);
    if ($body === false || $code !== 200) stop("the blog feed answered HTTP $code " . curl_error($c));
    $data = json_decode($body, true);
    if (!is_array($data)) stop('the blog feed did not return JSON.');
    return $data;
}

/* Keep only plain text formatting, without attributes (same rule as the old in-browser version). */
function clean(DOMNode $n): string {
    if ($n instanceof DOMText) return htmlspecialchars($n->data, ENT_NOQUOTES | ENT_SUBSTITUTE, 'UTF-8');
    if (!$n instanceof DOMElement || in_array($n->tagName, ['script', 'style', 'iframe', 'object', 'template', 'noscript'], true)) return '';
    $in = '';
    foreach ($n->childNodes as $c) $in .= clean($c);
    $t = $n->tagName;
    if ($t === 'br') return ' ';
    if ($t === 'h1') $t = 'h2';
    return in_array($t, ['p', 'h2', 'h3', 'ul', 'ol', 'li', 'strong', 'em'], true) ? "<$t>$in</$t>" : $in;
}
function dom(string $html): DOMElement {
    $d = new DOMDocument();
    @$d->loadHTML('<?xml encoding="utf-8"?><html><body><div>' . $html . '</div></body></html>', LIBXML_NONET);
    return $d->getElementsByTagName('div')->item(0);
}
function md(DOMNode $n, string $mark = '- '): string {
    if ($n instanceof DOMText) return (string) preg_replace('/\s+/u', ' ', $n->data);
    if (!$n instanceof DOMElement) return '';
    if ($n->tagName === 'ul' || $n->tagName === 'ol') {
        $out = ''; $i = 0;
        foreach ($n->childNodes as $c) if ($c instanceof DOMElement) $out .= ($n->tagName === 'ol' ? (++$i) . '. ' : '- ') . trim(md($c)) . "\n";
        return "\n$out\n";
    }
    $in = '';
    foreach ($n->childNodes as $c) $in .= md($c);
    return match ($n->tagName) {
        'h2' => "\n## " . trim($in) . "\n\n", 'h3' => "\n### " . trim($in) . "\n\n", 'p' => trim($in) . "\n\n",
        'strong' => trim($in) === '' ? '' : '**' . trim($in) . '**' . (str_ends_with($in, ' ') ? ' ' : ''),
        'em' => trim($in) === '' ? '' : '*' . trim($in) . '*', default => $in,
    };
}
function image(array $b): string {
    $given = trim((string) ($b['imagePath'] ?? ''));
    if (preg_match('#^/?images/[\w./-]+$#', $given)) return '/' . ltrim($given, '/');
    if (preg_match('#^https://[^\s"\'<>]+$#', $given)) return $given;
    $s = strtolower(implode(' ', [$b['category'] ?? '', $b['title'] ?? '', $b['primaryKeyword'] ?? '', $b['secondaryKeywords'] ?? '']));
    foreach ([
        'security' => 'cctv|security|surveillance|video analytics|facial|access control|smart lock|door lock|biometric|intrusion',
        'networking' => 'network|wi-fi|wifi|thread|matter|router|ethernet|connectivity|infrastructure',
        'lighting' => 'light|lighting|dimming|illumination|human centric|occupancy sensing|motion sensing',
        'av' => 'av|audio|video conferencing|theatre|theater|cinema|sound|speaker|display|commercial av',
        'energy' => 'energy|hvac|climate|efficiency|sustain|solar|power management|air conditioning',
        'automation' => 'automation|smart home|smart living|curtain|blind|shade|scene|knx|connected home',
    ] as $name => $re) if (preg_match("/$re/", $s)) return "/images/generated/blog-$name.png";
    return '/images/generated/blog-default.png';
}
function sources(string $raw): array {
    $names = [];
    foreach (preg_split('/\n+/', $raw) as $line) {
        if (($line = trim($line)) === '') continue;
        $parts = array_values(array_filter(array_map('trim', explode('|', $line)), fn($x) => $x !== ''));
        $name = $parts[1] ?? '';
        if ($name === '' && preg_match('#https?://([^/\s]+)#i', $line, $m)) $name = $m[1];
        if ($name === '') $name = $line;
        $name = trim((string) preg_replace('/^www\./', '', $name));
        $names[strtolower($name)] ??= $name;
    }
    return array_slice(array_values($names), 0, 12);
}
function template(string $file): string { global $tpl; return (string) file_get_contents("$tpl/$file"); }
function put(string $html, string $old, string $new): string {
    if (substr_count($html, $old) !== 1) stop('template marker not found: ' . substr($old, 0, 50));
    return str_replace($old, $new, $html);
}

/* ---------- read the feed ---------- */
$list = feed('');
if (($list['success'] ?? false) !== true || !is_array($list['blogs'] ?? null)) stop('the blog feed reported an error.');
$previous = is_file($manifestFile) ? (json_decode((string) file_get_contents($manifestFile), true) ?: []) : [];
$raw = [];
foreach ($list['blogs'] as $b) {
    $slug = (string) ($b['slug'] ?? '');
    if (!preg_match('/^[a-z0-9][a-z0-9-]{0,180}$/', $slug)) { fwrite(STDERR, "Skipped an article with an unusable slug.\n"); continue; }
    if (!isset($b['articleHtml'], $b['faq'], $b['metaDescription'])) {
        $b = feed('slug=' . rawurlencode($slug))['blog'] ?? null;
        if (!is_array($b)) stop("the feed lists $slug but does not return it.");
    }
    $raw[$slug] = $b;
}
// The feed may list only recent articles: drop a page only when the feed no longer returns that article.
foreach ($previous as $slug) if (!isset($raw[$slug])) {
    $b = feed('slug=' . rawurlencode($slug))['blog'] ?? null;
    if (is_array($b)) $raw[$slug] = $b;
}

/* ---------- build everything in memory ---------- */
$articles = []; $files = [];
foreach ($raw as $slug => $b) {
    $slug = (string) $slug;
    $title = one($b['title'] ?? '');
    $body = clean(dom((string) ($b['articleHtml'] ?? '')));
    $time = strtotime((string) ($b['publishDate'] ?? ''));
    if ($title === '' || strlen(strip_tags($body)) < 50 || !$time) { fwrite(STDERR, "Skipped $slug: title, text or date missing.\n"); continue; }
    $when = (new DateTimeImmutable("@$time"))->setTimezone(new DateTimeZone('Asia/Kolkata'));
    $a = ['slug' => $slug, 'path' => "/blogs/$slug/", 'url' => SITE . "/blogs/$slug/", 'title' => $title,
          'category' => one($b['category'] ?? '') ?: 'Technology', 'excerpt' => one($b['excerpt'] ?? ''),
          'date' => $when->format('j M Y'), 'iso' => $when->format('c'), 'day' => $when->format('Y-m-d'), 'time' => $time,
          'image' => image($b), 'alt' => one($b['imageAltText'] ?? '') ?: $title];
    $a['description'] = one($b['metaDescription'] ?? '') ?: ($a['excerpt'] ?: $title);
    $head = preg_replace('/\s*\|\s*Homatico\s*$/i', '', one($b['metaTitle'] ?? '')) ?: $title;
    $faq = [];
    foreach (is_array($b['faq'] ?? null) ? $b['faq'] : [] as $f) if (one($f['question'] ?? '') !== '' && one($f['answer'] ?? '') !== '') $faq[] = [one($f['question']), one($f['answer'])];
    $src = sources((string) ($b['sources'] ?? ''));

    $abs = str_starts_with($a['image'], '/') ? SITE . $a['image'] : $a['image'];
    $org = ['@type' => 'Organization', '@id' => SITE . '/#organization', 'name' => 'Homatico', 'url' => SITE . '/'];
    $graph = [
        ['@type' => 'BlogPosting', '@id' => $a['url'] . '#article', 'headline' => $title, 'description' => $a['description'], 'articleSection' => $a['category'],
         'datePublished' => $a['iso'], 'image' => $abs, 'url' => $a['url'], 'mainEntityOfPage' => $a['url'], 'inLanguage' => 'en', 'author' => $org, 'publisher' => $org],
        ['@type' => 'BreadcrumbList', 'itemListElement' => [
            ['@type' => 'ListItem', 'position' => 1, 'name' => 'Home', 'item' => SITE . '/'],
            ['@type' => 'ListItem', 'position' => 2, 'name' => 'Insights & Technology', 'item' => SITE . '/blogs/'],
            ['@type' => 'ListItem', 'position' => 3, 'name' => $title, 'item' => $a['url']]]],
    ];
    if ($faq) $graph[] = ['@type' => 'FAQPage', 'mainEntity' => array_map(fn($f) => ['@type' => 'Question', 'name' => $f[0], 'acceptedAnswer' => ['@type' => 'Answer', 'text' => $f[1]]], $faq)];

    $main = '<img class="blog-hero-image" src="' . e($a['image']) . '" alt="' . e($a['alt']) . '"><div class="blog-article-wrap"><article class="blog-article-content">' . $body . '</article>';
    if ($faq) $main .= '<section class="blog-faq"><h2>Frequently asked questions</h2>' . implode('', array_map(fn($f) => '<details><summary>' . e($f[0]) . '</summary><p>' . e($f[1]) . '</p></details>', $faq)) . '</section>';
    if ($src) $main .= '<section class="blog-sources"><h3>Sources</h3><ul class="blog-source-list">' . implode('', array_map(fn($s) => '<li>' . e($s) . '</li>', $src)) . '</ul></section>';
    $main .= '</div>';

    $files["blogs/$slug/index.html"] = strtr(template('article.html'), [
        '%%TITLE%%' => e($head), '%%DESCRIPTION%%' => e($a['description']), '%%URL%%' => e($a['url']),
        '%%JSONLD%%' => json_encode(['@context' => 'https://schema.org', '@graph' => $graph], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_HEX_TAG | JSON_THROW_ON_ERROR),
        '%%HEAD%%' => '<div class="blog-meta">' . e($a['category']) . ' · ' . e($a['date']) . '</div><h1>' . e($title) . '</h1><p class="lead">' . e($a['excerpt']) . '</p>',
        '%%BODY%%' => $main]);
    $text = "# $title\n\n{$a['category']} · {$a['date']}\n\n{$a['excerpt']}\n\n" . md(dom($body));
    if ($faq) $text .= "\n## Frequently asked questions\n\n" . implode('', array_map(fn($f) => "### {$f[0]}\n\n{$f[1]}\n\n", $faq));
    if ($src) $text .= "\n## Sources\n\n- " . implode("\n- ", $src) . "\n";
    $files["blogs/$slug/index.md"] = trim((string) preg_replace('/\n{3,}/', "\n\n", $text)) . "\n\n---\n\nSource: {$a['url']}\nContact: +91 861 893 1611, contact@homatico.com, " . SITE . "/contact/\n";
    $articles[] = $a;
}
usort($articles, fn($x, $y) => $y['time'] <=> $x['time'] ?: strcmp($x['slug'], $y['slug']));

$html = template('blogs.html'); $listMd = template('blogs.md'); $map = template('sitemap.xml'); $llms = template('llms.txt');
$pages = json_decode(template('pages.json'), true, 512, JSON_THROW_ON_ERROR);
if ($articles) {
    $cards = ''; $lines = ''; $urls = '';
    foreach ($articles as $a) {
        $cards .= '<article class="blog-card" data-category="' . e($a['category']) . '"><img loading="lazy" src="' . e($a['image']) . '" alt="' . e($a['alt']) . '"><div class="blog-card-body"><div class="blog-meta">' . e($a['category']) . ' · ' . e($a['date']) . '</div><h3>' . e($a['title']) . '</h3><p>' . e($a['excerpt']) . '</p><a class="blog-read" href="' . $a['path'] . '">Read insight →</a></div></article>';
        $lines .= "- [{$a['title']}]({$a['url']}): {$a['description']}\n";
        $urls .= "  <url><loc>{$a['url']}</loc><lastmod>{$a['day']}</lastmod></url>\n";
        $pages[] = ['path' => $a['path'], 'url' => $a['url'], 'title' => $a['title'], 'description' => $a['description']];
    }
    $filters = '';
    foreach (array_unique(array_column($articles, 'category')) as $c) $filters .= '<button class="blog-filter" data-cat="' . e($c) . '">' . e($c) . '</button>';
    $html = put($html, 'data-cat="All">All</button>', 'data-cat="All">All</button>' . $filters);
    $html = put($html, '<div class="blog-loading">Loading the latest Homatico insights…</div>', $cards);
    $listMd = put($listMd, "\n---\n", "\n## Articles\n\n$lines\n---\n");
    $map = put($map, '</urlset>', "$urls</urlset>");
    $llms = put($llms, "\n## Legal\n", "\n## Insights\n\n$lines\n## Legal\n");
}
$files['blogs/index.html'] = $html; $files['blogs/index.md'] = $listMd; $files['sitemap.xml'] = $map; $files['llms.txt'] = $llms;
$files['assets/data/pages.json'] = json_encode($pages, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR) . "\n";
$slugs = array_column($articles, 'slug');
$files['blogs/.articles.json'] = json_encode($slugs) . "\n";

/* ---------- write what changed ---------- */
$changed = 0;
foreach ($files as $name => $content) {
    $path = "$root/$name";
    if (is_file($path) && file_get_contents($path) === $content) continue;
    if (!is_dir(dirname($path))) mkdir(dirname($path), 0755, true);
    file_put_contents("$path.tmp", $content); chmod("$path.tmp", 0644); rename("$path.tmp", $path);
    $changed++;
}
$removed = 0;
foreach (array_diff($previous, $slugs) as $slug) if (preg_match('/^[a-z0-9][a-z0-9-]{0,180}$/', (string) $slug)) {
    foreach (['index.html', 'index.md'] as $f) if (is_file("$root/blogs/$slug/$f")) unlink("$root/blogs/$slug/$f");
    if (is_dir("$root/blogs/$slug")) @rmdir("$root/blogs/$slug");
    $removed++;
}
$line = date('c') . ' ' . count($articles) . " articles, $changed files written, $removed removed\n";
file_put_contents(__DIR__ . '/last-run.txt', $line);
echo $line;
