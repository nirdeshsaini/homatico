<?php
/* Read-only MCP server (Streamable HTTP, stateless) over the public pages of homatico.com. */
declare(strict_types=1);
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Accept, MCP-Protocol-Version, Mcp-Session-Id');
header('Cache-Control: no-store');

const VERSIONS = ['2025-06-18', '2025-03-26'];

function send(?array $body, int $status = 200): never {
    http_response_code($status);
    if ($body !== null) {
        header('Content-Type: application/json');
        echo json_encode($body, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }
    exit;
}
function fail(mixed $id, int $code, string $message, int $status = 200): never {
    send(['jsonrpc' => '2.0', 'id' => $id, 'error' => ['code' => $code, 'message' => $message]], $status);
}
function pages(): array {
    return json_decode((string) file_get_contents(__DIR__ . '/assets/data/pages.json'), true) ?: [];
}
function markdown(array $page): string {
    return (string) @file_get_contents(__DIR__ . '/' . ltrim($page['path'], '/') . 'index.md');
}

$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
if ($method === 'OPTIONS') send(null, 204);
if ($method !== 'POST') { header('Allow: POST, OPTIONS'); fail(null, -32000, 'Use POST with a JSON-RPC message.', 405); }

$raw = (string) file_get_contents('php://input', false, null, 0, 65537);
if (strlen($raw) > 65536) fail(null, -32600, 'Request too large.', 413);
$msg = json_decode($raw, true);
if (json_last_error() !== JSON_ERROR_NONE) fail(null, -32700, 'Parse error.', 400);
if (!is_array($msg) || !is_string($msg['method'] ?? null)) fail(null, -32600, 'Invalid request.', 400);
if (!array_key_exists('id', $msg)) send(null, 202);
$id = $msg['id'];
$params = is_array($msg['params'] ?? null) ? $msg['params'] : [];

$tools = [
    ['name' => 'search_pages',
     'description' => 'Search the public pages of homatico.com. Returns titles, URLs, page paths and summaries.',
     'inputSchema' => ['type' => 'object', 'properties' => ['query' => ['type' => 'string', 'description' => 'Words to look for, e.g. "motorised curtains"']], 'required' => ['query']],
     'annotations' => ['readOnlyHint' => true]],
    ['name' => 'get_page',
     'description' => 'Read one page of homatico.com as Markdown.',
     'inputSchema' => ['type' => 'object', 'properties' => ['path' => ['type' => 'string', 'description' => 'Page path from search_pages, e.g. "/about-us/"']], 'required' => ['path']],
     'annotations' => ['readOnlyHint' => true]],
];

switch ($msg['method']) {
    case 'initialize':
        $asked = $params['protocolVersion'] ?? '';
        $result = ['protocolVersion' => in_array($asked, VERSIONS, true) ? $asked : VERSIONS[0],
                   'capabilities' => ['tools' => new stdClass()],
                   'serverInfo' => ['name' => 'homatico', 'title' => 'Homatico', 'version' => '1.0.0'],
                   'instructions' => 'Read-only access to the public pages of Homatico, a smart automation company in Bengaluru, India.'];
        break;
    case 'ping':
        $result = new stdClass();
        break;
    case 'tools/list':
        $result = ['tools' => $tools];
        break;
    case 'tools/call':
        $args = is_array($params['arguments'] ?? null) ? $params['arguments'] : [];
        $error = false;
        if (($params['name'] ?? '') === 'search_pages') {
            $query = is_string($args['query'] ?? null) ? $args['query'] : '';
            $words = array_slice(array_unique(preg_split('/[^a-z0-9]+/', strtolower($query), -1, PREG_SPLIT_NO_EMPTY)), 0, 10);
            $hits = [];
            foreach (pages() as $p) {
                $head = strtolower($p['title'] . ' ' . $p['description']);
                $body = strtolower(markdown($p));
                $score = 0;
                foreach ($words as $w) $score += (str_contains($head, $w) ? 5 : 0) + (str_contains($body, $w) ? 1 : 0);
                if ($score > 0) $hits[] = [$score, $p];
            }
            usort($hits, fn($a, $b) => $b[0] <=> $a[0]);
            $text = implode("\n\n", array_map(fn($h) => "{$h[1]['title']}\n{$h[1]['url']}\npath: {$h[1]['path']}\n{$h[1]['description']}", array_slice($hits, 0, 8)));
            if ($text === '') $text = 'No matching page.';
        } elseif (($params['name'] ?? '') === 'get_page') {
            $text = '';
            $path = is_string($args['path'] ?? null) ? $args['path'] : '';
            $want = trim($path, '/');
            foreach (pages() as $p) if (trim($p['path'], '/') === $want) $text = markdown($p);
            if ($path === '' || $text === '') { $error = true; $text = 'Unknown page. Use search_pages to find a path.'; }
        } else {
            fail($id, -32602, 'Unknown tool.');
        }
        $result = ['content' => [['type' => 'text', 'text' => $text]], 'isError' => $error];
        break;
    default:
        fail($id, -32601, 'Method not found.');
}
send(['jsonrpc' => '2.0', 'id' => $id, 'result' => $result]);
