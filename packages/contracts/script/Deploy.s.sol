// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "lib/forge-std/src/Script.sol";
import {console2} from "lib/forge-std/src/console2.sol";
import {SplitVault} from "../src/SplitVault.sol";

/// @notice Deploy SplitVault to Aevum testnet (chain 44005).
///
/// Usage (private key NEVER committed — set via env):
///   export AEVUM_RPC_URL=https://rpc-test.qday.info
///   export DEPLOYER_PRIVATE_KEY=0x...
///   forge script script/Deploy.s.sol \
///     --rpc-url aevum --broadcast --verify -vvvv
///
/// After deployment, record the address in packages/shared/src/constants.ts
contract Deploy is Script {
    function run() external returns (SplitVault vault) {
        uint256 deployerKey = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address deployer = vm.addr(deployerKey);

        console2.log("=== SplitPay: SplitVault deployment ===");
        console2.log("Deployer:", deployer);
        console2.log("Chain:    Aevum testnet (44005)");
        console2.log("Balance:  ", deployer.balance / 1e18, "tQDAY");

        vm.startBroadcast(deployerKey);
        vault = new SplitVault();
        vm.stopBroadcast();

        console2.log("SplitVault deployed at:", address(vault));
        console2.log("Next: verify with forge verify-contract, then update packages/shared/src/constants.ts");
    }
}
