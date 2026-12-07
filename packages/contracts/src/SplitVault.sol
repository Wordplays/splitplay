// SPDX-License-Identifier: MIT
pragma solidity ^0.8.28;

import {IERC20} from "lib/openzeppelin-contracts/contracts/token/ERC20/IERC20.sol";
import {ReentrancyGuard} from "lib/openzeppelin-contracts/contracts/utils/ReentrancyGuard.sol";

/**
 * @title SplitVault
 * @notice Split payment vault for SplitPay (Aevum Builder Challenge #1).
 *         Escrows a tUSD8 payment across N recipients by weight, with
 *         automatic timeout refunds.
 *
 * @dev Differentiated from OpenZeppelin's PaymentSplitter:
 *      - Escrow lifecycle (create -> deposit -> distribute | refund)
 *      - Timeout refunds after expiry
 *      - Full event trail for indexer/webhooks
 */
contract SplitVault is ReentrancyGuard {
    // ---------- Types ----------

    struct Split {
        address creator;
        IERC20 token;
        uint256 totalAmount;
        uint256 deposited; // total paid so far
        uint64 expiresAt; // unix seconds
        uint8 participantCount; // number of PAYERS
        Status status;
    }

    enum Status {
        Waiting,
        Settled,
        Refunded
    }

    // ---------- Constants ----------

    uint8 public constant MAX_PARTICIPANTS = 10;
    uint256 public constant BPS_DENOMINATOR = 10_000;

    // ---------- Storage ----------

    uint256 public nextSplitId = 1;

    mapping(uint256 => Split) public splits;
    /// @dev addresses that must DEPOSIT (the ones splitting the bill)
    mapping(uint256 => address[]) public participantsOf;
    /// @dev addresses that RECEIVE funds on distribute (payees; may differ from payers)
    mapping(uint256 => address[]) public payeesOf;
    /// @dev share of each payer in basis points (sum = 10_000)
    mapping(uint256 => mapping(address => uint256)) public weights;
    /// @dev share of each payee in basis points (sum = 10_000)
    mapping(uint256 => mapping(address => uint256)) public payeeWeights;
    /// @dev amount actually deposited by each payer
    mapping(uint256 => mapping(address => uint256)) public paidAmount;
    mapping(uint256 => mapping(address => bool)) public isParticipant;
    mapping(uint256 => mapping(address => bool)) public isPayee;

    // ---------- Events ----------

    event SplitCreated(
        uint256 indexed splitId,
        address indexed creator,
        IERC20 indexed token,
        uint256 totalAmount,
        uint64 expiresAt,
        uint8 participantCount
    );
    event Deposited(uint256 indexed splitId, address indexed payer, uint256 amount);
    event Distributed(uint256 indexed splitId, address indexed recipient, uint256 amount);
    event Refunded(uint256 indexed splitId, address indexed payer, uint256 amount);
    event SplitSettled(uint256 indexed splitId, uint256 totalDistributed);

    // ---------- Errors ----------

    error SplitNotFound();
    error SplitNotWaiting();
    error SplitNotExpired();
    error TooFewParticipants();
    error TooManyParticipants();
    error NotParticipant();
    error AlreadyPaid();
    error ZeroAmount();
    error ZeroAddress();
    error InvalidWeights();
    error DuplicateParticipant();
    error ExpiredAlready();
    error NotDistributable();

    // ---------- Core ----------

    /**
     * @notice Create a split with separated payers and payees.
     * @param token ERC-20 token to escrow (tUSD8).
     * @param totalAmount Total amount all payers cover together.
     * @param payers Addresses that must DEPOSIT their share (min 2, max MAX_PARTICIPANTS, no dupes).
     * @param payeeAddrs Addresses that RECEIVE funds on distribute. Pass empty to make payers the
     *        recipients (classic "we split the bill among ourselves" behavior).
     * @param payerWeightsBps Deposit shares in bps; must sum to BPS_DENOMINATOR.
     * @param payeeWeightsBps Recipient shares in bps; must sum to BPS_DENOMINATOR when
     *        payeeAddrs is non-empty (ignored otherwise).
     * @param durationSeconds Time-to-live before refunds become available.
     * @return splitId Id of the created split.
     */
    function createSplit(
        IERC20 token,
        uint256 totalAmount,
        address[] calldata payers,
        address[] calldata payeeAddrs,
        uint256[] calldata payerWeightsBps,
        uint256[] calldata payeeWeightsBps,
        uint64 durationSeconds
    ) external returns (uint256 splitId) {
        uint256 n = payers.length;
        if (n < 2) revert TooFewParticipants();
        if (n > MAX_PARTICIPANTS) revert TooManyParticipants();
        if (totalAmount == 0) revert ZeroAmount();
        if (address(token) == address(0)) revert ZeroAddress();
        if (durationSeconds == 0) revert InvalidWeights();

        uint256 weightSum;
        for (uint256 i = 0; i < n; ++i) {
            if (payers[i] == address(0)) revert ZeroAddress();
            // n <= 10, so O(n^2) dupe check is cheap and avoids extra storage.
            for (uint256 j = i + 1; j < n; ++j) {
                if (payers[i] == payers[j]) revert DuplicateParticipant();
            }
            weightSum += payerWeightsBps[i];
        }
        if (weightSum != BPS_DENOMINATOR) revert InvalidWeights();

        // Payees: fall back to the payers when omitted (classic mode).
        bool customPayees = payeeAddrs.length != 0;
        if (customPayees) {
            if (payeeAddrs.length != payeeWeightsBps.length) revert InvalidWeights();
            uint256 payeeSum;
            for (uint256 i = 0; i < payeeAddrs.length; ++i) {
                if (payeeAddrs[i] == address(0)) revert ZeroAddress();
                for (uint256 j = i + 1; j < payeeAddrs.length; ++j) {
                    if (payeeAddrs[i] == payeeAddrs[j]) revert DuplicateParticipant();
                }
                payeeSum += payeeWeightsBps[i];
            }
            if (payeeSum != BPS_DENOMINATOR) revert InvalidWeights();
        }

        splitId = nextSplitId++;

        splits[splitId] = Split({
            creator: msg.sender,
            token: token,
            totalAmount: totalAmount,
            deposited: 0,
            expiresAt: uint64(block.timestamp) + durationSeconds,
            participantCount: uint8(n),
            status: Status.Waiting
        });

        for (uint256 i = 0; i < n; ++i) {
            participantsOf[splitId].push(payers[i]);
            weights[splitId][payers[i]] = payerWeightsBps[i];
            isParticipant[splitId][payers[i]] = true;
        }
        if (customPayees) {
            for (uint256 i = 0; i < payeeAddrs.length; ++i) {
                payeesOf[splitId].push(payeeAddrs[i]);
                payeeWeights[splitId][payeeAddrs[i]] = payeeWeightsBps[i];
                isPayee[splitId][payeeAddrs[i]] = true;
            }
        } else {
            // Classic mode: payees mirror payers (share-for-share).
            for (uint256 i = 0; i < n; ++i) {
                payeesOf[splitId].push(payers[i]);
                payeeWeights[splitId][payers[i]] = payerWeightsBps[i];
                isPayee[splitId][payers[i]] = true;
            }
        }

        emit SplitCreated(splitId, msg.sender, token, totalAmount, splits[splitId].expiresAt, uint8(n));
    }

    /**
     * @notice Pay this participant's share of the total into escrow.
     *         Expected amount = (weight / 10_000) * totalAmount.
     *         Overpaying is allowed but only the expected share is distributed;
     *         excess is refunded on refund() path only.
     */
    function deposit(uint256 splitId) external nonReentrant {
        Split storage s = splits[splitId];
        if (s.creator == address(0)) revert SplitNotFound();
        if (s.status != Status.Waiting) revert SplitNotWaiting();
        if (block.timestamp >= s.expiresAt) revert ExpiredAlready();
        if (!isParticipant[splitId][msg.sender]) revert NotParticipant();
        if (paidAmount[splitId][msg.sender] != 0) revert AlreadyPaid();

        uint256 amount = (s.totalAmount * weights[splitId][msg.sender]) / BPS_DENOMINATOR;
        if (amount == 0) revert ZeroAmount();

        paidAmount[splitId][msg.sender] = amount;
        s.deposited += amount;

        s.token.transferFrom(msg.sender, address(this), amount);
        emit Deposited(splitId, msg.sender, amount);
    }

    /**
     * @notice Distribute escrowed funds to participants by weight.
     *         Callable once ALL participants have paid (anyone may trigger —
     *         the SplitPay API/indexer does this automatically).
     */
    function distribute(uint256 splitId) external nonReentrant {
        Split storage s = splits[splitId];
        if (s.creator == address(0)) revert SplitNotFound();
        if (s.status != Status.Waiting) revert SplitNotWaiting();

        address[] memory parts = participantsOf[splitId];
        uint256 n = parts.length;
        for (uint256 i = 0; i < n; ++i) {
            if (paidAmount[splitId][parts[i]] == 0) revert SplitNotWaiting();
        }

        s.status = Status.Settled;

        IERC20 token = s.token;
        uint256 total = s.deposited;
        uint256 distributedSoFar;

        address[] memory payeeList = payeesOf[splitId];
        uint256 payeeN = payeeList.length;
        for (uint256 i = 0; i < payeeN; ++i) {
            address recipient = payeeList[i];
            uint256 amount = (total * payeeWeights[splitId][recipient]) / BPS_DENOMINATOR;
            if (i == n - 1) {
                // Last recipient receives rounding dust so nothing is stranded.
                amount = total - distributedSoFar;
            }
            distributedSoFar += amount;

            emit Distributed(splitId, recipient, amount);
            token.transfer(recipient, amount);
        }

        emit SplitSettled(splitId, total);
    }

    /**
     * @notice Refund everyone who paid, after expiry. Anyone may trigger
     *         (the SplitPay indexer runs this when a split times out).
     */
    function refund(uint256 splitId) external nonReentrant {
        Split storage s = splits[splitId];
        if (s.creator == address(0)) revert SplitNotFound();
        if (s.status != Status.Waiting) revert SplitNotWaiting();
        if (block.timestamp < s.expiresAt) revert SplitNotExpired();

        s.status = Status.Refunded;

        IERC20 token = s.token;
        address[] memory parts = participantsOf[splitId];
        uint256 n = parts.length;

        for (uint256 i = 0; i < n; ++i) {
            address payer = parts[i];
            uint256 amount = paidAmount[splitId][payer];
            if (amount != 0) {
                paidAmount[splitId][payer] = 0;
                emit Refunded(splitId, payer, amount);
                token.transfer(payer, amount);
            }
        }
    }

    // ---------- Views ----------

    function getParticipants(uint256 splitId) external view returns (address[] memory) {
        return participantsOf[splitId];
    }

    function getPayees(uint256 splitId) external view returns (address[] memory) {
        return payeesOf[splitId];
    }

    function getSplit(uint256 splitId)
        external
        view
        returns (
            address creator,
            IERC20 token,
            uint256 totalAmount,
            uint256 deposited,
            uint64 expiresAt,
            uint8 participantCount,
            Status status
        )
    {
        Split storage s = splits[splitId];
        return (s.creator, s.token, s.totalAmount, s.deposited, s.expiresAt, s.participantCount, s.status);
    }

    function shareOf(uint256 splitId, address participant) external view returns (uint256) {
        Split storage s = splits[splitId];
        return (s.totalAmount * weights[splitId][participant]) / BPS_DENOMINATOR;
    }

    function payeeShareOf(uint256 splitId, address payee) external view returns (uint256) {
        Split storage s = splits[splitId];
        return (s.deposited * payeeWeights[splitId][payee]) / BPS_DENOMINATOR;
    }
}
