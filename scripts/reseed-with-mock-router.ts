/**
 * Reseed AccuracyLedger via the proper Chainlink call path.
 *
 * Replaces the tenderly_setStorageAt hack with real transactions:
 *   requestResolution() → MockFunctionsRouter.sendRequest() → requestId
 *   fulfillMockRequest() → AccuracyLedger.handleOracleFulfillment()
 *                        → fulfillRequest() → OutcomeRecorded event
 *
 * After this runs, Tenderly Explorer shows the FunctionsRouter calling
 * handleOracleFulfillment — the same trace structure as on mainnet.
 *
 * Usage:
 *   TENDERLY_RPC_URL=... BACKEND_PRIVATE_KEY=... \
 *   SIGNAL_REGISTRY_ADDRESS=... \
 *   npx tsx scripts/reseed-with-mock-router.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
  encodeFunctionData, encodeAbiParameters, parseAbiParameters,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';
import path from 'node:path';

// ─── Config ──────────────────────────────────────────────────────────────────

const RPC_URL       = process.env.TENDERLY_RPC_URL!;
const PRIVATE_KEY   = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
const REGISTRY_ADDR = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}`;

if (!RPC_URL || !PRIVATE_KEY || !REGISTRY_ADDR) {
  console.error('Set: TENDERLY_RPC_URL, BACKEND_PRIVATE_KEY, SIGNAL_REGISTRY_ADDRESS');
  process.exit(1);
}

const account      = privateKeyToAccount(PRIVATE_KEY);
const walletClient = createWalletClient({ account, transport: http(RPC_URL, { timeout: 120_000 }) });
const publicClient = createPublicClient({ transport: http(RPC_URL, { timeout: 120_000 }) });

// ─── ABIs ─────────────────────────────────────────────────────────────────────

const MOCK_ROUTER_ABI = parseAbi([
  'constructor()',
  'function fulfillMockRequest(address target, bytes32 requestId, bytes response) external',
]);

const LEDGER_ABI = parseAbi([
  'constructor(address functionsRouter, address _signalAutomation, string _resolveSource)',
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function hitRate() external view returns (uint256)',
  'function totalSignals() external view returns (uint256)',
  'function correctSignals() external view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 indexed requestId)',
]);

const AUTOMATION_ABI = parseAbi([
  'constructor(address _registry, address _ledger, uint64 _subscriptionId, bytes32 _donId, uint32 _gasLimit)',
]);

const REGISTRY_ABI = parseAbi([
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
]);

// ─── Helpers ─────────────────────────────────────────────────────────────────

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  const a = JSON.parse(fs.readFileSync(p, 'utf8'));
  return a.bytecode.object as `0x${string}`;
}

async function deployContract(
  bytecode: `0x${string}`,
  abi: readonly unknown[],
  args: unknown[],
  label: string,
): Promise<`0x${string}`> {
  const { encodeDeployData } = await import('viem');
  console.log(`\nDeploying ${label}...`);
  const data = encodeDeployData({ abi, bytecode, args } as Parameters<typeof encodeDeployData>[0]);
  const hash = await walletClient.sendTransaction({ account, data, chain: null });
  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  ${receipt.contractAddress}  (tx: ${hash.slice(0, 18)}…)`);
  return receipt.contractAddress!;
}

async function tx(to: `0x${string}`, data: `0x${string}`, label: string) {
  const hash = await walletClient.sendTransaction({ account, to, data, chain: null });
  await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  ${label}  tx: ${hash.slice(0, 18)}…`);
  return hash;
}

// ─── Signal definitions ───────────────────────────────────────────────────────

const SIGNALS = [
  { id: 'mock-fed-mar',  direction: 'YES', confidence: 7800, correct: true  },
  { id: 'mock-cpi-feb',  direction: 'NO',  confidence: 7200, correct: true  },
  { id: 'mock-oil-wk11', direction: 'YES', confidence: 8100, correct: true  },
  { id: 'mock-btc-100k', direction: 'NO',  confidence: 6900, correct: false },
  { id: 'mock-jobs-mar', direction: 'YES', confidence: 7500, correct: true  },
  { id: 'mock-gdp-q1',   direction: 'YES', confidence: 8300, correct: true  },
  { id: 'mock-eth-5k',   direction: 'NO',  confidence: 7100, correct: true  },
  { id: 'mock-spx-5k',   direction: 'YES', confidence: 6800, correct: true  },
  { id: 'mock-fomc-may', direction: 'YES', confidence: 7600, correct: true  },
  { id: 'mock-pce-feb',  direction: 'NO',  confidence: 7900, correct: true  },
];

// ─── Main ─────────────────────────────────────────────────────────────────────

async function main() {
  console.log(`Deployer: ${account.address}`);

  // 1. MockFunctionsRouter
  const mockRouter = await deployContract(
    loadBytecode('MockFunctionsRouter'),
    [{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }],
    [],
    'MockFunctionsRouter',
  );

  // 2. AccuracyLedger — wired to mockRouter, signalAutomation = deployer
  const resolveSource = fs.existsSync('chainlink/functions/resolve-signal.js')
    ? fs.readFileSync('chainlink/functions/resolve-signal.js', 'utf8')
    : '// mock';

  const ledger = await deployContract(
    loadBytecode('AccuracyLedger'),
    LEDGER_ABI,
    [mockRouter, account.address, resolveSource],
    'AccuracyLedger',
  );

  // 3. SignalAutomation — wired to new ledger (for demo completeness)
  const automation = await deployContract(
    loadBytecode('SignalAutomation'),
    AUTOMATION_ABI,
    [REGISTRY_ADDR, ledger, BigInt(0), ('0x' + '0'.repeat(64)) as `0x${string}`, 300_000],
    'SignalAutomation',
  );

  // 4. Re-commit all signals to SignalRegistry (idempotent)
  console.log('\n─── Committing signals to SignalRegistry ────────────────────────');
  const closeTime = BigInt(Math.floor(Date.now() / 1000) - 3600);
  for (const s of SIGNALS) {
    const signalId      = keccak256(encodePacked(['string', 'string'], ['mock', s.id]));
    const reasoningHash = keccak256(toHex(s.id));
    await tx(
      REGISTRY_ADDR,
      encodeFunctionData({
        abi: REGISTRY_ABI,
        functionName: 'commitSignal',
        args: [signalId, 'mock', s.id, s.direction, BigInt(s.confidence), closeTime, reasoningHash],
      }),
      `commitSignal [${s.id}]`,
    );
  }

  // 5. requestResolution + fulfillMockRequest for each signal
  console.log('\n─── Resolving via MockFunctionsRouter ───────────────────────────');
  const ZERO_DON_ID = ('0x' + '0'.repeat(64)) as `0x${string}`;
  const RESOLUTION_TOPIC = keccak256(toHex('ResolutionRequested(bytes32,bytes32)'));

  for (const s of SIGNALS) {
    const signalId = keccak256(encodePacked(['string', 'string'], ['mock', s.id]));
    process.stdout.write(`\n[${s.id}] expected: ${s.correct ? '✓' : '✗'}\n`);

    // a. requestResolution → MockFunctionsRouter.sendRequest() → requestId stored
    const reqHash = await walletClient.sendTransaction({
      account, chain: null, to: ledger,
      data: encodeFunctionData({
        abi: LEDGER_ABI,
        functionName: 'requestResolution',
        args: [signalId, 'mock', s.id, s.direction, BigInt(0), ZERO_DON_ID, 300_000],
      }),
    });
    const reqReceipt = await publicClient.waitForTransactionReceipt({ hash: reqHash });
    console.log(`  requestResolution  tx: ${reqHash.slice(0, 18)}…`);

    // b. Parse ResolutionRequested event to get requestId
    const log = reqReceipt.logs.find(l => l.topics[0] === RESOLUTION_TOPIC);
    if (!log || !log.topics[2]) {
      console.log(`  ⚠ No ResolutionRequested event — skipping`);
      continue;
    }
    const requestId = log.topics[2] as `0x${string}`;

    // c. fulfillMockRequest → handleOracleFulfillment → fulfillRequest → OutcomeRecorded
    const response = encodeAbiParameters(
      parseAbiParameters('uint256'),
      [BigInt(s.correct ? 1 : 0)],
    ) as `0x${string}`;

    await tx(
      mockRouter,
      encodeFunctionData({
        abi: MOCK_ROUTER_ABI,
        functionName: 'fulfillMockRequest',
        args: [ledger, requestId, response],
      }),
      `fulfillMockRequest ${s.correct ? '→ OutcomeRecorded(correct=true)' : '→ OutcomeRecorded(correct=false)'}`,
    );
  }

  // 6. Verify
  const [bps, total, correct] = await Promise.all([
    publicClient.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' }),
    publicClient.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    publicClient.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);

  console.log('\n─── AccuracyLedger final state ─────────────────────────────────');
  console.log(`totalSignals:   ${total}`);
  console.log(`correctSignals: ${correct}`);
  console.log(`hitRate():      ${bps} bps = ${(Number(bps) / 100).toFixed(1)}%`);

  console.log('\n─── Add to .env and frontend/.env.local ────────────────────────');
  console.log(`ACCURACY_LEDGER_ADDRESS=${ledger}`);
  console.log(`SIGNAL_AUTOMATION_ADDRESS=${automation}`);
  console.log(`MOCK_FUNCTIONS_ROUTER_ADDRESS=${mockRouter}`);
}

main().catch(e => { console.error(e); process.exit(1); });
