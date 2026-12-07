// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {Test} from "lib/forge-std/src/Test.sol";
import {IERC20} from "lib/openzeppelin-contracts/contracts/token/ERC20/IERC20.sol";
import {SplitVault} from "../src/SplitVault.sol";
import {MockERC20} from "./mocks/MockERC20.sol";

contract SplitVaultTest is Test {
    SplitVault internal vault;
    MockERC20 internal token;

    address internal alice = makeAddr("alice");
    address internal bob = makeAddr("bob");
    address internal carol = makeAddr("carol");
    address internal mallory = makeAddr("mallory"); // non-participant

    uint256 internal constant UNIT = 1e6; // tUSD8 assumed 6 decimals
    uint256 internal constant TOTAL = 100 * UNIT; // 100 tUSD8
    uint256 internal constant DAY = 1 days;

    event SplitCreated(
        uint256 indexed splitId,
        address indexed creator,
        address indexed token,
        uint256 totalAmount,
        uint64 expiresAt,
        uint8 participantCount
    );

    function setUp() public {
        vault = new SplitVault();
        token = new MockERC20("Test USD8", "tUSD8", 6);

        // Fund participants generously.
        token.mint(alice, 1_000_000 * UNIT);
        token.mint(bob, 1_000_000 * UNIT);
        token.mint(carol, 1_000_000 * UNIT);
    }

    // ---------- helpers ----------

    /// @dev v2 signature passthrough: empty payees = payers mirror themselves.
    function _noopPayees(address[] memory payers) internal pure returns (address[] memory) {
        return payers;
    }

    function _noopPayeeW(uint256[] memory w) internal pure returns (uint256[] memory) {
        return w;
    }

    function _statusOf(uint256 id) internal view returns (SplitVault.Status status) {
        (, , , , , , status) = vault.getSplit(id);
    }

    function _approveAll() internal {
        vm.prank(alice);
        token.approve(address(vault), type(uint256).max);
        vm.prank(bob);
        token.approve(address(vault), type(uint256).max);
        vm.prank(carol);
        token.approve(address(vault), type(uint256).max);
    }

    function _createEqual2() internal returns (uint256) {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = bob;
        uint256[] memory w = new uint256[](2);
        w[0] = 5_000;
        w[1] = 5_000;
        vm.prank(alice);
        return vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function _createWeighted3() internal returns (uint256) {
        address[] memory rec = new address[](3);
        rec[0] = alice;
        rec[1] = bob;
        rec[2] = carol;
        uint256[] memory w = new uint256[](3);
        w[0] = 5_000; // 50%
        w[1] = 3_000; // 30%
        w[2] = 2_000; // 20%
        vm.prank(alice);
        return vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function _payAll2(uint256 id) internal {
        vm.prank(alice);
        vault.deposit(id);
        vm.prank(bob);
        vault.deposit(id);
    }

    // ---------- createSplit: happy path ----------

    function test_CreateSplit_EmitsEventAndStoresData() public {
        vm.expectEmit(true, true, true, true);
        emit SplitCreated(1, alice, address(token), TOTAL, uint64(block.timestamp + DAY), 2);

        uint256 id = _createEqual2();
        assertEq(id, 1);
        assertEq(vault.nextSplitId(), 2);

        (
            address creator,
            IERC20 tokenAddr,
            uint256 totalAmount,
            uint256 deposited,
            uint64 expiresAt,
            uint8 count,
            SplitVault.Status status
        ) = vault.getSplit(id);
        assertEq(creator, alice);
        assertEq(address(tokenAddr), address(token));
        assertEq(totalAmount, TOTAL);
        assertEq(deposited, 0);
        assertEq(expiresAt, block.timestamp + DAY);
        assertEq(count, 2);
        assertEq(uint8(status), uint8(SplitVault.Status.Waiting));
    }

    function test_CreateSplit_SupportsManySplits() public {
        uint256 id1 = _createEqual2();
        uint256 id2 = _createWeighted3();
        assertEq(id1, 1);
        assertEq(id2, 2);
    }

    // ---------- createSplit: validation reverts ----------

    function test_CreateSplit_RevertsTooFew() public {
        address[] memory rec = new address[](1);
        rec[0] = alice;
        uint256[] memory w = new uint256[](1);
        w[0] = 10_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.TooFewParticipants.selector);
        vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsTooMany() public {
        address[] memory rec = new address[](11);
        uint256[] memory w = new uint256[](11);
        for (uint256 i = 0; i < 11; ++i) {
            rec[i] = makeAddr(string.concat("p", vm.toString(i)));
            w[i] = 909; // 11 * 909 = 9999, adjust last
            if (i == 10) w[i] = 910;
        }
        vm.prank(alice);
        vm.expectRevert(SplitVault.TooManyParticipants.selector);
        vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsZeroAmount() public {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = bob;
        uint256[] memory w = new uint256[](2);
        w[0] = 5_000;
        w[1] = 5_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.ZeroAmount.selector);
        vault.createSplit(token, 0, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsZeroToken() public {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = bob;
        uint256[] memory w = new uint256[](2);
        w[0] = 5_000;
        w[1] = 5_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.ZeroAddress.selector);
        vault.createSplit(IERC20(address(0)), TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsBadWeightSum() public {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = bob;
        uint256[] memory w = new uint256[](2);
        w[0] = 4_999; // sum 9999
        w[1] = 5_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.InvalidWeights.selector);
        vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsDuplicateParticipant() public {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = alice; // dupe
        uint256[] memory w = new uint256[](2);
        w[0] = 5_000;
        w[1] = 5_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.DuplicateParticipant.selector);
        vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
    }

    function test_CreateSplit_RevertsZeroDuration() public {
        address[] memory rec = new address[](2);
        rec[0] = alice;
        rec[1] = bob;
        uint256[] memory w = new uint256[](2);
        w[0] = 5_000;
        w[1] = 5_000;
        vm.prank(alice);
        vm.expectRevert(SplitVault.InvalidWeights.selector);
        vault.createSplit(token, TOTAL, rec, _noopPayees(rec), w, _noopPayeeW(w), 0);
    }

    // ---------- deposit ----------

    function test_Deposit_TransfersShareIntoVault() public {
        uint256 id = _createEqual2();
        _approveAll();

        vm.prank(alice);
        vault.deposit(id);
        assertEq(token.balanceOf(address(vault)), 50 * UNIT);
        assertEq(vault.paidAmount(id, alice), 50 * UNIT);

        vm.prank(bob);
        vault.deposit(id);
        assertEq(token.balanceOf(address(vault)), 100 * UNIT);
        assertEq(vault.paidAmount(id, bob), 50 * UNIT);
    }

    function test_Deposit_RevertsNonParticipant() public {
        uint256 id = _createEqual2();
        token.mint(mallory, 1_000 * UNIT);
        vm.prank(mallory);
        token.approve(address(vault), type(uint256).max);

        vm.prank(mallory);
        vm.expectRevert(SplitVault.NotParticipant.selector);
        vault.deposit(id);
    }

    function test_Deposit_RevertsDoublePay() public {
        uint256 id = _createEqual2();
        _approveAll();
        vm.prank(alice);
        vault.deposit(id);

        vm.prank(alice);
        vm.expectRevert(SplitVault.AlreadyPaid.selector);
        vault.deposit(id);
    }

    function test_Deposit_RevertsAfterExpiry() public {
        uint256 id = _createEqual2();
        _approveAll();
        vm.warp(block.timestamp + DAY + 1);

        vm.prank(alice);
        vm.expectRevert(SplitVault.ExpiredAlready.selector);
        vault.deposit(id);
    }

    // ---------- distribute ----------

    function test_Distribute_SplitsByWeightAndSettles() public {
        uint256 id = _createWeighted3();
        _approveAll();

        uint256 balVaultBefore = 0;
        vm.prank(alice);
        vault.deposit(id); // 50
        vm.prank(bob);
        vault.deposit(id); // 30
        vm.prank(carol);
        vault.deposit(id); // 20

        assertEq(token.balanceOf(address(vault)), TOTAL);

        uint256 a0 = token.balanceOf(alice);
        uint256 b0 = token.balanceOf(bob);
        uint256 c0 = token.balanceOf(carol);

        vm.prank(mallory); // anyone may trigger
        vault.distribute(id);

        assertEq(token.balanceOf(alice) - a0, 50 * UNIT);
        assertEq(token.balanceOf(bob) - b0, 30 * UNIT);
        assertEq(token.balanceOf(carol) - c0, 20 * UNIT);
        assertEq(token.balanceOf(address(vault)), balVaultBefore);
        (, , , , , , SplitVault.Status status) = vault.getSplit(id);
        assertEq(uint8(status), uint8(SplitVault.Status.Settled));
    }

    function test_Distribute_RevertsIfNotEveryonePaid() public {
        uint256 id = _createEqual2();
        _approveAll();
        vm.prank(alice);
        vault.deposit(id);

        vm.expectRevert(SplitVault.SplitNotWaiting.selector);
        vault.distribute(id);
    }

    function test_Distribute_RevertsTwice() public {
        uint256 id = _createEqual2();
        _approveAll();
        _payAll2(id);
        vault.distribute(id);

        vm.expectRevert(SplitVault.SplitNotWaiting.selector);
        vault.distribute(id);
    }

    function test_Distribute_HandlesRoundingDust() public {
        // 100 / 3 style odd split: total 97, weights 3334/3333/3333
        uint256 oddTotal = 97e6;
        address[] memory rec = new address[](3);
        rec[0] = alice;
        rec[1] = bob;
        rec[2] = carol;
        uint256[] memory w = new uint256[](3);
        w[0] = 3_334;
        w[1] = 3_333;
        w[2] = 3_333;

        vm.prank(alice);
        uint256 id = vault.createSplit(token, oddTotal, rec, _noopPayees(rec), w, _noopPayeeW(w), uint64(DAY));
        _approveAll();

        vm.prank(alice);
        vault.deposit(id);
        vm.prank(bob);
        vault.deposit(id);
        vm.prank(carol);
        vault.deposit(id);

        uint256 a0 = token.balanceOf(alice);
        uint256 b0 = token.balanceOf(bob);
        uint256 c0 = token.balanceOf(carol);

        vault.distribute(id);

        // 97 * 3334/10000 = 32.3398 -> 32339800 (floor)
        // 97 * 3333/10000 = 32.3301 -> 32330100 (floor)
        // last gets remainder: 97e6 - 32339800 - 32330100 = 32330100
        assertEq(token.balanceOf(alice) - a0, 32_339_800);
        assertEq(token.balanceOf(bob) - b0, 32_330_100);
        assertEq(token.balanceOf(carol) - c0, 32_330_100);

        // Vault is fully drained — nothing stranded.
        assertEq(token.balanceOf(address(vault)), 0);
    }

    // ---------- refund ----------

    function test_Refund_AfterExpiryReturnsAllDeposits() public {
        uint256 id = _createEqual2();
        _approveAll();
        vm.prank(alice);
        vault.deposit(id); // only alice paid

        vm.warp(block.timestamp + DAY + 1);

        uint256 a0 = token.balanceOf(alice);
        vault.refund(id); // anyone may trigger

        assertEq(token.balanceOf(alice) - a0, 50 * UNIT);
        assertEq(token.balanceOf(address(vault)), 0);
        (, , , , , , SplitVault.Status status) = vault.getSplit(id);
        assertEq(uint8(status), uint8(SplitVault.Status.Refunded));
    }

    function test_Refund_RevertsBeforeExpiry() public {
        uint256 id = _createEqual2();
        _approveAll();
        vm.prank(alice);
        vault.deposit(id);

        vm.expectRevert(SplitVault.SplitNotExpired.selector);
        vault.refund(id);
    }

    function test_Refund_RevertsAfterSettled() public {
        uint256 id = _createEqual2();
        _approveAll();
        _payAll2(id);
        vault.distribute(id);
        vm.warp(block.timestamp + DAY + 1);

        vm.expectRevert(SplitVault.SplitNotWaiting.selector);
        vault.refund(id);
    }

    // ---------- invariants / misc ----------

    function test_ViewHelpers() public {
        uint256 id = _createWeighted3();
        address[] memory parts = vault.getParticipants(id);
        assertEq(parts.length, 3);
        assertEq(parts[0], alice);
        assertEq(parts[1], bob);
        assertEq(parts[2], carol);

        assertEq(vault.shareOf(id, bob), 30 * UNIT);
    }

    function test_Deposit_RevertsUnknownSplit() public {
        vm.prank(alice);
        vm.expectRevert(SplitVault.SplitNotFound.selector);
        vault.deposit(999);
    }

    function test_Distribute_RevertsUnknownSplit() public {
        vm.expectRevert(SplitVault.SplitNotFound.selector);
        vault.distribute(999);
    }

    function test_Refund_RevertsUnknownSplit() public {
        vm.expectRevert(SplitVault.SplitNotFound.selector);
        vault.refund(999);
    }

    // ---------- v2: payers ≠ payees ----------

    /// @dev Two friends pay a 100 tUSD8 restaurant bill; the restaurant wallet
    ///      (mallory, a non-payer) receives 100% on settle. No looping back.
    function test_CustomPayees_TwoPayers_MerchantReceivesAll() public {
        address[] memory payers = new address[](2);
        payers[0] = alice;
        payers[1] = bob;
        uint256[] memory pw = new uint256[](2);
        pw[0] = 5_000;
        pw[1] = 5_000;
        address[] memory payees = new address[](1);
        payees[0] = mallory; // "merchant"
        uint256[] memory payeeW = new uint256[](1);
        payeeW[0] = 10_000;

        vm.prank(alice);
        uint256 id = vault.createSplit(token, TOTAL, payers, payees, pw, payeeW, uint64(DAY));

        _approveAll();
        vm.prank(alice);
        vault.deposit(id);
        vm.prank(bob);
        vault.deposit(id);

        assertEq(token.balanceOf(mallory), 0);
        vm.prank(mallory); // anyone may trigger
        vault.distribute(id);

        // Merchant got everything; payers got nothing back.
        assertEq(token.balanceOf(mallory), TOTAL);
        assertEq(token.balanceOf(alice), 1_000_000 * UNIT - 50 * UNIT);
        assertEq(token.balanceOf(bob), 1_000_000 * UNIT - 50 * UNIT);
        assertEq(uint8(_statusOf(id)), uint8(SplitVault.Status.Settled));
    }

    /// @dev Mixed payees: 60% to the merchant, 40% rebate back to one payer.
    function test_CustomPayees_MixedSplit() public {
        address[] memory payers = new address[](2);
        payers[0] = alice;
        payers[1] = bob;
        uint256[] memory pw = new uint256[](2);
        pw[0] = 5_000;
        pw[1] = 5_000;
        address[] memory payees = new address[](2);
        payees[0] = mallory;
        payees[1] = bob;
        uint256[] memory payeeW = new uint256[](2);
        payeeW[0] = 6_000;
        payeeW[1] = 4_000;

        vm.prank(alice);
        uint256 id = vault.createSplit(token, TOTAL, payers, payees, pw, payeeW, uint64(DAY));

        _approveAll();
        vm.prank(alice);
        vault.deposit(id);
        vm.prank(bob);
        vault.deposit(id);
        vm.prank(alice);
        vault.distribute(id);

        assertEq(token.balanceOf(mallory), 60 * UNIT);
        assertEq(token.balanceOf(bob), 1_000_000 * UNIT - 50 * UNIT + 40 * UNIT);
        assertEq(token.balanceOf(alice), 1_000_000 * UNIT - 50 * UNIT);
    }

    /// @dev Payee weights must sum to 10_000 when provided.
    function test_CustomPayees_RevertsBadPayeeWeights() public {
        address[] memory payers = new address[](2);
        payers[0] = alice;
        payers[1] = bob;
        uint256[] memory pw = new uint256[](2);
        pw[0] = 5_000;
        pw[1] = 5_000;
        address[] memory payees = new address[](1);
        payees[0] = mallory;
        uint256[] memory payeeW = new uint256[](1);
        payeeW[0] = 9_999; // wrong

        vm.prank(alice);
        vm.expectRevert(SplitVault.InvalidWeights.selector);
        vault.createSplit(token, TOTAL, payers, payees, pw, payeeW, uint64(DAY));
    }
}
