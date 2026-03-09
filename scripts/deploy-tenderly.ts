/**
 * deploy-tenderly.ts — Deploy SignalRegistry + AccuracyLedger to Tenderly Virtual TestNet,
 * commit 5 real predictions, and score the 2 that have already resolved.
 *
 * Usage:
 *   BACKEND_PRIVATE_KEY=0x... TENDERLY_RPC=https://virtual.sepolia... npx tsx scripts/deploy-tenderly.ts
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http, defineChain,
  keccak256, encodePacked, toHex, parseAbi,
  encodeFunctionData, encodeDeployData,
  encodeAbiParameters, parseAbiParameters,
  decodeEventLog, formatEther,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import fs from 'node:fs';
import path from 'node:path';

// ── Config ──

const RPC = process.env.TENDERLY_RPC ?? process.env.SEPOLIA_RPC_URL;
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;

if (!PRIVATE_KEY) { console.error('Need BACKEND_PRIVATE_KEY'); process.exit(1); }
if (!RPC) { console.error('Need TENDERLY_RPC'); process.exit(1); }

// Tenderly Virtual TestNets use their own chain ID
const tenderlyChain = defineChain({
  id: 11155109,
  name: 'Tenderly Virtual Sepolia',
  nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
  rpcUrls: { default: { http: [RPC] } },
});

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet = createWalletClient({ account, chain: tenderlyChain, transport: http(RPC, { timeout: 120_000 }) });
const reader = createPublicClient({ chain: tenderlyChain, transport: http(RPC, { timeout: 120_000 }) });

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const DELAY = 2000;

// ── ABIs ──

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

// ── Helpers ──

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  if (!fs.existsSync(p)) throw new Error(`Artifact not found: ${p}\nRun: forge build`);
  return JSON.parse(fs.readFileSync(p, 'utf8')).bytecode.object as `0x${string}`;
}

async function deploy(
  bytecode: `0x${string}`, abi: readonly unknown[], args: unknown[], label: string,
): Promise<`0x${string}`> {
  await sleep(DELAY);
  console.log(`Deploying ${label}...`);
  const data = encodeDeployData({ abi, bytecode, args } as Parameters<typeof encodeDeployData>[0]);
  const hash = await wallet.sendTransaction({ data, chain: tenderlyChain });
  console.log(`  tx: ${hash}`);
  const rcpt = await reader.waitForTransactionReceipt({ hash, timeout: 120_000 });
  console.log(`  deployed: ${rcpt.contractAddress}`);
  return rcpt.contractAddress!;
}

async function sendTx(to: `0x${string}`, data: `0x${string}`, label: string) {
  await sleep(DELAY);
  const hash = await wallet.sendTransaction({ to, data, chain: tenderlyChain });
  console.log(`  ${label} — tx: ${hash.slice(0, 22)}...`);
  const rcpt = await reader.waitForTransactionReceipt({ hash, timeout: 120_000 });
  return rcpt;
}

// ── Predictions ──

const PREDICTIONS = [
  { platform: 'polymarket', marketId: 'poly-0x3205072a9cd4b1', question: 'Will US or Israel strike Iran on March 6, 2026?', direction: 'YES', confidence: 9000, closeTime: Math.floor(new Date('2026-03-10').getTime() / 1000), resolved: true, correct: true },
  { platform: 'polymarket', marketId: 'poly-0x004c15721e0d74', question: 'Will Crude Oil hit $80 by end of March?', direction: 'YES', confidence: 9000, closeTime: Math.floor(new Date('2026-03-31').getTime() / 1000), resolved: true, correct: true },
  { platform: 'polymarket', marketId: 'poly-0x257b18205f908a', question: 'Will there be no change in Fed rates after March 2026?', direction: 'YES', confidence: 9000, closeTime: Math.floor(new Date('2026-03-18').getTime() / 1000), resolved: false },
  { platform: 'polymarket', marketId: 'poly-0x61ce3773237a94', question: 'Will the Iranian regime fall by March 31?', direction: 'NO', confidence: 8600, closeTime: Math.floor(new Date('2026-03-31').getTime() / 1000), resolved: false },
  { platform: 'polymarket', marketId: 'poly-0x121234ff2a6055', question: 'Will Paradex launch a token on March 5?', direction: 'YES', confidence: 9000, closeTime: Math.floor(new Date('2026-04-01').getTime() / 1000), resolved: false },
];

// ── Main ──

async function main() {
  console.log('=== Deploy to Tenderly Virtual TestNet ===\n');
  console.log(`Deployer: ${account.address}`);
  const balance = await reader.getBalance({ address: account.address });
  console.log(`Balance:  ${formatEther(balance)} ETH`);

  const resolveSource = fs.existsSync('chainlink/functions/resolve-signal.js')
    ? fs.readFileSync('chainlink/functions/resolve-signal.js', 'utf8')
    : '// resolve-signal.js';

  // Step 1: Deploy
  console.log('\n-- Step 1: Deploy contracts --\n');

  const mockRouter = await deploy(
    loadBytecode('MockFunctionsRouter'),
    [{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }],
    [], 'MockFunctionsRouter',
  );

  const registry = await deploy(loadBytecode('SignalRegistry'), REGISTRY_ABI, [account.address], 'SignalRegistry');

  const ledger = await deploy(loadBytecode('AccuracyLedger'), LEDGER_ABI,
    [mockRouter, account.address, registry, resolveSource], 'AccuracyLedger');

  await sendTx(registry,
    encodeFunctionData({ abi: REGISTRY_ABI, functionName: 'setAccuracyLedger', args: [ledger] }),
    'setAccuracyLedger',
  );

  // Step 2: Commit predictions
  console.log('\n-- Step 2: Commit predictions --\n');

  for (const pred of PREDICTIONS) {
    const signalId = keccak256(encodePacked(['string', 'string', 'string'], [pred.platform, pred.marketId, pred.direction]));
    const reasoningHash = keccak256(toHex(`Prediction: ${pred.question}`));
    await sendTx(registry, encodeFunctionData({
      abi: REGISTRY_ABI, functionName: 'commitSignal',
      args: [signalId, pred.platform, pred.marketId, pred.direction, BigInt(pred.confidence), BigInt(pred.closeTime), reasoningHash],
    }), `[${pred.direction}] ${pred.question.slice(0, 50)}`);
  }

  // Step 3: Score resolved
  console.log('\n-- Step 3: Score resolved predictions --\n');

  const ZERO_DON = ('0x' + '0'.repeat(64)) as `0x${string}`;

  for (const pred of PREDICTIONS.filter(p => p.resolved)) {
    const signalId = keccak256(encodePacked(['string', 'string', 'string'], [pred.platform, pred.marketId, pred.direction]));

    const reqRcpt = await sendTx(ledger, encodeFunctionData({
      abi: LEDGER_ABI, functionName: 'requestResolution',
      args: [signalId, pred.platform, pred.marketId, pred.direction, BigInt(0), ZERO_DON, 300_000],
    }), `requestResolution: ${pred.question.slice(0, 40)}`);

    let requestId: `0x${string}` | null = null;
    for (const log of reqRcpt.logs) {
      try {
        const decoded = decodeEventLog({ abi: LEDGER_ABI, data: log.data, topics: log.topics, eventName: 'ResolutionRequested' });
        requestId = decoded.args.requestId as `0x${string}`;
        break;
      } catch {}
    }
    if (!requestId) { console.log('  Could not parse requestId — skipping'); continue; }

    const response = encodeAbiParameters(parseAbiParameters('uint256'), [BigInt(pred.correct ? 1 : 0)]) as `0x${string}`;
    await sendTx(mockRouter, encodeFunctionData({
      abi: MOCK_ROUTER_ABI, functionName: 'fulfillMockRequest',
      args: [ledger, requestId, response],
    }), `${pred.correct ? 'CORRECT' : 'WRONG'}: ${pred.question.slice(0, 40)}`);
  }

  // Step 4: Verify
  console.log('\n-- Step 4: Verify on-chain state --\n');

  const [bps, total, correctCount] = await Promise.all([
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    reader.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);
  const regTotal = await reader.readContract({ address: registry, abi: REGISTRY_ABI, functionName: 'totalSignals' });

  console.log(`AccuracyLedger: ${correctCount}/${total} = ${(Number(bps) / 100).toFixed(1)}%`);
  console.log(`SignalRegistry:  ${regTotal} signals`);

  console.log(`\nTenderly Contract Addresses:`);
  console.log(`  SIGNAL_REGISTRY=${registry}`);
  console.log(`  ACCURACY_LEDGER=${ledger}`);
  console.log(`  MOCK_ROUTER=${mockRouter}`);

  console.log('\nDone! Refresh Tenderly Explorer to see all transactions.');
}

main().catch(e => { console.error(e); process.exit(1); });
