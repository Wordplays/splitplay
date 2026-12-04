// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "lib/forge-std/src/Script.sol";
import {console2} from "lib/forge-std/src/console2.sol";
import {MockERC20} from "../test/mocks/MockERC20.sol";

/// @notice Deploy a mock tUSD8 for local/e2e testing (anvil or testnet dry-runs).
/// Usage: forge script script/DeployMock.s.sol --rpc-url <url> --broadcast
contract DeployMock is Script {
    function run() external returns (MockERC20 token) {
        uint256 key = vm.envUint("DEPLOYER_PRIVATE_KEY");
        vm.startBroadcast(key);
        token = new MockERC20("Test USD8", "tUSD8", 6);
        vm.stopBroadcast();
        // Mint 1M to the deployer for testing.
        vm.startBroadcast(key);
        token.mint(vm.addr(key), 1_000_000 * 1e6);
        vm.stopBroadcast();
        console2.log("Mock tUSD8 deployed at:", address(token));
    }
}
