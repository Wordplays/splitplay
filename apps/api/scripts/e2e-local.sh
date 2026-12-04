#!/bin/bash
# SplitPay — local end-to-end smoke test (anvil + API).
# Proves: API boots, /health, POST /splits → SplitVault on-chain, GET /splits/:id.
#
# Usage: bash apps/api/scripts/e2e-local.sh
set -euo pipefail

export PATH="$HOME/.foundry/bin:$PATH"
ANVIL_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
ANVIL_ADDR=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266

echo "=== 1. Start anvil (chain 44005) + deploy SplitVault + Mock tUSD8 ==="
pkill -f "anvil" 2>/dev/null || true
anvil --port 8545 --chain-id 44005 > /tmp/anvil.log 2>&1 &
sleep 2

cd "$(dirname "$0")/../../../packages/contracts"
VAULT=$(AEVUM_RPC_URL=http://localhost:8545 DEPLOYER_PRIVATE_KEY=$ANVIL_KEY \
  forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast --json 2>/dev/null \
  | python3 -c "
import json,sys
raw = sys.stdin.read()
decoder = json.JSONDecoder()
idx, logs = 0, []
while idx < len(raw):
    while idx < len(raw) and raw[idx] in ' \t\r\n':
        idx += 1
    if idx >= len(raw):
        break
    obj, end = decoder.raw_decode(raw, idx)
    if isinstance(obj, dict) and 'logs' in obj:
        logs = obj['logs']
    idx = end
addr = next((l for l in logs if 'deployed at:' in l), None)
print(addr.split('deployed at: ')[1].strip())
")

# Deploy MockERC20 as stand-in tUSD8 and mint to relayer
MOCK=$(DEPLOYER_PRIVATE_KEY=$ANVIL_KEY forge script script/DeployMock.s.sol \
  --rpc-url http://localhost:8545 \
  --broadcast --json 2>/dev/null \
  | python3 -c "
import json,sys
raw = sys.stdin.read()
decoder = json.JSONDecoder()
idx, logs = 0, []
while idx < len(raw):
    while idx < len(raw) and raw[idx] in ' \t\r\n':
        idx += 1
    if idx >= len(raw):
        break
    obj, end = decoder.raw_decode(raw, idx)
    if isinstance(obj, dict) and 'logs' in obj:
        logs = obj['logs']
    idx = end
addr = next((l for l in logs if 'deployed at:' in l), None)
print(addr.split('deployed at: ')[1].strip())
")
cd - > /dev/null
echo "SplitVault: $VAULT"
echo "Mock tUSD8: $MOCK"

echo "=== 2. Start API (relayer = anvil key #1, pointed at local vault + mock token) ==="
cd "$(dirname "$0")/.."
SPLIT_VAULT_ADDRESS=$VAULT \
USD8_ADDRESS=$MOCK \
RELAYER_PRIVATE_KEY=$ANVIL_KEY \
AEVUM_RPC_URL=http://localhost:8545 \
X402_ENABLED=false \
PORT=3001 \
bun run src/index.ts > /tmp/api.log 2>&1 &
API_PID=$!
sleep 2

echo "=== 3. GET /health ==="
curl -s http://localhost:3001/health | python3 -m json.tool

echo "=== 4. POST /splits (create split, 50/50, 1 day) ==="
A=0x70997970C51812dc3A010C7d01b50e0d17dc79C8
B=0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC
RESP=$(curl -s -X POST http://localhost:3001/splits \
  -H 'content-type: application/json' \
  -d "{\"purpose\":\"Team dinner\",\"totalAmount\":\"100\",\"participants\":[{\"address\":\"$A\",\"weightBps\":5000},{\"address\":\"$B\",\"weightBps\":5000}],\"expirySeconds\":86400}")
echo "$RESP" | python3 -m json.tool
TX=$(echo "$RESP" | python3 -c "import json,sys; print(json.load(sys.stdin).get('txHash',''))")

echo "=== 5. GET /splits/1 (on-chain read + write-through cache) ==="
curl -s http://localhost:3001/splits/1 | python3 -m json.tool | head -30

echo "=== 6. On-chain verify: vault holds the state ==="
cast call $VAULT "nextSplitId()(uint256)" --rpc-url http://localhost:8545

echo "=== 7. Stop ==="
kill $API_PID 2>/dev/null || true
pkill -f anvil 2>/dev/null || true
echo "E2E done ✓"
