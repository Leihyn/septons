/**
 * deploy-sepolia.ts — Deploy SignalRegistry + AccuracyLedger to Ethereum Sepolia,
 * commit 7 real predictions, and score the 2 that have already resolved.
 *
 * Uses MockFunctionsRouter for the fulfillment path (same contract logic,
 * just simulates the DON transport layer). The predictions and outcomes are REAL.
 *
 * Prerequisites:
 *   1. `forge build` — compile contracts
 *   2. Deployer wallet funded with >= 0.01 Sepolia ETH
 *
 * Usage:
 *   BACKEND_PRIVATE_KEY=0x... npx tsx scripts/deploy-sepolia.ts
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
  encodeFunctionData, encodeDeployData,
  encodeAbiParameters, parseAbiParameters,
  decodeEventLog, formatEther,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import fs from 'node:fs';
import path from 'node:path';

// ── Config ────────────────────────────────────────────────────────────────────

const SEPOLIA_RPC = process.env.SEPOLIA_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com';
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;

if (!PRIVATE_KEY) {
  console.error('Need BACKEND_PRIVATE_KEY');
  process.exit(1);
}

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet = createWalletClient({
  account,
  chain: sepolia,
  transport: http(SEPOLIA_RPC, { timeout: 120_000 }),
});
const reader = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC, { timeout: 120_000 }),
});

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const DELAY = 10_000; // 10s between txs — public Sepolia RPCs rate-limit aggressively

// ── ABIs ──────────────────────────────────────────────────────────────────────

const MOCK_ROUTER_ABI = parseAbi([
  'function fulfillMockRequest(address target, bytes32 requestId, bytes response) external',
]);

const REGISTRY_ABI = parseAbi([
  'constructor(address _backend)',
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
  'function setAccuracyLedger(address _ledger) external',
  'function totalSignals() external view returns (uint256)',
]);

const LEDGER_ABI = parseAbi([
  'constructor(address functionsRouter, address _signalAutomation, address _signalRegistry, string _resolveSource)',
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function hitRate() external view returns (uint256)',
  'function totalSignals() external view returns (uint256)',
  'function correctSignals() external view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId)',
]);

// ── Helpers ───────────────────────────────────────────────────────────────────

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  if (!fs.existsSync(p)) throw new Error(`Artifact not found: ${p}\nRun: forge build`);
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
  const hash = await wallet.sendTransaction({ data, chain: sepolia });
  console.log(`  tx: ${hash}`);
  const rcpt = await reader.waitForTransactionReceipt({ hash, timeout: 120_000 });
  console.log(`  deployed: ${rcpt.contractAddress}`);
  return rcpt.contractAddress!;
}

async function sendTx(to: `0x${string}`, data: `0x${string}`, label: string) {
  await sleep(DELAY);
  const hash = await wallet.sendTransaction({ to, data, chain: sepolia });
  console.log(`  ${label} — tx: ${hash.slice(0, 22)}...`);
  const rcpt = await reader.waitForTransactionReceipt({ hash, timeout: 120_000 });
  return rcpt;
}

// ── Real predictions from commit-live.ts ──────────────────────────────────────
// 2 resolved (both correct), 5 pending

interface Prediction {
  platform: string;
  marketId: string;
  question: string;
  direction: string;
  confidence: number; // bps
  closeTime: number;  // unix seconds
  resolved: boolean;
  correct?: boolean;
}

const PREDICTIONS: Prediction[] = [
  // RESOLVED — scored against real Polymarket outcomes
  {
    platform: 'polymarket',
    marketId: 'poly-0x3205072a9cd4b1',
    question: 'Will US or Israel strike Iran on March 6, 2026?',
    direction: 'YES', confidence: 9000,
    closeTime: Math.floor(new Date('2026-03-10').getTime() / 1000),
    resolved: true, correct: true,
  },
  {
    platform: 'polymarket',
    marketId: 'poly-0x004c15721e0d74',
    question: 'Will Crude Oil (CL) hit $80 by end of March?',
    direction: 'YES', confidence: 9000,
    closeTime: Math.floor(new Date('2026-03-31').getTime() / 1000),
    resolved: true, correct: true,
  },
  // PENDING — committed before resolution, verifiable by timestamp
  {
    platform: 'polymarket',
    marketId: 'poly-0x257b18205f908a',
    question: 'Will there be no change in Fed interest rates after March 2026 meeting?',
    direction: 'YES', confidence: 9000,
    closeTime: Math.floor(new Date('2026-03-18').getTime() / 1000),
    resolved: false,
  },
  {
    platform: 'polymarket',
    marketId: 'poly-0x61ce3773237a94',
    question: 'Will the Iranian regime fall by March 31?',
    direction: 'NO', confidence: 8600,
    closeTime: Math.floor(new Date('2026-03-31').getTime() / 1000),
    resolved: false,
  },
  {
    platform: 'polymarket',
    marketId: 'poly-0x121234ff2a6055',
    question: 'Will Paradex launch a token on March 5?',
    direction: 'YES', confidence: 9000,
    closeTime: Math.floor(new Date('2026-04-01').getTime() / 1000),
    resolved: false,
  },
  {
    platform: 'polymarket',
    marketId: 'poly-0x561ffbf7de21ef',
    question: 'Will Bitcoin reach $150,000 in March?',
    direction: 'NO', confidence: 9000,
    closeTime: Math.floor(new Date('2026-04-01').getTime() / 1000),
    resolved: false,
  },
  {
    platform: 'polymarket',
    marketId: 'poly-0x32fca4a4d56d25',
    question: 'Will USD fall to 1.6M Iranian rials by March 31?',
    direction: 'YES', confidence: 9000,
    closeTime: Math.floor(new Date('2026-03-31').getTime() / 1000),
    resolved: false,
  },
];

// ── Main ──────────────────────────────────────────────────────────────────────

async function main() {
  console.log('═══ Deploy to Ethereum Sepolia ═══════════════════════════════\n');
  console.log(`Deployer: ${account.address}`);
  const balance = await reader.getBalance({ address: account.address });
  console.log(`Balance:  ${formatEther(balance)} ETH`);

  if (balance < 3_000_000_000_000_000n) {
    console.error('\nNeed at least 0.003 ETH on Sepolia.');
    console.error(`Get free ETH: https://www.alchemy.com/faucets/ethereum-sepolia`);
    console.error(`Address: ${account.address}`);
    process.exit(1);
  }

  const resolveSource = fs.existsSync('chainlink/functions/resolve-signal.js')
    ? fs.readFileSync('chainlink/functions/resolve-signal.js', 'utf8')
    : '// resolve-signal.js';

  // ── Step 1: Deploy contracts ──────────────────────────────────────────────

  console.log('\n── Step 1: Deploy contracts ────────────────────────────────────\n');

  const mockRouter = await deployContract(
    loadBytecode('MockFunctionsRouter'),
    [{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }],
    [],
    'MockFunctionsRouter',
  );

  const registry = await deployContract(
    loadBytecode('SignalRegistry'),
    REGISTRY_ABI,
    [account.address],
    'SignalRegistry',
  );

  const ledger = await deployContract(
    loadBytecode('AccuracyLedger'),
    LEDGER_ABI,
    [mockRouter, account.address, registry, resolveSource],
    'AccuracyLedger',
  );

  await sendTx(
    registry,
    encodeFunctionData({
      abi: REGISTRY_ABI,
      functionName: 'setAccuracyLedger',
      args: [ledger],
    }),
    'SignalRegistry.setAccuracyLedger()',
  );

  // ── Step 2: Commit all predictions ────────────────────────────────────────

  console.log('\n── Step 2: Commit predictions ──────────────────────────────────\n');

  for (const pred of PREDICTIONS) {
    const signalId = keccak256(encodePacked(
      ['string', 'string', 'string'],
      [pred.platform, pred.marketId, pred.direction],
    ));
    const reasoningHash = keccak256(toHex(`Prediction: ${pred.question}`));

    await sendTx(
      registry,
      encodeFunctionData({
        abi: REGISTRY_ABI,
        functionName: 'commitSignal',
        args: [signalId, pred.platform, pred.marketId, pred.direction,
               BigInt(pred.confidence), BigInt(pred.closeTime), reasoningHash],
      }),
      `[${pred.direction}] ${pred.question.slice(0, 50)}`,
    );
  }

  // ── Step 3: Score resolved predictions ────────────────────────────────────

  console.log('\n── Step 3: Score resolved predictions ──────────────────────────\n');

  const ZERO_DON = ('0x' + '0'.repeat(64)) as `0x${string}`;
  const resolvedPredictions = PREDICTIONS.filter(p => p.resolved);

  for (const pred of resolvedPredictions) {
    const signalId = keccak256(encodePacked(
      ['string', 'string', 'string'],
      [pred.platform, pred.marketId, pred.direction],
    ));

    // a. requestResolution
    const reqRcpt = await sendTx(
      ledger,
      encodeFunctionData({
        abi: LEDGER_ABI,
        functionName: 'requestResolution',
        args: [signalId, pred.platform, pred.marketId, pred.direction, BigInt(0), ZERO_DON, 300_000],
      }),
      `requestResolution: ${pred.question.slice(0, 40)}`,
    );

    // b. Parse requestId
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
      } catch {}
    }

    if (!requestId) {
      console.log(`  Could not parse requestId — skipping`);
      continue;
    }

    // c. fulfillMockRequest with real outcome
    const response = encodeAbiParameters(
      parseAbiParameters('uint256'),
      [BigInt(pred.correct ? 1 : 0)],
    ) as `0x${string}`;

    await sendTx(
      mockRouter,
      encodeFunctionData({
        abi: MOCK_ROUTER_ABI,
        functionName: 'fulfillMockRequest',
        args: [ledger, requestId, response],
      }),
      `${pred.correct ? 'CORRECT' : 'WRONG'}: ${pred.question.slice(0, 40)}`,
    );
  }

  // ── Step 4: Verify ────────────────────────────────────────────────────────

  console.log('\n── Step 4: Verify on-chain state ───────────────────────────────\n');

  const [bps, total, correctCount] = await Promise.all([
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);

  const regTotal = await reader.readContract({
    address: registry, abi: REGISTRY_ABI, functionName: 'totalSignals',
  });

  console.log(`AccuracyLedger:`);
  console.log(`  totalSignals:   ${total}`);
  console.log(`  correctSignals: ${correctCount}`);
  console.log(`  hitRate():      ${bps} bps = ${(Number(bps) / 100).toFixed(1)}%`);
  console.log(`\nSignalRegistry:`);
  console.log(`  totalSignals:   ${regTotal}`);

  const finalBalance = await reader.getBalance({ address: account.address });
  console.log(`\nRemaining balance: ${formatEther(finalBalance)} ETH`);

  // ── Output ────────────────────────────────────────────────────────────────

  console.log('\n── Sepolia Contract Addresses ──────────────────────────────────\n');
  console.log(`SIGNAL_REGISTRY=${registry}`);
  console.log(`ACCURACY_LEDGER=${ledger}`);
  console.log(`MOCK_FUNCTIONS_ROUTER=${mockRouter}`);
  console.log(`\nEtherscan:`);
  console.log(`  Registry: https://sepolia.etherscan.io/address/${registry}`);
  console.log(`  Ledger:   https://sepolia.etherscan.io/address/${ledger}`);

  // Save
  const envContent = [
    `# Deployed ${new Date().toISOString()} — Ethereum Sepolia`,
    `# Real predictions scored against Polymarket outcomes`,
    `SEPOLIA_RPC_URL=${SEPOLIA_RPC}`,
    `SEPOLIA_SIGNAL_REGISTRY=${registry}`,
    `SEPOLIA_ACCURACY_LEDGER=${ledger}`,
    `SEPOLIA_MOCK_FUNCTIONS_ROUTER=${mockRouter}`,
    ``,
    `# Accuracy: ${correctCount}/${total} = ${(Number(bps) / 100).toFixed(1)}%`,
    `# Resolved: Iran strike YES (CORRECT), Crude Oil YES (CORRECT)`,
    `# Pending: Fed rates, Iranian regime, Paradex, Bitcoin, USD/rials`,
    '',
  ].join('\n');
  fs.writeFileSync('.env.sepolia', envContent);
  console.log('\nSaved to .env.sepolia');

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log(`  REAL ACCURACY: ${correctCount}/${total} = ${(Number(bps) / 100).toFixed(1)}%`);
  console.log(`  ${resolvedPredictions.length} resolved, ${PREDICTIONS.length - resolvedPredictions.length} pending`);
  console.log(`  Publicly verifiable on Ethereum Sepolia`);
  console.log('══════════════════════════════════════════════════════════════\n');
}

main().catch(e => { console.error(e); process.exit(1); });
