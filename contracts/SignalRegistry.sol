// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title SignalRegistry
 * @notice Immutable commitment registry for prediction market signals.
 *         Signals are written before market resolution — accuracy is verifiable onchain.
 *         Only an authorized backend address may write; anyone may read.
 */
contract SignalRegistry {
    struct SignalData {
        bytes32 id;
        string  platform;
        string  marketId;
        string  direction;       // "YES" | "NO" | "BULL" | "BEAR" | "OVER" | "UNDER"
        uint256 confidence;      // basis points: 7500 = 75%
        uint256 closeTime;       // unix timestamp of expected market close
        bytes32 reasoningHash;   // keccak256 of reasoning text stored offchain
        bool    resolved;
        bool    correct;
    }

    address public immutable backend;
    address public accuracyLedger; // set once after deploy via setAccuracyLedger()
    mapping(bytes32 => SignalData) private _signals;
    bytes32[] private _signalIds;

    event SignalCommitted(
        bytes32 indexed signalId,
        string  platform,
        string  marketId,
        string  direction,
        uint256 confidence,
        uint256 closeTime
    );

    event SignalResolved(bytes32 indexed signalId, bool correct);

    error NotAuthorized();
    error AlreadyResolved(bytes32 signalId);
    error LedgerAlreadySet();

    modifier onlyBackend() {
        if (msg.sender != backend) revert NotAuthorized();
        _;
    }

    modifier onlyAuthorized() {
        if (msg.sender != backend && msg.sender != accuracyLedger) revert NotAuthorized();
        _;
    }

    constructor(address _backend) {
        backend = _backend;
    }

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
        // Idempotent — CRE workflow may retry
        if (_signals[signalId].closeTime != 0) return;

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

    /**
     * @notice One-time setter: wire the AccuracyLedger so it can call markResolved().
     *         Must be called after both contracts are deployed (chicken-and-egg).
     */
    function setAccuracyLedger(address _ledger) external onlyBackend {
        if (accuracyLedger != address(0)) revert LedgerAlreadySet();
        accuracyLedger = _ledger;
    }

    /**
     * @notice Mark a signal resolved. Called by AccuracyLedger after DON callback,
     *         or by the backend directly.
     */
    function markResolved(bytes32 signalId, bool correct) external onlyAuthorized {
        SignalData storage sig = _signals[signalId];
        if (sig.resolved) revert AlreadyResolved(signalId);
        sig.resolved = true;
        sig.correct  = correct;
        emit SignalResolved(signalId, correct);
    }

    /**
     * @notice Returns signal IDs that have passed their closeTime but are not yet resolved.
     *         Used by SignalAutomation.checkUpkeep().
     */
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
}
