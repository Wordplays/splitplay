// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Script} from "lib/forge-std/src/Script.sol";
import {console2} from "lib/forge-std/src/console2.sol";
import {MockERC20} from "../test/mocks/MockERC20.sol";

/// @notice Deploy mock tUSD8 with the full supply minted in the constructor
/// (single tx — safe when the deployer's gas balance is very low).
/// Mints 10,000,000 tUSD8 to DEMO_RECIPIENT (falls back to the deployer).
/// Usage: forge script script/DeployMockMint.s.sol --rpc-url <url> --broadcast
contract DeployMockMint is Script {
    function run() external returns (MockERC20 token) {
        uint256 key = vm.envUint("DEPLOYER_PRIVATE_KEY");
        address to = vm.envOr("DEMO_RECIPIENT", vm.addr(key));
        vm.startBroadcast(key);
        token = new MockERC20("Test USD8", "tUSD8", 6);
        token.mint(to, 10_000_000 * 1e6);
        vm.stopBroadcast();
        console2.log("Mock tUSD8 deployed at:", address(token));
        console2.log("10,000,000 tUSD8 minted to:", to);
    }
}
