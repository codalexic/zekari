#!/bin/sh
# Render: the whole demo on one public URL. Next (web) listens on $PORT; the gateway and the shops stay
# inside the container and the browser reaches the gateway through Next's /gw proxy (web/next.config.mjs).
set -e
cd "$(dirname "$0")/.."
GW="${GATEWAY_INTERNAL_PORT:-4000}"
SHOPS="${SHOPS_INTERNAL_PORT:-4100}"

(cd merchants && PORT="$SHOPS" GATEWAY_URL="http://localhost:$GW" ./node_modules/.bin/tsx src/server.ts) &
(cd gateway && PORT="$GW" MERCHANTS_URL="http://localhost:$SHOPS" GATEWAY_URL="http://localhost:$GW" ./node_modules/.bin/tsx src/server.ts) &
cd web
GATEWAY_URL="http://localhost:$GW" exec ./node_modules/.bin/next start -p "${PORT:-3000}" -H 0.0.0.0
