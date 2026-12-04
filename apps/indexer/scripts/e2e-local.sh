#!/bin/bash
# SplitPay Indexer e2e — anvil + full flow:
# create split via API relayer → deposit → distribute → indexer sees all events.
# Usage: bash apps/indexer/scripts/e2e-local.sh
set -euo pipefail

export PATH="$HOME/.foundry/bin:$PATH"
ANVIL_KEY=0xac0974bec39a17e36ba4a6b4d238ff944bacb478cbed5efcae784d7bf4f2ff80
ANVIL_ADDR=0xf39Fd6e51aad88F6F4ce6aB8827279cffFb92266
ROOT="$(cd "$(dirname "$0")/../../.." && pwd)"

echo "=== 1. Anvil (chain 44005) + deploy SplitVault + Mock tUSD8 ==="
pkill -f "anvil" 2>/dev/null || true
lsof -ti:3001,3002 2>/dev/null | xargs kill -9 2>/dev/null || true
sleep 1
anvil --port 8545 --chain-id 44005 > /tmp/anvil.log 2>&1 &
sleep 2

cd "$ROOT/packages/contracts"
VAULT=$(AEVUM_RPC_URL=http://localhost:8545 DEPLOYER_PRIVATE_KEY=$ANVIL_KEY \
  forge script script/Deploy.s.sol --rpc-url http://localhost:8545 --broadcast --json 2>/dev/null \
  | python3 -c "
import json,sys
raw=sys.stdin.read(); d=json.JSONDecoder(); idx=0; logs=[]
while idx < len(raw):
    while idx < len(raw) and raw[idx] in ' \t\r\n': idx+=1
    if idx >= len(raw): break
    obj,end=d.raw_decode(raw,idx)
    if isinstance(obj,dict) and 'logs' in obj: logs=obj['logs']
    idx=end
print(next(l for l in logs if 'deployed at:' in l).split('deployed at: ')[1].strip())
")
MOCK=$(DEPLOYER_PRIVATE_KEY=$ANVIL_KEY forge script script/DeployMock.s.sol \
  --rpc-url http://localhost:8545 --broadcast --json 2>/dev/null \
  | python3 -c "
import json,sys
raw=sys.stdin.read(); d=json.JSONDecoder(); idx=0; logs=[]
while idx < len(raw):
    while idx < len(raw) and raw[idx] in ' \t\r\n': idx+=1
    if idx >= len(raw): break
    obj,end=d.raw_decode(raw,idx)
    if isinstance(obj,dict) and 'logs' in obj: logs=obj['logs']
    idx=end
print(next(l for l in logs if 'deployed at:' in l).split('deployed at: ')[1].strip())
")
echo "Vault: $VAULT · Mock tUSD8: $MOCK"

# Fund participants (anvil acct #1, #2) with mock tUSD8 + approve vault
A=0x70997970C51812dc3A010C7d01b50e0d17dc79C8   # anvil #1
B=0x3C44CdDdB6a900fa2b585dd299e03d12FA4293BC   # anvil #2
MNEMONIC="test test test test test test test test test test test junk"
KEY_A=$(cast wallet private-key --mnemonic "$MNEMONIC" --mnemonic-index 1)
KEY_B=$(cast wallet private-key --mnemonic "$MNEMONIC" --mnemonic-index 2)
echo "Keys derived: A=$(cast wallet address --private-key $KEY_A) B=$(cast wallet address --private-key $KEY_B)"
for who in $A $B; do
  cast send $MOCK "mint(address,uint256)" $who 1000000000000 --rpc-url http://localhost:8545 --private-key $ANVIL_KEY > /dev/null
done
cast send $MOCK "approve(address,uint256)" $VAULT 1000000000000 --rpc-url http://localhost:8545 --private-key $KEY_A > /dev/null 2>&1 || true
cast send $MOCK "approve(address,uint256)" $VAULT 1000000000000 --rpc-url http://localhost:8545 --private-key $KEY_B > /dev/null 2>&1 || true

echo "=== 2. Start API + Indexer ==="
cd "$ROOT/apps/api"
SPLIT_VAULT_ADDRESS=$VAULT USD8_ADDRESS=$MOCK RELAYER_PRIVATE_KEY=$ANVIL_KEY \
AEVUM_RPC_URL=http://localhost:8545 PORT=3001 bun run src/index.ts > /tmp/api.log 2>&1 &
API_PID=$!

cd "$ROOT/apps/indexer"
SPLIT_VAULT_ADDRESS=$VAULT AEVUM_RPC_URL=http://localhost:8545 PORT=3002 POLL_INTERVAL_MS=5000 \
bun run src/index.ts > /tmp/indexer.log 2>&1 &
IDX_PID=$!
sleep 2

echo "=== 3. Create split (50/50) via API ==="
curl -s -X POST http://localhost:3001/splits -H 'content-type: application/json' \
  -d "{\"purpose\":\"Indexer e2e\",\"totalAmount\":\"100\",\"participants\":[{\"address\":\"$A\",\"weightBps\":5000},{\"address\":\"$B\",\"weightBps\":5000}],\"expirySeconds\":86400}" \
  | python3 -m json.tool

echo "=== 4. Deposit both participants (on-chain, cast) ==="
cast send $VAULT "deposit(uint256)" 1 --rpc-url http://localhost:8545 --private-key $KEY_A > /dev/null 2>&1 && echo "A deposited" || echo "WARN: A deposit failed (key mismatch?)"
cast send $VAULT "deposit(uint256)" 1 --rpc-url http://localhost:8545 --private-key $KEY_B > /dev/null 2>&1 && echo "B deposited" || echo "WARN: B deposit failed (key mismatch?)"

echo "=== 5. Distribute ==="
cast send $VAULT "distribute(uint256)" 1 --rpc-url http://localhost:8545 --private-key $ANVIL_KEY > /dev/null && echo "distributed"

echo "=== 6. Force indexer poll + read back ==="
sleep 1
curl -s -X POST http://localhost:3002/poll > /dev/null
echo "--- /stats:"
curl -s http://localhost:3002/stats | python3 -m json.tool
echo "--- /splits/1:"
curl -s http://localhost:3002/splits/1 | python3 -m json.tool | head -25

echo "=== 7. Stop ==="
kill $API_PID $IDX_PID 2>/dev/null || true
lsof -ti:3001,3002 2>/dev/null | xargs kill -9 2>/dev/null || true
pkill -f anvil 2>/dev/null || true
echo "Indexer e2e done ✓"
