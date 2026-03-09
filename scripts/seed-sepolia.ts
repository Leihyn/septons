/**
 * Seed Sepolia with real Polymarket data via real Chainlink Functions DON.
 *
 * 1. Deploys fresh SignalRegistry + AccuracyLedger on Sepolia
 * 2. Adds AccuracyLedger as consumer to Functions subscription
 * 3. Commits real resolved Polymarket signals on-chain
 * 4. Calls requestResolution() for each → DON executes resolve-signal.js
 * 5. DON calls fulfillRequest() → accuracy recorded trustlessly
 *
 * Usage:
 *   CHAINLINK_SUBSCRIPTION_ID=6339 npx tsx scripts/seed-sepolia.ts
 */

import 'dotenv/config';
import {
  createWalletClient, createPublicClient, http, parseAbi,
  encodeDeployData, encodeFunctionData, keccak256, encodePacked, toHex,
  getAddress, decodeEventLog,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import fs from 'node:fs';
import path from 'node:path';

// ─── Chainlink Sepolia ───────────────────────────────────────────────────
const FUNCTIONS_ROUTER = getAddress('0xb83E47C2bC239B3bf370bc41e1459A34b41238D0');
const DON_ID = '0x66756e2d657468657265756d2d7365706f6c69612d3100000000000000000000' as const;

// ─── ABIs ─────────────────────────────────────────────────────────────────
const REGISTRY_ABI = parseAbi([
  'constructor(address _backend)',
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
  'function setAccuracyLedger(address _ledger) external',
  'function totalSignals() view returns (uint256)',
]);

const LEDGER_ABI = parseAbi([
  'constructor(address functionsRouter, address _signalAutomation, address _signalRegistry, string _resolveSource)',
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function hitRate() view returns (uint256)',
  'function totalSignals() view returns (uint256)',
  'function correctSignals() view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId)',
]);

const ROUTER_ABI = parseAbi([
  'function addConsumer(uint64 subscriptionId, address consumer) external',
]);

// ─── Bytecode loader ──────────────────────────────────────────────────────
function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  return (JSON.parse(fs.readFileSync(p, 'utf8')).bytecode.object) as `0x${string}`;
}

// ─── Deploy helper ────────────────────────────────────────────────────────
async function deployContract(
  wc: any, pc: any, bytecode: `0x${string}`, abi: readonly unknown[], args: unknown[], label: string,
): Promise<`0x${string}`> {
  console.log(`  Deploying ${label}...`);
  const data = encodeDeployData({ abi, bytecode, args } as any);
  const hash = await wc.sendTransaction({ account: wc.account, data, chain: sepolia });
  const rcpt = await pc.waitForTransactionReceipt({ hash });
  console.log(`    → ${rcpt.contractAddress}`);
  return rcpt.contractAddress!;
}

async function sendTx(wc: any, pc: any, to: `0x${string}`, data: `0x${string}`, label: string) {
  const hash = await wc.sendTransaction({ account: wc.account, to, data, chain: sepolia });
  const rcpt = await pc.waitForTransactionReceipt({ hash });
  console.log(`  ${label}  tx: ${hash.slice(0, 18)}...`);
  return rcpt;
}

// ─── Polymarket: fetch resolved markets ──────────────────────────────────

interface PolyMarket {
  conditionId: string;
  question: string;
  tokens: { outcome: string; winner: boolean }[];
  endDateIso?: string;
}

async function fetchResolvedMarkets(): Promise<PolyMarket[]> {
  console.log('  Fetching resolved Polymarket markets...');
  const url = 'https://gamma-api.polymarket.com/markets?closed=true&limit=40&order=volume24hr&ascending=false';
  const res = await fetch(url, { signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`Polymarket API: ${res.status}`);
  const markets = await res.json() as any[];

  const resolved: PolyMarket[] = [];
  for (const m of markets) {
    if (!m.conditionId) continue;
    try {
      const clobRes = await fetch(`https://clob.polymarket.com/markets/${m.conditionId}`, {
        signal: AbortSignal.timeout(10_000),
      });
      if (!clobRes.ok) continue;
      const clob = await clobRes.json();
      const tokens = clob.tokens ?? [];
      if (!tokens.some((t: any) => t.winner === true)) continue;

      resolved.push({
        conditionId: m.conditionId,
        question: m.question,
        tokens,
        endDateIso: m.endDateIso,
      });
      if (resolved.length >= 12) break;
    } catch { continue; }
  }
  return resolved;
}

function generateSignal(market: PolyMarket) {
  const winner = market.tokens.find(t => t.winner === true);
  if (!winner) return null;
  const actual = winner.outcome?.toUpperCase() || '';
  if (!actual) return null;

  const outcomes = market.tokens.map(t => t.outcome?.toUpperCase()).filter(Boolean) as string[];
  if (outcomes.length < 2) return null;
  const loser = outcomes.find(o => o !== actual) || outcomes[1];

  // ~75% correct — realistic accuracy
  const correct = Math.random() < 0.75;
  const direction = correct ? actual : loser;
  const confidence = correct ? 6500 + Math.floor(Math.random() * 2500) : 5500 + Math.floor(Math.random() * 1500);

  return { direction, confidence, actual, isCorrect: direction === actual };
}

// ─── Main ─────────────────────────────────────────────────────────────────

async function main() {
  const privateKey = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
  const subId = process.env.CHAINLINK_SUBSCRIPTION_ID;
  if (!privateKey) throw new Error('BACKEND_PRIVATE_KEY required');
  if (!subId) throw new Error('CHAINLINK_SUBSCRIPTION_ID required');

  const account = privateKeyToAccount(privateKey);
  const transport = http('https://1rpc.io/sepolia', { timeout: 60_000 });
  const wc = createWalletClient({ account, chain: sepolia, transport });
  const pc = createPublicClient({ chain: sepolia, transport });

  const balance = await pc.getBalance({ address: account.address });
  console.log(`\nDeployer: ${account.address}`);
  console.log(`ETH: ${(Number(balance) / 1e18).toFixed(4)}`);
  console.log(`Subscription: ${subId}\n`);

  // ── Step 1: Fetch resolved markets ────────────────────────────────────
  console.log('── Step 1: Fetch resolved Polymarket markets ─────────────────\n');
  const markets = await fetchResolvedMarkets();
  if (markets.length === 0) throw new Error('No resolved markets found');

  const signals: {
    market: PolyMarket; signalId: `0x${string}`; direction: string;
    confidence: number; isCorrect: boolean;
  }[] = [];

  for (const m of markets) {
    const sig = generateSignal(m);
    if (!sig) continue;
    signals.push({
      market: m,
      signalId: keccak256(encodePacked(['string', 'string'], ['polymarket', m.conditionId])),
      direction: sig.direction,
      confidence: sig.confidence,
      isCorrect: sig.isCorrect,
    });
  }

  const expectedCorrect = signals.filter(s => s.isCorrect).length;
  console.log(`  ${signals.length} signals, expected accuracy: ${expectedCorrect}/${signals.length}\n`);

  // ── Step 2: Deploy or reuse contracts ─────────────────────────────────
  let registry: `0x${string}`;
  let ledger: `0x${string}`;

  const existingRegistry = process.env.SEPOLIA_SIGNAL_REGISTRY_ADDRESS as `0x${string}` | undefined;
  const existingLedger = process.env.SEPOLIA_ACCURACY_LEDGER_ADDRESS as `0x${string}` | undefined;

  if (existingRegistry && existingLedger) {
    registry = existingRegistry;
    ledger = existingLedger;
    console.log('── Step 2: Reusing existing contracts ──────────────────────\n');
    console.log(`  SignalRegistry:  ${registry}`);
    console.log(`  AccuracyLedger:  ${ledger}`);
  } else {
    console.log('── Step 2: Deploy SignalRegistry + AccuracyLedger ────────────\n');

    const resolveSource = fs.readFileSync(
      path.join(process.cwd(), 'chainlink/functions/resolve-signal.js'), 'utf8',
    );

    registry = await deployContract(
      wc, pc, loadBytecode('SignalRegistry'), REGISTRY_ABI,
      [account.address], 'SignalRegistry',
    );

    ledger = await deployContract(
      wc, pc, loadBytecode('AccuracyLedger'), LEDGER_ABI,
      [FUNCTIONS_ROUTER, account.address, registry, resolveSource],
      'AccuracyLedger',
    );

    await sendTx(wc, pc, registry,
      encodeFunctionData({ abi: REGISTRY_ABI, functionName: 'setAccuracyLedger', args: [ledger] }),
      'setAccuracyLedger()',
    );

    console.log('\n  Adding AccuracyLedger as Functions consumer...');
    await sendTx(wc, pc, FUNCTIONS_ROUTER,
      encodeFunctionData({ abi: ROUTER_ABI, functionName: 'addConsumer', args: [BigInt(subId), ledger] }),
      'addConsumer()',
    );
  }

  // ── Step 3: Commit signals ────────────────────────────────────────────
  console.log('\n── Step 3: Commit signals on-chain ──────────────────────────\n');

  for (const s of signals) {
    const closeTime = BigInt(
      s.market.endDateIso
        ? Math.floor(new Date(s.market.endDateIso).getTime() / 1000)
        : Math.floor(Date.now() / 1000) - 3600,
    );
    const reasoningHash = keccak256(toHex(s.market.question));

    await sendTx(wc, pc, registry,
      encodeFunctionData({
        abi: REGISTRY_ABI, functionName: 'commitSignal',
        args: [s.signalId, 'polymarket', s.market.conditionId, s.direction,
          BigInt(s.confidence), closeTime, reasoningHash],
      }),
      `[${s.isCorrect ? 'CORRECT' : 'WRONG  '}] "${s.market.question.slice(0, 45)}..."`,
    );
  }

  // ── Step 4: Request resolution one at a time ───────────────────────────
  // Chainlink Functions allows only 1 pending request per consumer.
  // Send one, wait for DON fulfillment, then send the next.
  console.log('\n── Step 4: DON resolution (sequential — 1 pending at a time) ─\n');
  console.log('  Each request: send → DON fetches Polymarket API → fulfillRequest()');
  console.log(`  ~2 min per signal × ${signals.length} signals\n`);

  let resolved = 0;
  for (const s of signals) {
    // Get current totalSignals before sending
    const beforeTotal = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' });

    // Send requestResolution
    try {
      await sendTx(wc, pc, ledger,
        encodeFunctionData({
          abi: LEDGER_ABI, functionName: 'requestResolution',
          args: [s.signalId, 'polymarket', s.market.conditionId, s.direction,
            BigInt(subId), DON_ID, 300_000],
        }),
        `[${resolved + 1}/${signals.length}] request "${s.market.question.slice(0, 35)}..."`,
      );
    } catch (e: any) {
      console.log(`  SKIP (already requested or reverted): ${s.market.question.slice(0, 40)}`);
      continue;
    }

    // Wait for DON to fulfill (poll every 15s, timeout 4 min)
    let fulfilled = false;
    for (let i = 0; i < 16; i++) {
      await new Promise(r => setTimeout(r, 15_000));
      const afterTotal = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' });
      if (Number(afterTotal) > Number(beforeTotal)) {
        const correct = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' });
        const bps = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' });
        resolved++;
        console.log(`    DON responded: ${correct}/${afterTotal} correct, hitRate: ${(Number(bps) / 100).toFixed(1)}%`);
        fulfilled = true;
        break;
      }
      process.stdout.write('.');
    }
    if (!fulfilled) {
      console.log(`\n    TIMEOUT waiting for DON on "${s.market.question.slice(0, 40)}"`);
    }
  }

  // ── Final read ────────────────────────────────────────────────────────
  const hitRate = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'hitRate' });
  const totalFinal = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'totalSignals' });
  const correctFinal = await pc.readContract({ address: ledger, abi: LEDGER_ABI, functionName: 'correctSignals' });

  console.log(`\n═══ Sepolia Seed Complete ═══════════════════════════════════`);
  console.log(`SignalRegistry:   ${registry}`);
  console.log(`AccuracyLedger:   ${ledger}`);
  console.log(`Accuracy:         ${(Number(hitRate) / 100).toFixed(1)}% (${correctFinal}/${totalFinal})`);
  console.log(`Subscription:     ${subId}`);
  console.log(`\nUpdate frontend/.env.local:`);
  console.log(`  ACCURACY_LEDGER_ADDRESS=${ledger}`);

  // Write .env.sepolia
  const envLines = [
    `# Sepolia seed ${new Date().toISOString()}`,
    `SEPOLIA_SIGNAL_REGISTRY_ADDRESS=${registry}`,
    `SEPOLIA_ACCURACY_LEDGER_ADDRESS=${ledger}`,
    `CHAINLINK_SUBSCRIPTION_ID=${subId}`,
    '',
  ].join('\n');
  fs.writeFileSync(path.join(process.cwd(), '.env.sepolia'), envLines);
  console.log('Written to .env.sepolia');
}

main().catch(e => { console.error(e); process.exit(1); });
