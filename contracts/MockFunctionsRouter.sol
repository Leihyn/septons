// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

/**
 * @title MockFunctionsRouter
 * @notice Testnet-only stand-in for the Chainlink FunctionsRouter.
 *
 *         On a Tenderly fork the real FunctionsRouter exists but rejects
 *         sendRequest() calls without a funded subscription.  This mock
 *         accepts any call and lets the deployer push fulfilments back,
 *         exercising the exact same code path the live DON uses:
 *
 *           requestResolution() → MockFunctionsRouter.sendRequest()
 *             → returns requestId
 *           fulfillMockRequest() → AccuracyLedger.handleOracleFulfillment()
 *             → fulfillRequest() → OutcomeRecorded event
 *
 *         The AccuracyLedger code is byte-for-byte identical to production.
 *         Only the router address changes.
 */
contract MockFunctionsRouter {

    uint256 private _nonce;

    /**
     * @notice Matches the IFunctionsRouter.sendRequest signature used by FunctionsClient._sendRequest().
     *         Returns a deterministic requestId so AccuracyLedger can store requestId→signalId.
     */
    function sendRequest(
        uint64  /* subscriptionId */,
        bytes calldata /* data */,
        uint16  /* dataVersion */,
        uint32  /* callbackGasLimit */,
        bytes32 /* donId */
    ) external returns (bytes32 requestId) {
        requestId = keccak256(abi.encodePacked(msg.sender, _nonce++, block.timestamp));
    }

    /**
     * @notice Push a fulfilment to any FunctionsClient contract.
     *         Calls handleOracleFulfillment(requestId, response, '') which triggers
     *         fulfillRequest() inside AccuracyLedger — the same path the real DON uses.
     *
     * @param target    AccuracyLedger (or any FunctionsClient)
     * @param requestId The requestId returned by sendRequest (stored in requestToSignal)
     * @param response  ABI-encoded uint256: 0 = wrong, 1 = correct, 2 = unresolved
     */
    function fulfillMockRequest(
        address target,
        bytes32 requestId,
        bytes calldata response
    ) external {
        (bool ok, bytes memory err) = target.call(
            abi.encodeWithSignature(
                "handleOracleFulfillment(bytes32,bytes,bytes)",
                requestId,
                response,
                bytes("")
            )
        );
        require(ok, string(err));
    }
}
