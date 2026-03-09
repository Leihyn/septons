/**
 * One-shot: Deploy MockFunctionsRouter + AccuracyLedger,
 * then drive all 10 signals through the proper Chainlink call path.
 *
 * requestId is captured from the receipt log — no eth_getLogs required.
 * Includes 1.5s delay between txs to avoid Tenderly rate limiting.
 *
 * Usage:
 *   TENDERLY_RPC_URL=... BACKEND_PRIVATE_KEY=... \
 *   SIGNAL_REGISTRY_ADDRESS=... \
 *   npx tsx scripts/setup-accuracy-ledger.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
  encodeFunctionData, encodeDeployData,
  encodeAbiParameters, parseAbiParameters,
  decodeEventLog,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';
import path from 'node:path';

// ─── Config ──────────────────────────────────────────────────────────────────

const RPC         = process.env.TENDERLY_RPC_URL!;
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;

if (!RPC || !PRIVATE_KEY) {
  console.error('Set: TENDERLY_RPC_URL  BACKEND_PRIVATE_KEY');
  process.exit(1);
}

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet  = createWalletClient({ account, transport: http(RPC, { timeout: 120_000 }) });
const reader  = createPublicClient({ transport: http(RPC, { timeout: 120_000 }) });

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const DELAY = 5000; // 5s between txs — Tenderly free tier burst limit

// ─── ABIs ─────────────────────────────────────────────────────────────────────

const MOCK_ROUTER_ABI = parseAbi([
  'function fulfillMockRequest(address target, bytes32 requestId, bytes response) external',
]);

const LEDGER_ABI = parseAbi([
  'constructor(address functionsRouter, address _signalAutomation, address _signalRegistry, string _resolveSource)',
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function hitRate() external view returns (uint256)',
  'function totalSignals() external view returns (uint256)',
  'function correctSignals() external view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId)',
]);

const AUTOMATION_ABI = parseAbi([
  'constructor(address _registry, address _ledger, uint64 _subscriptionId, bytes32 _donId, uint32 _gasLimit)',
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  return (JSON.parse(fs.readFileSync(p, 'utf8')).bytecode.object) as `0x${string}`;
}

async function deployContract(
  bytecode: `0x${string}`,
  abi: readonly unknown[],
  args: unknown[],
  label: string,
): Promise<`0x${string}`> {
  await sleep(DELAY);
  console.log(`Deploying ${label}...`);
  const data = encodeDeployData({ abi, bytecode, args } as Parameters<typeof encodeDeployData>[0]);
  const hash = await wallet.sendTransaction({ account, data, chain: null });
  const rcpt = await reader.waitForTransactionReceipt({ hash });
  console.log(`  → ${rcpt.contractAddress}  (${hash.slice(0, 14)}…)`);
  return rcpt.contractAddress!;
}

async function sendTx(to: `0x${string}`, data: `0x${string}`, label: string) {
  await sleep(DELAY);
  const hash = await wallet.sendTransaction({ account, to, data, chain: null });
  const rcpt = await reader.waitForTransactionReceipt({ hash });
  process.stdout.write(`  ${label}  ${hash.slice(0, 14)}…\n`);
  return rcpt;
}

// ─── Signal definitions ───────────────────────────────────────────────────────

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
  console.log(`Deployer: ${account.address}\n`);

  // 1. MockFunctionsRouter
  const mockRouter = await deployContract(
    loadBytecode('MockFunctionsRouter'),
    [{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }],
    [],
    'MockFunctionsRouter',
  );

  // 2. AccuracyLedger wired to MockFunctionsRouter
  //    signalAutomation = deployer (so deployer can call requestResolution)
  const resolveSource = fs.existsSync('chainlink/functions/resolve-signal.js')
    ? fs.readFileSync('chainlink/functions/resolve-signal.js', 'utf8')
    : '// mock';

  // Need a SignalRegistry address — use env var or deploy a dummy
  const registryAddr = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}` || account.address;

  const ledger = await deployContract(
    loadBytecode('AccuracyLedger'),
    LEDGER_ABI,
    [mockRouter, account.address, registryAddr, resolveSource],
    'AccuracyLedger',
  );

  // 3. For each signal: requestResolution → capture requestId → fulfillMockRequest
  console.log('\n── requestResolution + fulfillMockRequest ──────────────────────');
  const ZERO_DON = ('0x' + '0'.repeat(64)) as `0x${string}`;

  for (const s of SIGNALS) {
    const signalId = keccak256(encodePacked(['string', 'string'], ['mock', s.id]));
    console.log(`\n[${s.id}]  expected: ${s.correct ? '✓ correct' : '✗ wrong'}`);

    // a. requestResolution
    const reqRcpt = await sendTx(
      ledger,
      encodeFunctionData({
        abi: LEDGER_ABI,
        functionName: 'requestResolution',
        args: [signalId, 'mock', s.id, s.direction, BigInt(0), ZERO_DON, 300_000],
      }),
      `requestResolution`,
    );

    // b. Parse requestId from receipt log data (not indexed → in data field)
    let requestId: `0x${string}` | null = null;
    for (const log of reqRcpt.logs) {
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

    if (!requestId) {
      console.log(`  ⚠ Could not parse requestId from receipt — skipping fulfillment`);
      continue;
    }
    console.log(`  requestId: ${requestId.slice(0, 14)}…`);

    // c. fulfillMockRequest → handleOracleFulfillment → fulfillRequest → OutcomeRecorded
    const response = encodeAbiParameters(
      parseAbiParameters('uint256'),
      [BigInt(s.correct ? 1 : 0)],
    ) as `0x${string}`;

    await sendTx(
      mockRouter,
      encodeFunctionData({
        abi: MOCK_ROUTER_ABI,
        functionName: 'fulfillMockRequest',
        args: [ledger, requestId, response],
      }),
      `fulfillMockRequest → OutcomeRecorded(correct=${s.correct})`,
    );
  }

  // 6. Verify final state
  const [bps, total, correct] = await Promise.all([
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);

  console.log('\n── AccuracyLedger final state ──────────────────────────────────');
  console.log(`totalSignals:   ${total}`);
  console.log(`correctSignals: ${correct}`);
  console.log(`hitRate():      ${bps} bps = ${(Number(bps) / 100).toFixed(1)}%`);

  console.log('\n── Update these in .env and frontend/.env.local ────────────────');
  console.log(`ACCURACY_LEDGER_ADDRESS=${ledger}`);
  console.log(`MOCK_FUNCTIONS_ROUTER_ADDRESS=${mockRouter}`);
}

main().catch(e => { console.error(e); process.exit(1); });
