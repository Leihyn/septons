// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@chainlink/contracts/src/v0.8/shared/interfaces/AggregatorV3Interface.sol";

/// @title SeptonsVault — Pooled capital for AI-driven prediction market trading
/// @notice Users deposit ETH, the Autonomous Trader executes with pooled funds.
///         Shares track proportional ownership. When the vault grows from winning
///         trades, everyone's shares appreciate. When it shrinks, they depreciate.
///
/// @dev Minimal ERC-4626-inspired vault without the ERC-20 token overhead.
///      Uses Chainlink Price Feeds for USD-denominated performance reporting.

contract SeptonsVault {
    address public owner;
    address public trader;

    uint256 public totalShares;
    mapping(address => uint256) public shares;

    // Track depositors for frontend enumeration
    address[] public depositors;
    mapping(address => bool) private isDepositor;

    // Chainlink ETH/USD price feed
    AggregatorV3Interface public immutable priceFeed;

    event Deposited(address indexed user, uint256 ethAmount, uint256 sharesIssued, int256 ethUsdPrice);
    event Withdrawn(address indexed user, uint256 ethAmount, uint256 sharesBurned, int256 ethUsdPrice);
    event TraderExecuted(uint256 amount, string marketId, string direction, int256 ethUsdPrice);
    event TraderReturned(uint256 amount, int256 ethUsdPrice);

    modifier onlyOwner() {
        require(msg.sender == owner, "Not owner");
        _;
    }

    modifier onlyTrader() {
        require(msg.sender == trader, "Not authorized trader");
        _;
    }

    constructor(address _trader, address _priceFeed) {
        owner = msg.sender;
        trader = _trader;
        priceFeed = AggregatorV3Interface(_priceFeed);
    }

    // ── Chainlink Price Feed ──────────────────────────────────────────

    /// @notice Get latest ETH/USD price from Chainlink (8 decimals)
    function getLatestPrice() public view returns (int256) {
        (, int256 price,,,) = priceFeed.latestRoundData();
        return price;
    }

    /// @notice Total vault value in USD (18 decimals)
    function totalAssetsUsd() external view returns (uint256) {
        int256 price = getLatestPrice();
        if (price <= 0) return 0;
        // ETH balance (18 decimals) * price (8 decimals) / 1e8 = USD (18 decimals)
        return (address(this).balance * uint256(price)) / 1e8;
    }

    /// @notice User's balance in USD (18 decimals)
    function balanceOfUsd(address user) external view returns (uint256) {
        if (totalShares == 0) return 0;
        int256 price = getLatestPrice();
        if (price <= 0) return 0;
        uint256 ethBalance = (shares[user] * address(this).balance) / totalShares;
        return (ethBalance * uint256(price)) / 1e8;
    }

    // ── User actions ─────────────────────────────────────────────────

    /// @notice Deposit ETH into the vault, receive proportional shares
    function deposit() external payable {
        require(msg.value > 0, "Zero deposit");

        uint256 newShares;
        if (totalShares == 0 || address(this).balance == msg.value) {
            // First deposit: 1 share per wei
            newShares = msg.value;
        } else {
            // Proportional: shares = deposit * totalShares / (vaultBalance - deposit)
            // vaultBalance already includes msg.value at this point
            newShares = (msg.value * totalShares) / (address(this).balance - msg.value);
        }

        shares[msg.sender] += newShares;
        totalShares += newShares;

        if (!isDepositor[msg.sender]) {
            depositors.push(msg.sender);
            isDepositor[msg.sender] = true;
        }

        emit Deposited(msg.sender, msg.value, newShares, getLatestPrice());
    }

    /// @notice Withdraw proportional ETH by burning shares
    /// @param shareAmount Number of shares to burn
    function withdraw(uint256 shareAmount) external {
        require(shareAmount > 0, "Zero shares");
        require(shares[msg.sender] >= shareAmount, "Insufficient shares");

        uint256 ethAmount = (shareAmount * address(this).balance) / totalShares;

        shares[msg.sender] -= shareAmount;
        totalShares -= shareAmount;

        (bool ok,) = msg.sender.call{value: ethAmount}("");
        require(ok, "Transfer failed");

        emit Withdrawn(msg.sender, ethAmount, shareAmount, getLatestPrice());
    }

    // ── Trader actions ───────────────────────────────────────────────

    /// @notice Trader withdraws ETH to place a bet
    function traderExecute(uint256 amount, string calldata marketId, string calldata direction) external onlyTrader {
        require(address(this).balance >= amount, "Insufficient vault balance");

        (bool ok,) = trader.call{value: amount}("");
        require(ok, "Transfer failed");

        emit TraderExecuted(amount, marketId, direction, getLatestPrice());
    }

    /// @notice Trader returns funds (winnings or unused capital)
    function traderReturn() external payable onlyTrader {
        emit TraderReturned(msg.value, getLatestPrice());
    }

    // ── View functions ───────────────────────────────────────────────

    /// @notice ETH value of a user's shares
    function balanceOf(address user) external view returns (uint256) {
        if (totalShares == 0) return 0;
        return (shares[user] * address(this).balance) / totalShares;
    }

    /// @notice Current vault total ETH
    function totalAssets() external view returns (uint256) {
        return address(this).balance;
    }

    /// @notice Price per share in wei (for UI display)
    function sharePrice() external view returns (uint256) {
        if (totalShares == 0) return 1e18; // 1:1 before any deposits
        return (address(this).balance * 1e18) / totalShares;
    }

    /// @notice Number of unique depositors
    function depositorCount() external view returns (uint256) {
        return depositors.length;
    }

    // ── Admin ────────────────────────────────────────────────────────

    function setTrader(address _trader) external onlyOwner {
        trader = _trader;
    }

    receive() external payable {}
}
