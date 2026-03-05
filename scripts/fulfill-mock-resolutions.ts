/**
 * Resume resolution after reseed-with-mock-router.ts partial run.
 *
 * Reads pending ResolutionRequested events from the new AccuracyLedger,
 * then calls fulfillMockRequest for each — creating proper OutcomeRecorded events.
 *
 * Also handles signals not yet requested (mock-fomc-may, mock-pce-feb).
 *
 * Usage:
 *   TENDERLY_RPC_URL=... BACKEND_PRIVATE_KEY=... \
 *   ACCURACY_LEDGER_ADDRESS=0x63e... MOCK_ROUTER_ADDRESS=0x5c8... \
 *   npx tsx scripts/fulfill-mock-resolutions.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
  encodeFunctionData, encodeAbiParameters, parseAbiParameters,
  decodeEventLog,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

// ─── Config ──────────────────────────────────────────────────────────────────

const RPC_URL     = process.env.TENDERLY_RPC_URL!;
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
const LEDGER      = (process.env.ACCURACY_LEDGER_ADDRESS ?? '0x63e1a6a3423bf21c36778a36674d47fd9d126ea2') as `0x${string}`;
const MOCK_ROUTER = (process.env.MOCK_ROUTER_ADDRESS ?? '0x5c886f80bf1e8aeb44eceb22e8ba7002d181bdd4') as `0x${string}`;

if (!RPC_URL || !PRIVATE_KEY) { console.error('Set TENDERLY_RPC_URL, BACKEND_PRIVATE_KEY'); process.exit(1); }

const account      = privateKeyToAccount(PRIVATE_KEY);
const walletClient = createWalletClient({ account, transport: http(RPC_URL, { timeout: 120_000 }) });
const publicClient = createPublicClient({ transport: http(RPC_URL, { timeout: 120_000 }) });

// ─── ABIs ─────────────────────────────────────────────────────────────────────

const LEDGER_ABI = parseAbi([
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function signalRequested(bytes32) external view returns (bool)',
  'function hitRate() external view returns (uint256)',
  'function totalSignals() external view returns (uint256)',
  'function correctSignals() external view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId)',
]);

const MOCK_ROUTER_ABI = parseAbi([
  'function fulfillMockRequest(address target, bytes32 requestId, bytes response) external',
]);

// ─── Signals ─────────────────────────────────────────────────────────────────

const SIGNALS = [
  { id: 'mock-fed-mar',  direction: 'YES', correct: true  },
  { id: 'mock-cpi-feb',  direction: 'NO',  correct: true  },
  { id: 'mock-oil-wk11', direction: 'YES', correct: true  },
  { id: 'mock-btc-100k', direction: 'NO',  correct: false },
  { id: 'mock-jobs-mar', direction: 'YES', correct: true  },
  { id: 'mock-gdp-q1',   direction: 'YES', correct: true  },
  { id: 'mock-eth-5k',   direction: 'NO',  correct: true  },
  { id: 'mock-spx-5k',   direction: 'YES', correct: true  },
  { id: 'mock-fomc-may', direction: 'YES', correct: true  },
  { id: 'mock-pce-feb',  direction: 'NO',  correct: true  },
];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`AccuracyLedger: ${LEDGER}`);
  console.log(`MockRouter:     ${MOCK_ROUTER}\n`);

  // Fetch all ResolutionRequested events from this ledger
  // Tenderly rejects fromBlock=0 — use recent window (contract just deployed)
  const latestBlock = await publicClient.getBlockNumber();
  const fromBlock   = latestBlock > BigInt(5000) ? latestBlock - BigInt(5000) : BigInt(0);

  const events = await publicClient.getLogs({
    address: LEDGER,
    event: {
      type: 'event',
      name: 'ResolutionRequested',
      inputs: [
        { name: 'signalId', type: 'bytes32', indexed: true },
        { name: 'requestId', type: 'bytes32', indexed: false },
      ],
    },
    fromBlock,
    toBlock: 'latest',
  });

  // Build signalId → requestId map from existing events
  const pendingMap = new Map<string, `0x${string}`>();
  for (const ev of events) {
    const decoded = decodeEventLog({
      abi: LEDGER_ABI,
      data: ev.data,
      topics: ev.topics,
      eventName: 'ResolutionRequested',
    });
    pendingMap.set(decoded.args.signalId as string, decoded.args.requestId as `0x${string}`);
    console.log(`Found pending: signalId ${(decoded.args.signalId as string).slice(0, 14)}… requestId ${(decoded.args.requestId as string).slice(0, 14)}…`);
  }

  const ZERO_DON = ('0x' + '0'.repeat(64)) as `0x${string}`;

  for (const s of SIGNALS) {
    const signalId = keccak256(encodePacked(['string', 'string'], ['mock', s.id]));
    let requestId  = pendingMap.get(signalId);

    console.log(`\n[${s.id}] ${s.correct ? '✓' : '✗'}`);

    if (!requestId) {
      // Not yet requested — call requestResolution
      console.log(`  Calling requestResolution...`);
      const hash = await walletClient.sendTransaction({
        account, chain: null, to: LEDGER,
        data: encodeFunctionData({
          abi: LEDGER_ABI,
          functionName: 'requestResolution',
          args: [signalId, 'mock', s.id, s.direction, BigInt(0), ZERO_DON, 300_000],
        }),
      });
      const receipt = await publicClient.waitForTransactionReceipt({ hash });
      console.log(`  requestResolution tx: ${hash.slice(0, 18)}…`);

      // Parse requestId from data field
      for (const log of receipt.logs) {
        try {
          const decoded = decodeEventLog({
            abi: LEDGER_ABI,
            data: log.data,
            topics: log.topics,
            eventName: 'ResolutionRequested',
          });
          requestId = decoded.args.requestId as `0x${string}`;
          break;
        } catch { /* not this event */ }
      }
    } else {
      console.log(`  Already requested (requestId: ${requestId.slice(0, 14)}…)`);
    }

    if (!requestId) {
      console.log(`  ⚠ Could not get requestId — skipping`);
      continue;
    }

    // fulfillMockRequest → handleOracleFulfillment → fulfillRequest → OutcomeRecorded
    const response = encodeAbiParameters(
      parseAbiParameters('uint256'),
      [BigInt(s.correct ? 1 : 0)],
    ) as `0x${string}`;

    const fulfillHash = await walletClient.sendTransaction({
      account, chain: null, to: MOCK_ROUTER,
      data: encodeFunctionData({
        abi: MOCK_ROUTER_ABI,
        functionName: 'fulfillMockRequest',
        args: [LEDGER, requestId, response],
      }),
    });
    await publicClient.waitForTransactionReceipt({ hash: fulfillHash });
    console.log(`  fulfillMockRequest tx: ${fulfillHash.slice(0, 18)}… → OutcomeRecorded`);
  }

  // Final state
  const [bps, total, correct] = await Promise.all([
    publicClient.readContract({ address: LEDGER, abi: LEDGER_ABI, functionName: 'hitRate' }),
    publicClient.readContract({ address: LEDGER, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    publicClient.readContract({ address: LEDGER, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);

  console.log('\n─── Final state ─────────────────────────────────────────────────');
  console.log(`totalSignals:   ${total}`);
  console.log(`correctSignals: ${correct}`);
  console.log(`hitRate():      ${bps} bps = ${(Number(bps) / 100).toFixed(1)}%`);
  console.log(`\nUpdate frontend/.env.local:\nACCURACY_LEDGER_ADDRESS=${LEDGER}`);
}

main().catch(e => { console.error(e); process.exit(1); });
