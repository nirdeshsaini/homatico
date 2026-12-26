# homatico.com

Static site for https://homatico.com, built with Node.js and hosted on Hostinger.

## Layout

- `original/index.html`: page content, styles and scripts. The build reads everything from here.
- `src/`: `.htaccess` rules, the MCP endpoint (`mcp.php`), in-browser agent tools (`webmcp.js`) and the blog sync.
- `build.js`: turns the above into `site/` and `blog-sync/`. Do not edit those two folders by hand.
- `site/`: goes into `public_html` on the server.
- `blog-sync/`: goes next to `public_html`, not inside it.

Images are not in this repository. They exist only on the server, in `public_html/images`.

## Build

```bash
npm ci
```

```bash
npm run build
```

## Deploy

1. Copy the contents of `site/` over `public_html`, including `.htaccess` and `.well-known`. Leave `images/` in place.
2. Copy `blog-sync/` next to `public_html`.
3. Run `php blog-sync/sync.php` on the server. A fresh build has no blog articles until this runs.

## Blog

A cron job on the server runs `blog-sync/sync.php` hourly (minute 17). It reads the published articles from the Google Sheet feed and writes them to `/blogs/<slug>/`, then updates the blog list, sitemap, `llms.txt` and `pages.json`. If the feed cannot be read, it changes nothing.
