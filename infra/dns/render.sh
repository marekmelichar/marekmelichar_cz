#!/usr/bin/env bash
# Fills placeholders in *.zone templates and writes import-ready files to ./out/
#
# Usage:
#   MIGADU_VERIFY_CZ=abcd1234 MIGADU_VERIFY_COM=efgh5678 \
#   ./render.sh
#
# VPS_IPV4 / VPS_IPV6 default to the shared Contabo VPS (same as *.nettio.eu).
# MTASTS_ID is optional (defaults to current UTC timestamp). Bump it whenever
# the MTA-STS policy file changes.
set -euo pipefail
cd "$(dirname "$0")"

VPS_IPV4="${VPS_IPV4:-62.84.190.4}"
VPS_IPV6="${VPS_IPV6:-2a02:c207:2291:4825::1}"
: "${MIGADU_VERIFY_CZ:?set MIGADU_VERIFY_CZ (Migadu panel → domain → DNS)}"
: "${MIGADU_VERIFY_COM:?set MIGADU_VERIFY_COM (Migadu panel → domain → DNS)}"
MTASTS_ID="${MTASTS_ID:-$(date -u +%Y%m%d%H%M)}"

mkdir -p out
for zone in marekmelichar.cz marekmelichar.com; do
  sed -e "s|__VPS_IPV4__|${VPS_IPV4}|g" \
      -e "s|__VPS_IPV6__|${VPS_IPV6}|g" \
      -e "s|__MIGADU_VERIFY_CZ__|${MIGADU_VERIFY_CZ}|g" \
      -e "s|__MIGADU_VERIFY_COM__|${MIGADU_VERIFY_COM}|g" \
      -e "s|__MTASTS_ID__|${MTASTS_ID}|g" \
      "${zone}.zone" > "out/${zone}.zone"

  if grep -n '__[A-Z0-9_]*__' "out/${zone}.zone"; then
    echo "ERROR: unfilled placeholders in out/${zone}.zone" >&2
    exit 1
  fi
  echo "OK  out/${zone}.zone"
done
