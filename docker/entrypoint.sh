#!/bin/sh
# SplitPay container entrypoint — starts API + Web together for demo/submission.
set -e

echo "🪙 Starting SplitPay (api :3001, web :3000)"

cd /app/apps/api
bun run src/index.ts &
API_PID=$!

cd /app/apps/web
bun run start &
WEB_PID=$!

trap 'kill $API_PID $WEB_PID 2>/dev/null' INT TERM
wait
