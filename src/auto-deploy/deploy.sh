#!/bin/bash
# Puts the newest build from the "live" branch on the website. Runs from cron every 5 minutes.
# Installed on the server in domains/homatico.com/auto-deploy/ (outside the public folder).
# It only touches files that come from the build: images/ and blog articles are left alone.
# To pause deployments, create a file called "paused" next to this script.
set -euo pipefail
HERE=$(cd "$(dirname "$0")" && pwd)
ROOT=${ROOT:-$(dirname "$HERE")/public_html}
SYNC=${SYNC:-$(dirname "$HERE")/blog-sync}
REPO=${REPO:-https://github.com/nirdeshsaini/homatico}
URL=${URL:-https://homatico.com}
PHP=${PHP:-/usr/bin/php}
SYNC_ARGS=${SYNC_ARGS:-}
export GIT_TERMINAL_PROMPT=0
cd "$HERE"
exec 9>lock; flock -n 9 || exit 0
[ ! -e paused ] || exit 0
log() { echo "$(date -u +%FT%TZ) $*" | tee -a deploy.log; }
trap 'code=$?; [ $code = 0 ] || log "Run ended with an error (exit $code)."' EXIT

new=$(timeout 60 git ls-remote "$REPO" refs/heads/live | cut -f1) || { log "GitHub could not be reached; trying again later."; exit 1; }
[[ "$new" =~ ^[0-9a-f]{40}$ ]] || { log "The live branch was not found."; exit 1; }
[ "$new" != "$(cat deployed 2>/dev/null || true)" ] || exit 0
[ "$new" != "$(cat rejected 2>/dev/null || true)" ] || exit 0
reject() { echo "$new" > rejected; log "Build ${new:0:7} rejected: $*"; exit 1; }

rm -rf ./next
timeout 120 git clone -q --depth 1 --branch live "$REPO" next || { log "Download failed; trying again later."; exit 1; }
new=$(git -C next rev-parse HEAD)
rm -rf ./next/.git
[ -d "$ROOT" ] || { log "The website folder is missing."; exit 1; }
grep -q '</html>' next/site/index.html 2>/dev/null || reject "the homepage is missing or incomplete."
[ "$(find next/site -name index.html | wc -l)" -ge 30 ] || reject "too few pages."
[ -s next/site/.htaccess ] && [ -s next/blog-sync/templates/article.html ] || reject "files are missing."
[ -z "$(find next -type l)" ] || reject "it contains symbolic links."
"$PHP" -l next/site/mcp.php >/dev/null && "$PHP" -l next/blog-sync/sync.php >/dev/null || reject "PHP error."

# The blog sync writes these from its templates, so visitors never see them without articles.
SYNCED=(/blogs/index.html /blogs/index.md /sitemap.xml /llms.txt /assets/data/pages.json)
publish() { # $1 = build to publish, $2 = build it replaces
  local f skip=() out
  for f in "${SYNCED[@]}"; do skip+=(--exclude="$f"); done
  rsync -rc --chmod=D755,F644 "${skip[@]}" "$1/site/" "$ROOT/"
  rsync -rc "$1/blog-sync/" "$SYNC/"
  if [ -d "$2/site" ]; then
    # Files the previous build had and this one does not.
    # Plain files, not <(...): cron on this server has no /dev/fd.
    (cd "$2/site" && find . -type f | LC_ALL=C sort) > files-before
    (cd "$1/site" && find . -type f | LC_ALL=C sort) > files-after
    LC_ALL=C comm -23 files-before files-after > files-gone
    while IFS= read -r f; do
      case "$f" in ./images/*) continue ;; esac
      rm -f -- "${ROOT:?}/${f:?}"
      rmdir --ignore-fail-on-non-empty -- "$(dirname "${ROOT:?}/${f:?}")" 2>/dev/null || true
    done < files-gone
  fi
  for f in 1 2 3; do
    out=$("$PHP" "$SYNC/sync.php" $SYNC_ARGS 2>&1) || true
    [[ "$out" == *"Another sync"* ]] || break
    sleep 15
  done
  log "Blog sync: ${out##*$'\n'}"
}
healthy() {
  local p try
  for p in / /contact/ /blogs/; do
    for try in 1 2 3; do
      [ "$(curl -s -m 20 -o /dev/null -w '%{http_code}' "$URL$p?check=$new" || true)" != 200 ] || continue 2
      sleep 3
    done
    log "Check failed: $p"; return 1
  done
}

publish next current
if healthy; then
  rm -rf ./previous; [ ! -d current ] || mv current previous
  mv next current; echo "$new" > deployed; rm -f ./rejected
  log "Published ${new:0:7}"
else
  if [ -d current ]; then publish current next; log "Restored the previous version."; else log "There is no earlier build to restore."; fi
  reject "the website did not answer correctly."
fi
