// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

/**
 * @title SignalRegistry
 * @notice CRE receiver contract for Septons AI signal data.
 *
 * The CRE workflow encodes a report as ABI-packed (uint256,uint256,uint256,uint256):
 *   confidenceBps  — signal confidence × 10,000 (e.g. 87% → 8700)
 *   platformCode   — prediction market platform enum (polymarket=1, kalshi=2, ...)
 *   directionCode  — 0 = Bullish, 1 = Bearish
 *   signalCount    — number of active signals at the time of the report
 *
 * Every time the CRE DON reaches consensus and calls onReport(), a
 * SignalRecorded event is emitted so consumers can react in real-time.
 */
contract SignalRegistry {
    // ── Errors ──────────────────────────────────────────────────────────────
    error Unauthorized();

    // ── Events ──────────────────────────────────────────────────────────────
    event SignalRecorded(
        uint256 indexed reportId,
        uint256 confidenceBps,
        uint256 platformCode,
        uint256 directionCode,
        uint256 signalCount,
        uint256 timestamp
    );

    // ── Storage ─────────────────────────────────────────────────────────────
    address public immutable FORWARDER;   // CRE forwarder address on this chain
    uint256 public reportCount;

    struct SignalReport {
        uint256 confidenceBps;
        uint256 platformCode;
        uint256 directionCode;
        uint256 signalCount;
        uint256 timestamp;
    }

    mapping(uint256 => SignalReport) public reports;

    // ── Constructor ─────────────────────────────────────────────────────────
    // forwarder: pass address(0) to skip sender check during testing
    constructor(address forwarder) {
        FORWARDER = forwarder;
    }

    // ── IReceiver ────────────────────────────────────────────────────────────
    /**
     * @notice Called by the CRE forwarder with consensus-aggregated data.
     * @param  report  ABI-encoded (uint256 confidenceBps, uint256 platformCode,
     *                               uint256 directionCode, uint256 signalCount)
     */
    function onReport(bytes calldata /* metadata */, bytes calldata report) external {
        if (FORWARDER != address(0) && msg.sender != FORWARDER) revert Unauthorized();

        (
            uint256 confidenceBps,
            uint256 platformCode,
            uint256 directionCode,
            uint256 signalCount
        ) = abi.decode(report, (uint256, uint256, uint256, uint256));

        uint256 id = ++reportCount;

        reports[id] = SignalReport({
            confidenceBps: confidenceBps,
            platformCode:  platformCode,
            directionCode: directionCode,
            signalCount:   signalCount,
            timestamp:     block.timestamp
        });

        emit SignalRecorded(id, confidenceBps, platformCode, directionCode, signalCount, block.timestamp);
    }

    /**
     * @notice Latest signal report for quick reads.
     */
    function latestReport() external view returns (SignalReport memory) {
        return reports[reportCount];
    }

    /**
     * @dev ERC-165 support.
     */
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        // IReceiver interface ID
        return interfaceId == 0x01ffc9a7 || interfaceId == bytes4(keccak256("onReport(bytes,bytes)"));
    }
}
