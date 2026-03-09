// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SignalRegistryV2
 * @notice Unified signal commitment registry for Septons.
 *
 *         Two write paths, one storage:
 *           1. CRE workflow → onReport(metadata, report) — DON consensus data
 *           2. Backend wallet → commitSignal(...) — full signal metadata
 *
 *         Both paths emit SignalCommitted and store immutable predictions
 *         before market resolution. AccuracyLedger reads from this contract
 *         via getPendingResolution() and markResolved().
 *
 *         Replaces the two separate SignalRegistry contracts from V1.
 */
contract SignalRegistryV2 {
    // ── Structs ─────────────────────────────────────────────────────────────

    struct SignalData {
        bytes32 id;
        string  platform;
        string  marketId;
        string  direction;
        uint256 confidence;      // basis points: 7500 = 75%
        uint256 closeTime;       // unix timestamp of expected market close
        bytes32 reasoningHash;   // keccak256 of reasoning text stored offchain
        bool    resolved;
        bool    correct;
    }

    struct CREReport {
        uint256 confidenceBps;
        uint256 platformCode;
        uint256 directionCode;
        uint256 signalCount;
        uint256 timestamp;
    }

    // ── State ───────────────────────────────────────────────────────────────

    address public immutable backend;
    address public immutable FORWARDER;      // CRE forwarder (address(0) = skip check)
    address public accuracyLedger;

    // Backend signal storage
    mapping(bytes32 => SignalData) private _signals;
    bytes32[] private _signalIds;

    // CRE report storage
    uint256 public reportCount;
    mapping(uint256 => CREReport) public reports;

    // ── Events ──────────────────────────────────────────────────────────────

    event SignalCommitted(
        bytes32 indexed signalId,
        string  platform,
        string  marketId,
        string  direction,
        uint256 confidence,
        uint256 closeTime
    );

    event SignalResolved(bytes32 indexed signalId, bool correct);

    event SignalRecorded(
        uint256 indexed reportId,
        uint256 confidenceBps,
        uint256 platformCode,
        uint256 directionCode,
        uint256 signalCount,
        uint256 timestamp
    );

    // ── Errors ──────────────────────────────────────────────────────────────

    error NotAuthorized();
    error AlreadyResolved(bytes32 signalId);
    error LedgerAlreadySet();

    // ── Modifiers ───────────────────────────────────────────────────────────

    modifier onlyBackend() {
        if (msg.sender != backend) revert NotAuthorized();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != backend && msg.sender != accuracyLedger) revert NotAuthorized();
        _;
    }

    // ── Constructor ─────────────────────────────────────────────────────────

    /**
     * @param _backend   Backend wallet address (commits signals, sets ledger)
     * @param _forwarder CRE forwarder address (pass address(0) to skip sender check during testing)
     */
    constructor(address _backend, address _forwarder) {
        backend   = _backend;
        FORWARDER = _forwarder;
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PATH 1: Backend wallet — commitSignal()
    // ═══════════════════════════════════════════════════════════════════════

    /**
     * @notice Commit a signal before market resolution.
     *         Idempotent — duplicate commits (e.g., from CRE retries) are silently ignored.
     */
    function commitSignal(
        bytes32 signalId,
        string  calldata platform,
        string  calldata marketId,
        string  calldata direction,
        uint256 confidence,
        uint256 closeTime,
        bytes32 reasoningHash
    ) external onlyBackend {
        if (_signals[signalId].closeTime != 0) return; // idempotent

        _signals[signalId] = SignalData({
            id:            signalId,
            platform:      platform,
            marketId:      marketId,
            direction:     direction,
            confidence:    confidence,
            closeTime:     closeTime,
            reasoningHash: reasoningHash,
            resolved:      false,
            correct:       false
        });
        _signalIds.push(signalId);

        emit SignalCommitted(signalId, platform, marketId, direction, confidence, closeTime);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // PATH 2: CRE workflow — onReport()
    // ═══════════════════════════════════════════════════════════════════════

    /**
     * @notice Called by the CRE forwarder with consensus-aggregated data.
     * @param  report ABI-encoded (uint256 confidenceBps, uint256 platformCode,
     *                              uint256 directionCode, uint256 signalCount)
     */
    function onReport(bytes calldata /* metadata */, bytes calldata report) external {
        if (FORWARDER != address(0) && msg.sender != FORWARDER) revert NotAuthorized();

        (
            uint256 confidenceBps,
            uint256 platformCode,
            uint256 directionCode,
            uint256 signalCount
        ) = abi.decode(report, (uint256, uint256, uint256, uint256));

        uint256 id = ++reportCount;

        reports[id] = CREReport({
            confidenceBps: confidenceBps,
            platformCode:  platformCode,
            directionCode: directionCode,
            signalCount:   signalCount,
            timestamp:     block.timestamp
        });

        emit SignalRecorded(id, confidenceBps, platformCode, directionCode, signalCount, block.timestamp);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Resolution (AccuracyLedger integration)
    // ═══════════════════════════════════════════════════════════════════════

    function setAccuracyLedger(address _ledger) external onlyBackend {
        if (accuracyLedger != address(0)) revert LedgerAlreadySet();
        accuracyLedger = _ledger;
    }

    function markResolved(bytes32 signalId, bool correct) external onlyAuthorized {
        SignalData storage sig = _signals[signalId];
        if (sig.resolved) revert AlreadyResolved(signalId);
        sig.resolved = true;
        sig.correct  = correct;
        emit SignalResolved(signalId, correct);
    }

    // ═══════════════════════════════════════════════════════════════════════
    // Views
    // ═══════════════════════════════════════════════════════════════════════

    function getPendingResolution() external view returns (bytes32[] memory) {
        uint256 count;
        for (uint256 i; i < _signalIds.length; i++) {
            SignalData storage s = _signals[_signalIds[i]];
            if (block.timestamp > s.closeTime && !s.resolved) count++;
        }

        bytes32[] memory pending = new bytes32[](count);
        uint256 idx;
        for (uint256 i; i < _signalIds.length; i++) {
            SignalData storage s = _signals[_signalIds[i]];
            if (block.timestamp > s.closeTime && !s.resolved) {
                pending[idx++] = s.id;
            }
        }
        return pending;
    }

    function getSignal(bytes32 signalId) external view returns (SignalData memory) {
        return _signals[signalId];
    }

    function totalSignals() external view returns (uint256) {
        return _signalIds.length;
    }

    function getSignalIds(uint256 offset, uint256 limit) external view returns (bytes32[] memory) {
        uint256 len = _signalIds.length;
        if (offset >= len) return new bytes32[](0);
        uint256 end = offset + limit > len ? len : offset + limit;
        bytes32[] memory result = new bytes32[](end - offset);
        for (uint256 i = offset; i < end; i++) {
            result[i - offset] = _signalIds[i];
        }
        return result;
    }

    function latestReport() external view returns (CREReport memory) {
        return reports[reportCount];
    }

    /**
     * @dev ERC-165 support for CRE IReceiver interface.
     */
    function supportsInterface(bytes4 interfaceId) external pure returns (bool) {
        return interfaceId == 0x01ffc9a7 || interfaceId == bytes4(keccak256("onReport(bytes,bytes)"));
    }
}
