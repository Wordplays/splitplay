#!/usr/bin/env bash
# SplitPay one-command dev setup.
#   ./scripts/dev.sh          → install + .env + anvil (optional) + turbo dev
#
# Usage:
#   ./scripts/dev.sh            # everything against real Aevum testnet
#   ./scripts/dev.sh --anvil    # local anvil fork (chain 44005) for e2e testing
set -euo pipefail
cd "$(dirname "$0")/.."

command -v bun >/dev/null || { echo "❌ bun not found — install: curl -fsSL https://bun.sh/install | bash"; exit 1; }

echo "📦 Installing dependencies..."
bun install

echo "📝 Setting up .env files (only if missing)..."
for app in api indexer web; do
  if [ ! -f "apps/$app/.env" ] && [ -f "apps/$app/.env.example" ]; then
    cp "apps/$app/.env.example" "apps/$app/.env"
    echo "   created apps/$app/.env from example"
  fi
done

ANVIL_PID=""
if [[ "${1:-}" == "--anvil" ]]; then
  command -v anvil >/dev/null || { echo "❌ anvil not found — install foundry: curl -L https://foundry.paradigm.xyz | bash && foundryup"; exit 1; }
  echo "⛓️  Starting anvil (chain 44005)..."
  anvil --chain-id 44005 >/tmp/splitpay-anvil.log 2>&1 &
  ANVIL_PID=$!
  sleep 1
  export SPLIT_VAULT_ADDRESS=""
  export USD8_ADDRESS=""
  export AEVUM_RPC_URL=http://localhost:8545
  echo "   ⚠️  Deploy mock contracts to anvil first: cd packages/contracts && forge script script/DeployMock.s.sol --broadcast"
fi

cleanup() { [ -n "$ANVIL_PID" ] && kill "$ANVIL_PID" 2>/dev/null || true; }
trap cleanup EXIT

echo "🚀 Starting all services (API :3001 · Indexer :3002 · Web :3000)..."
bun run dev
