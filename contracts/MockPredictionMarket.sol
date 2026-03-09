// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockPredictionMarket
 * @notice Testnet prediction market for Septons demo.
 *
 *         Lets the Autonomous Trader place real on-chain bets using test ETH.
 *         The backend (or Chainlink Automation) resolves markets based on
 *         actual Polymarket outcomes.
 *
 *         Flow:
 *           1. Trader calls placeBet(marketId, YES/NO) with ETH value
 *           2. Backend calls resolveMarket(marketId, outcome) after market closes
 *           3. Winners call claimWinnings(marketId) to get 2x their bet
 *              (simplified: winner takes all from the losing side)
 *
 *         This is NOT a real AMM — it's a simple binary outcome market
 *         designed to create a verifiable on-chain trading trail on Sepolia.
 */
contract MockPredictionMarket {
    // ── Types ─────────────────────────────────────────────────────────────────

    enum Direction { YES, NO }
    enum MarketStatus { OPEN, RESOLVED }

    struct Market {
        string   externalId;   // e.g. "poly-0x3205072a9cd4b1"
        uint256  closeTime;
        MarketStatus status;
        Direction outcome;     // only valid when status == RESOLVED
        uint256  yesPool;
        uint256  noPool;
    }

    struct Bet {
        address  bettor;
        uint256  amount;
        Direction direction;
        bool     claimed;
    }

    // ── State ─────────────────────────────────────────────────────────────────

    address public immutable ADMIN;

    uint256 public marketCount;
    mapping(uint256 => Market) public markets;
    mapping(string => uint256) public marketByExternalId;

    // marketId => bettor => bet
    mapping(uint256 => mapping(address => Bet)) public bets;

    // ── Events ────────────────────────────────────────────────────────────────

    event MarketCreated(uint256 indexed marketId, string externalId, uint256 closeTime);
    event BetPlaced(uint256 indexed marketId, address indexed bettor, uint8 direction, uint256 amount);
    event MarketResolved(uint256 indexed marketId, uint8 outcome);
    event WinningsClaimed(uint256 indexed marketId, address indexed bettor, uint256 payout);

    // ── Errors ────────────────────────────────────────────────────────────────

    error NotAdmin();
    error MarketNotOpen();
    error MarketNotResolved();
    error AlreadyBet();
    error AlreadyClaimed();
    error NoBet();
    error ZeroValue();
    error MarketExists();
    error TransferFailed();

    // ── Constructor ───────────────────────────────────────────────────────────

    constructor() {
        ADMIN = msg.sender;
    }

    // ── Admin functions ───────────────────────────────────────────────────────

    function createMarket(string calldata externalId, uint256 closeTime) external returns (uint256) {
        if (msg.sender != ADMIN) revert NotAdmin();
        if (marketByExternalId[externalId] != 0) revert MarketExists();

        uint256 id = ++marketCount;
        markets[id] = Market({
            externalId: externalId,
            closeTime:  closeTime,
            status:     MarketStatus.OPEN,
            outcome:    Direction.YES, // default, only valid after resolution
            yesPool:    0,
            noPool:     0
        });
        marketByExternalId[externalId] = id;

        emit MarketCreated(id, externalId, closeTime);
        return id;
    }

    function resolveMarket(uint256 marketId, Direction outcome) external {
        if (msg.sender != ADMIN) revert NotAdmin();
        Market storage m = markets[marketId];
        if (m.status != MarketStatus.OPEN) revert MarketNotOpen();

        m.status = MarketStatus.RESOLVED;
        m.outcome = outcome;

        emit MarketResolved(marketId, uint8(outcome));
    }

    function resolveMarketByExternalId(string calldata externalId, Direction outcome) external {
        if (msg.sender != ADMIN) revert NotAdmin();
        uint256 id = marketByExternalId[externalId];
        if (id == 0) revert MarketNotOpen();
        Market storage m = markets[id];
        if (m.status != MarketStatus.OPEN) revert MarketNotOpen();

        m.status = MarketStatus.RESOLVED;
        m.outcome = outcome;

        emit MarketResolved(id, uint8(outcome));
    }

    // ── Betting ───────────────────────────────────────────────────────────────

    function placeBet(uint256 marketId, Direction direction) external payable {
        if (msg.value == 0) revert ZeroValue();
        Market storage m = markets[marketId];
        if (m.status != MarketStatus.OPEN) revert MarketNotOpen();
        if (bets[marketId][msg.sender].amount > 0) revert AlreadyBet();

        bets[marketId][msg.sender] = Bet({
            bettor:    msg.sender,
            amount:    msg.value,
            direction: direction,
            claimed:   false
        });

        if (direction == Direction.YES) {
            m.yesPool += msg.value;
        } else {
            m.noPool += msg.value;
        }

        emit BetPlaced(marketId, msg.sender, uint8(direction), msg.value);
    }

    function placeBetByExternalId(string calldata externalId, Direction direction) external payable {
        uint256 id = marketByExternalId[externalId];
        if (id == 0) revert MarketNotOpen();
        if (msg.value == 0) revert ZeroValue();
        Market storage m = markets[id];
        if (m.status != MarketStatus.OPEN) revert MarketNotOpen();
        if (bets[id][msg.sender].amount > 0) revert AlreadyBet();

        bets[id][msg.sender] = Bet({
            bettor:    msg.sender,
            amount:    msg.value,
            direction: direction,
            claimed:   false
        });

        if (direction == Direction.YES) {
            m.yesPool += msg.value;
        } else {
            m.noPool += msg.value;
        }

        emit BetPlaced(id, msg.sender, uint8(direction), msg.value);
    }

    // ── Claiming ──────────────────────────────────────────────────────────────

    function claimWinnings(uint256 marketId) external {
        Market storage m = markets[marketId];
        if (m.status != MarketStatus.RESOLVED) revert MarketNotResolved();

        Bet storage b = bets[marketId][msg.sender];
        if (b.amount == 0) revert NoBet();
        if (b.claimed) revert AlreadyClaimed();
        if (b.direction != m.outcome) revert NoBet(); // losers can't claim

        b.claimed = true;

        // Payout: bet amount + proportional share of losing pool
        uint256 winPool = m.outcome == Direction.YES ? m.yesPool : m.noPool;
        uint256 losePool = m.outcome == Direction.YES ? m.noPool : m.yesPool;
        uint256 payout = b.amount + (losePool * b.amount / winPool);

        (bool ok, ) = msg.sender.call{value: payout}("");
        if (!ok) revert TransferFailed();

        emit WinningsClaimed(marketId, msg.sender, payout);
    }

    // ── Views ─────────────────────────────────────────────────────────────────

    function getMarket(uint256 marketId) external view returns (
        string memory externalId, uint256 closeTime, uint8 status,
        uint8 outcome, uint256 yesPool, uint256 noPool
    ) {
        Market storage m = markets[marketId];
        return (m.externalId, m.closeTime, uint8(m.status), uint8(m.outcome), m.yesPool, m.noPool);
    }

    function getBet(uint256 marketId, address bettor) external view returns (
        uint256 amount, uint8 direction, bool claimed
    ) {
        Bet storage b = bets[marketId][bettor];
        return (b.amount, uint8(b.direction), b.claimed);
    }

    receive() external payable {}
}
