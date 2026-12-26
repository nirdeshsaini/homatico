# homatico.com

Static site for https://homatico.com, built with Node.js and hosted on Hostinger.

## Making a change

Edit the source, push to `main`, and it goes live within about 10 minutes:

1. GitHub Actions (`.github/workflows/deploy.yml`) builds the site, checks it and commits the result to the `live` branch. If the build fails, nothing is published.
2. A cron job on the server runs `auto-deploy/deploy.sh` every 5 minutes. When `live` has a new commit, it copies the build to `public_html`, reruns the blog sync and checks that the site answers. If it does not, the previous build is restored.

Do not edit the `live` branch by hand. To undo a change, revert its commit on `main`.

## Layout

- `original/index.html`: page content, styles and scripts. The build reads everything from here.
- `src/`: `.htaccess` rules, the MCP endpoint (`mcp.php`), in-browser agent tools (`webmcp.js`), the blog sync and the deploy script.
- `build.js`: turns the above into `site/` and `blog-sync/`, which are not committed on `main`.

Images are not in this repository. They exist only on the server, in `public_html/images`, and deployments leave them alone.

## Build locally

```bash
npm ci
```

```bash
npm run build
```

## On the server

In `domains/homatico.com/`, outside the public folder:

- `auto-deploy/deploy.log`: what was published and when.
- `auto-deploy/paused`: create this file to stop deployments, delete it to resume.
- `auto-deploy/deploy.sh`: a copy of `src/auto-deploy/deploy.sh`. It does not update itself: after changing it here, copy it to the server.

## Blog

A cron job on the server runs `blog-sync/sync.php` hourly (minute 17). It reads the published articles from the Google Sheet feed and writes them to `/blogs/<slug>/`, then updates the blog list, sitemap, `llms.txt` and `pages.json`. If the feed cannot be read, it changes nothing.
