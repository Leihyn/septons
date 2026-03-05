// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {AutomationCompatibleInterface} from "@chainlink/contracts/src/v0.8/automation/AutomationCompatible.sol";

/**
 * @title SignalAutomation
 * @notice Chainlink Automation upkeep that polls SignalRegistry for expired,
 *         unresolved signals and requests Chainlink Functions resolution for each.
 *
 *         Automation calls checkUpkeep() every block. When pending signals exist,
 *         it calls performUpkeep() which triggers AccuracyLedger.requestResolution().
 *         The DON then fetches the market result and writes back via fulfillRequest().
 *
 *         This is fully autonomous — no human intervention required after registration.
 */

interface ISignalRegistry {
    struct SignalData {
        bytes32 id;
        string  platform;
        string  marketId;
        string  direction;
        uint256 confidence;
        uint256 closeTime;
        bytes32 reasoningHash;
        bool    resolved;
        bool    correct;
    }
    function getPendingResolution() external view returns (bytes32[] memory);
    function getSignal(bytes32 signalId) external view returns (SignalData memory);
}

interface IAccuracyLedger {
    function requestResolution(
        bytes32        signalId,
        string calldata platform,
        string calldata marketId,
        string calldata direction,
        uint64         subscriptionId,
        bytes32        donId,
        uint32         gasLimit
    ) external;
    function signalRequested(bytes32 signalId) external view returns (bool);
}

contract SignalAutomation is AutomationCompatibleInterface {
    ISignalRegistry public immutable registry;
    IAccuracyLedger public immutable ledger;

    uint64  public subscriptionId;
    bytes32 public donId;
    uint32  public gasLimit;

    address public immutable admin;

    event UpkeepPerformed(bytes32 indexed signalId);

    error NotAdmin();

    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    constructor(
        address _registry,
        address _ledger,
        uint64  _subscriptionId,
        bytes32 _donId,
        uint32  _gasLimit
    ) {
        registry       = ISignalRegistry(_registry);
        ledger         = IAccuracyLedger(_ledger);
        subscriptionId = _subscriptionId;
        donId          = _donId;
        gasLimit       = _gasLimit;
        admin          = msg.sender;
    }

    /**
     * @notice Automation calls this view function every block.
     *         Returns true + the first pending signal if any need resolution.
     */
    function checkUpkeep(bytes calldata)
        external
        view
        override
        returns (bool upkeepNeeded, bytes memory performData)
    {
        bytes32[] memory pending = registry.getPendingResolution();
        for (uint256 i; i < pending.length; i++) {
            if (!ledger.signalRequested(pending[i])) {
                return (true, abi.encode(pending[i]));
            }
        }
        return (false, bytes(""));
    }

    /**
     * @notice Automation calls this when checkUpkeep returns true.
     *         Sends a Chainlink Functions request for the pending signal.
     */
    function performUpkeep(bytes calldata performData) external override {
        bytes32 signalId = abi.decode(performData, (bytes32));

        // Guard: re-check in case state changed between check and perform
        if (ledger.signalRequested(signalId)) return;

        ISignalRegistry.SignalData memory sig = registry.getSignal(signalId);
        if (sig.resolved || block.timestamp <= sig.closeTime) return;

        ledger.requestResolution(
            signalId,
            sig.platform,
            sig.marketId,
            sig.direction,
            subscriptionId,
            donId,
            gasLimit
        );

        emit UpkeepPerformed(signalId);
    }

    // ─── Admin ────────────────────────────────────────────────────────────────

    function setSubscriptionId(uint64 id) external onlyAdmin { subscriptionId = id; }
    function setDonId(bytes32 id) external onlyAdmin { donId = id; }
    function setGasLimit(uint32 limit) external onlyAdmin { gasLimit = limit; }
}
