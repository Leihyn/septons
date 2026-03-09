// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {FunctionsClient} from "@chainlink/contracts/src/v0.8/functions/v1_0_0/FunctionsClient.sol";
import {FunctionsRequest} from "@chainlink/contracts/src/v0.8/functions/v1_0_0/libraries/FunctionsRequest.sol";

interface ISignalRegistry {
    function markResolved(bytes32 signalId, bool correct) external;
}

/**
 * @title AccuracyLedger
 * @notice Trustless accuracy oracle for prediction market signals.
 *
 *         Inherits FunctionsClient — fulfillRequest() is the ONLY write path
 *         for recording outcomes. It is called by the FunctionsRouter contract
 *         (the Chainlink DON), not by any EOA or admin.
 *
 *         No owner(). No admin. No way for Septons to influence the accuracy number.
 *         The DON resolves markets; we read the result.
 */
contract AccuracyLedger is FunctionsClient {
    using FunctionsRequest for FunctionsRequest.Request;

    // ─── State ────────────────────────────────────────────────────────────────

    address public immutable signalAutomation;
    ISignalRegistry public immutable signalRegistry;

    uint256 public totalSignals;
    uint256 public correctSignals;

    // Chainlink Functions source (set once at deploy, immutable-ish via admin)
    string  public resolveSource;

    mapping(bytes32 => bytes32) public requestToSignal;   // requestId → signalId
    mapping(bytes32 => bool)    public signalRequested;   // signalId → already requested

    // ─── Events ───────────────────────────────────────────────────────────────

    event OutcomeRecorded(bytes32 indexed signalId, bool correct, uint256 totalSignals, uint256 correctSignals);
    event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId);
    event SignalSkipped(bytes32 indexed signalId, string reason);

    // ─── Errors ───────────────────────────────────────────────────────────────

    error NotSignalAutomation();
    error AlreadyRequested(bytes32 signalId);

    // ─── Constructor ─────────────────────────────────────────────────────────

    /**
     * @param functionsRouter    Chainlink FunctionsRouter on this chain
     * @param _signalAutomation  SignalAutomation contract — the only address that may
     *                            call requestResolution()
     * @param _signalRegistry    SignalRegistry — closed loop: fulfillRequest() calls markResolved()
     * @param _resolveSource     JavaScript source for the Functions script
     */
    constructor(
        address functionsRouter,
        address _signalAutomation,
        address _signalRegistry,
        string memory _resolveSource
    ) FunctionsClient(functionsRouter) {
        signalAutomation = _signalAutomation;
        signalRegistry   = ISignalRegistry(_signalRegistry);
        resolveSource    = _resolveSource;
    }

    // ─── External ────────────────────────────────────────────────────────────

    /**
     * @notice Request Chainlink Functions to resolve a signal.
     *         Only callable by SignalAutomation.
     *         The DON fetches the market result and calls fulfillRequest().
     */
    function requestResolution(
        bytes32        signalId,
        string calldata platform,
        string calldata marketId,
        string calldata direction,
        uint64         subscriptionId,
        bytes32        donId,
        uint32         gasLimit
    ) external {
        if (msg.sender != signalAutomation) revert NotSignalAutomation();
        if (signalRequested[signalId])      revert AlreadyRequested(signalId);

        signalRequested[signalId] = true;

        FunctionsRequest.Request memory req;
        req.initializeRequestForInlineJavaScript(resolveSource);

        string[] memory args = new string[](3);
        args[0] = marketId;
        args[1] = platform;
        args[2] = direction;
        req.setArgs(args);

        bytes32 requestId = _sendRequest(req.encodeCBOR(), subscriptionId, gasLimit, donId);
        requestToSignal[requestId] = signalId;

        emit ResolutionRequested(signalId, requestId);
    }

    // ─── FunctionsClient override ─────────────────────────────────────────────

    /**
     * @notice Called by the Chainlink FunctionsRouter after the DON executes resolve-signal.js.
     *         Returns 0 (incorrect), 1 (correct), or 2 (market not yet resolved — skip).
     *
     *         Only callable by FunctionsRouter — enforced by the FunctionsClient parent.
     *         There is no admin override. There is no way to call this manually.
     */
    function fulfillRequest(
        bytes32 requestId,
        bytes memory response,
        bytes memory /* err */
    ) internal override {
        bytes32 signalId = requestToSignal[requestId];
        if (signalId == bytes32(0)) return; // unknown request — ignore

        if (response.length == 0) {
            emit SignalSkipped(signalId, "empty response");
            return;
        }

        uint256 result = abi.decode(response, (uint256));

        if (result == 2) {
            // Market not yet resolved — will be retried on next Automation cycle
            signalRequested[signalId] = false;
            emit SignalSkipped(signalId, "unresolved");
            return;
        }

        bool correct = result == 1;
        if (correct) correctSignals++;
        totalSignals++;

        // Close the loop: mark signal resolved in SignalRegistry.
        // try/catch so a revert in markResolved doesn't break accuracy recording.
        try signalRegistry.markResolved(signalId, correct) {} catch {}

        emit OutcomeRecorded(signalId, correct, totalSignals, correctSignals);
    }

    // ─── View ─────────────────────────────────────────────────────────────────

    /**
     * @notice Accuracy as basis points (7300 = 73.00%).
     *         Returns 0 if no signals have been resolved yet.
     */
    function hitRate() external view returns (uint256) {
        if (totalSignals == 0) return 0;
        return (correctSignals * 10_000) / totalSignals;
    }
}
