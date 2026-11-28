#!/usr/bin/env bash
# Runs ON THE VPS (piped over SSH by .github/workflows/deploy.yml).
#
#   release.sh activate <release-id>   verify upload, switch `current`, prune old releases
#   release.sh rollback [release-id]   switch back to the previous (or a given) release
#   release.sh list                    show releases, newest first (* = current)
#
# Switching is a single atomic symlink rename. Caddy serves the new files
# immediately, no reload needed.
set -euo pipefail

SITE_DIR="${SITE_DIR:-/srv/sites/marekmelichar}"
KEEP="${KEEP:-5}"
LOCALES=(cs en)

releases="$SITE_DIR/releases"
current="$SITE_DIR/current"

die() { echo "ERROR: $*" >&2; exit 1; }

current_id() { [[ -L $current ]] && basename "$(readlink "$current")" || true; }

switch_to() {
  local id=$1
  [[ -d "$releases/$id" ]] || die "release $id does not exist"
  for l in "${LOCALES[@]}"; do
    [[ -s "$releases/$id/$l/index.html" ]] || die "release $id is missing $l/index.html"
  done
  local prev
  prev=$(current_id)
  ln -sfn "releases/$id" "$SITE_DIR/.current.tmp"
  mv -Tf "$SITE_DIR/.current.tmp" "$current"
  [[ -n $prev && $prev != "$id" ]] && echo "$prev" > "$SITE_DIR/.previous"
  echo "current -> $id (was ${prev:-none})"
}

cmd=${1:-}
case "$cmd" in
  activate)
    id=${2:?release id required}
    switch_to "$id"
    # Prune: keep the newest $KEEP releases plus whatever is current/previous.
    keep_prev=$(cat "$SITE_DIR/.previous" 2>/dev/null || true)
    ls -1t "$releases" | tail -n +"$((KEEP + 1))" | while read -r old; do
      [[ $old == "$id" || $old == "$keep_prev" ]] && continue
      rm -rf -- "${releases:?}/$old"
      echo "pruned $old"
    done
    ;;
  rollback)
    target=${2:-$(cat "$SITE_DIR/.previous" 2>/dev/null || true)}
    [[ -n $target ]] || die "no previous release recorded; pass a release id (see: release.sh list)"
    switch_to "$target"
    ;;
  list)
    cur=$(current_id)
    ls -1t "$releases" | while read -r r; do
      [[ $r == "$cur" ]] && echo "* $r" || echo "  $r"
    done
    ;;
  *)
    die "usage: release.sh activate <id> | rollback [id] | list"
    ;;
esac
