// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import {CCIPReceiver} from "@chainlink/contracts-ccip/contracts/applications/CCIPReceiver.sol";
import {Client} from "@chainlink/contracts-ccip/contracts/libraries/Client.sol";

/**
 * @title SignalConsumer
 * @notice CCIP receiver for Septons prediction signals.
 *         Deployed on destination chains (Ethereum Sepolia, Base Sepolia).
 *
 *         Any protocol on the destination chain reads verified signals natively
 *         from this contract — no API, no bridge, no BSC dependency.
 *
 *         Signals arrive from SignalRegistry on BSC via the CRE broadcast-ccip step.
 */
contract SignalConsumer is CCIPReceiver {
    struct Signal {
        string  platform;
        string  marketId;
        string  direction;
        uint256 confidence;  // basis points
        uint256 receivedAt;  // block.timestamp at receive
        address sourceChain; // not a chain address — stored as padding for now
    }

    // ─── State ────────────────────────────────────────────────────────────────

    mapping(bytes32 => Signal) public signals;
    bytes32[] public signalIds;

    // Optional: restrict to only accept messages from the BSC SignalRegistry sender
    address public immutable trustedSender;

    // ─── Events ───────────────────────────────────────────────────────────────

    event SignalReceived(
        bytes32 indexed signalId,
        string  platform,
        string  marketId,
        string  direction,
        uint256 confidence
    );

    // ─── Constructor ─────────────────────────────────────────────────────────

    /**
     * @param ccipRouter     CCIP Router on this chain
     * @param _trustedSender Backend address that sent the signal on the source chain.
     *                        Set to address(0) to accept from any sender (permissive during hackathon).
     */
    constructor(address ccipRouter, address _trustedSender) CCIPReceiver(ccipRouter) {
        trustedSender = _trustedSender;
    }

    // ─── CCIPReceiver override ────────────────────────────────────────────────

    /**
     * @notice Receives a signal from the BSC SignalRegistry via CCIP.
     *         Data is ABI-encoded: (bytes32 id, string platform, string marketId, string direction, uint256 confidence)
     */
    function _ccipReceive(Client.Any2EVMMessage memory message) internal override {
        // Optional sender check — skip if trustedSender is address(0)
        if (trustedSender != address(0)) {
            address sender = abi.decode(message.sender, (address));
            require(sender == trustedSender, "SignalConsumer: untrusted sender");
        }

        (
            bytes32 id,
            string memory platform,
            string memory marketId,
            string memory direction,
            uint256 confidence
        ) = abi.decode(message.data, (bytes32, string, string, string, uint256));

        // Idempotent — CCIP may retry
        if (signals[id].receivedAt != 0) return;

        signals[id] = Signal({
            platform:    platform,
            marketId:    marketId,
            direction:   direction,
            confidence:  confidence,
            receivedAt:  block.timestamp,
            sourceChain: address(0)
        });
        signalIds.push(id);

        emit SignalReceived(id, platform, marketId, direction, confidence);
    }

    // ─── View ─────────────────────────────────────────────────────────────────

    function getSignal(bytes32 signalId) external view returns (Signal memory) {
        return signals[signalId];
    }

    function totalReceived() external view returns (uint256) {
        return signalIds.length;
    }

    /**
     * @notice Returns the most recently received signal IDs.
     */
    function latestSignals(uint256 count) external view returns (bytes32[] memory) {
        uint256 len = signalIds.length;
        uint256 n   = count > len ? len : count;
        bytes32[] memory result = new bytes32[](n);
        for (uint256 i; i < n; i++) {
            result[i] = signalIds[len - n + i];
        }
        return result;
    }
}
