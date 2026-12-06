#!/bin/sh
# Hosting: gateway and both shops in one container. Only the gateway is public (on $PORT);
# the shops listen on 4100 inside the container and only the gateway talks to them.
set -e
GW_PORT="${PORT:-4000}"

cd "$(dirname "$0")/.."
(cd merchants && PORT=4100 GATEWAY_URL="http://localhost:$GW_PORT" ./node_modules/.bin/tsx src/server.ts) &
cd gateway
PORT="$GW_PORT" MERCHANTS_URL="http://localhost:4100" GATEWAY_URL="http://localhost:$GW_PORT" exec ./node_modules/.bin/tsx src/server.ts
