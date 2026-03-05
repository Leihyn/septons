// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockMarket
 * @notice Tenderly Virtual TestNet only. Used for synthetic seeding.
 *
 *         The resolve-signal.js Chainlink Functions script calls getResult()
 *         via eth_call when platform == "mock". This lets us populate the
 *         AccuracyLedger with a non-zero number immediately, without waiting
 *         for real market resolution.
 *
 *         DO NOT deploy to mainnet.
 */
contract MockMarket {
    mapping(string => string) public results; // marketId → "YES" | "NO" | ""

    event MarketResolved(string marketId, string result);

    /**
     * @notice Resolve a mock market. Callable by anyone on the testnet.
     */
    function resolve(string calldata marketId, string calldata result) external {
        results[marketId] = result;
        emit MarketResolved(marketId, result);
    }

    /**
     * @notice Returns the resolution result. Empty string means unresolved.
     */
    function getResult(string calldata marketId) external view returns (string memory) {
        return results[marketId];
    }
}
