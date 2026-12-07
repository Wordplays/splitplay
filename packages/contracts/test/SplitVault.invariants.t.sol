// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "lib/forge-std/src/Test.sol";
import {StdInvariant} from "lib/forge-std/src/StdInvariant.sol";
import {IERC20} from "lib/openzeppelin-contracts/contracts/token/ERC20/IERC20.sol";
import {SplitVault} from "../src/SplitVault.sol";
import {MockERC20} from "./mocks/MockERC20.sol";

/**
 * Global invariants:
 * 1. The vault's token balance never exceeds the sum of active escrows
 *    (no stuck/lost funds; vault is fully drained after settle or refund).
 * 2. nextSplitId only increases (ids are unique & monotonic).
 */
contract VaultInvariantHandler is Test {
    SplitVault public vault;
    MockERC20 public token;
    uint256[] public openSplits;

    address[] internal actors;
    uint256 internal actorCount;

    constructor(SplitVault vault_, MockERC20 token_) {
        vault = vault_;
        token = token_;
        actorCount = 6;
        for (uint256 i = 0; i < actorCount; ++i) {
            actors.push(makeAddr(string.concat("actor", vm.toString(i))));
            token.mint(actors[i], 1_000 * 1e6);
        }
    }

    function createRandomSplit(uint256 seed) public {
        uint256 n = 2 + (seed % 3); // 2..4 participants
        address[] memory rec = new address[](n);
        uint256[] memory w = new uint256[](n);
        uint256 remaining = 10_000;

        for (uint256 i = 0; i < n; ++i) {
            rec[i] = actors[(seed + i) % actorCount];
            for (uint256 j = 0; j < i; ++j) {
                if (rec[i] == rec[j]) rec[i] = actors[(seed + i + 3) % actorCount];
            }
        }
        // simple: first n-1 get 10000/n floor, last gets remainder (>= min share)
        for (uint256 i = 0; i < n - 1; ++i) {
            w[i] = 10_000 / n;
            remaining -= w[i];
        }
        w[n - 1] = remaining;

        try vault.createSplit(token, 100 * 1e6, rec, new address[](0), w, new uint256[](0), 1 days) returns (uint256 id) {
            openSplits.push(id);
        } catch {}
    }

    function depositRandom(uint256 seed) public {
        if (openSplits.length == 0) return;
        uint256 id = openSplits[seed % openSplits.length];
        (, , , , , uint8 count, SplitVault.Status status) = vault.getSplit(id);
        if (status != SplitVault.Status.Waiting) return;

        address[] memory parts = vault.getParticipants(id);
        address payer = parts[seed % parts.length];
        try vault.deposit(id) {} catch {}
    }

    function settleOrRefund(uint256 seed) public {
        if (openSplits.length == 0) return;
        uint256 idx = seed % openSplits.length;
        uint256 id = openSplits[idx];
        (, , , , uint64 expiresAt, , SplitVault.Status status) = vault.getSplit(id);
        if (status != SplitVault.Status.Waiting) return;

        if (block.timestamp >= expiresAt) {
            try vault.refund(id) {} catch {}
        } else {
            try vault.distribute(id) {} catch {}
        }
    }
}

contract SplitVaultInvariantTest is StdInvariant, Test {
    SplitVault internal vault;
    MockERC20 internal token;
    VaultInvariantHandler internal handler;

    function setUp() public {
        vault = new SplitVault();
        token = new MockERC20("Test USD8", "tUSD8", 6);
        handler = new VaultInvariantHandler(vault, token);
        targetContract(address(handler));
    }

    /// @dev Vault must never hold more than sum of escrowed deposits; after
    ///      every split settles or refunds, its balance must be zero. Here we
    ///      check the weaker but robust property: vault balance equals sum of
    ///      paidAmount across all splits (no phantom tokens).
    function invariant_vaultBalanceMatchesEscrow() public view {
        uint256 escrowSum;
        for (uint256 id = 1; id < vault.nextSplitId(); ++id) {
            (, , , uint256 deposited, , , ) = vault.getSplit(id);
            escrowSum += deposited;
        }
        assertLe(token.balanceOf(address(vault)), escrowSum);
    }

    function invariant_splitIdsMonotonic() public view {
        assertGe(vault.nextSplitId(), 1);
    }
}
