/**
 * Synthetic seeding — Phase 1b of BUILD_PLAN.md.
 *
 * Commits 10 mock signals to SignalRegistry, resolves them in MockMarket,
 * then calls AccuracyLedger.requestResolution() for each.
 *
 * Result: AccuracyLedger shows 9/10 (90%) within hours of running.
 * One intentional wrong signal (mock-btc-100k) makes the number credible.
 *
 * Usage:
 *   source .env.testnet && BACKEND_PRIVATE_KEY=0x... npx tsx scripts/seed-synthetic.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';

// ─── Addresses (loaded from .env.testnet after deploy.ts) ─────────────────

const SIGNAL_REGISTRY_ADDRESS = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}`;
const MOCK_MARKET_ADDRESS      = process.env.MOCK_MARKET_ADDRESS      as `0x${string}`;
const ACCURACY_LEDGER_ADDRESS  = process.env.ACCURACY_LEDGER_ADDRESS  as `0x${string}`;
const TENDERLY_RPC_URL         = process.env.TENDERLY_RPC_URL!;

const SUBSCRIPTION_ID = BigInt(process.env.CHAINLINK_SUBSCRIPTION_ID ?? '0');
const DON_ID          = (process.env.CHAINLINK_DON_ID ?? '0x' + '0'.repeat(64)) as `0x${string}`;

// ─── ABIs ─────────────────────────────────────────────────────────────────

const REGISTRY_ABI = parseAbi([
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
]);

const MOCK_ABI = parseAbi([
  'function resolve(string marketId, string result) external',
]);

const LEDGER_ABI = parseAbi([
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
]);

// ─── Synthetic signals ────────────────────────────────────────────────────

const SYNTHETIC: Array<{
  marketId: string;
  direction: 'YES' | 'NO';
  confidence: number; // basis points
  correctAnswer: 'YES' | 'NO';
  description: string;
}> = [
  { marketId: 'mock-fed-mar',    direction: 'YES', confidence: 7800, correctAnswer: 'YES', description: 'Fed holds rates in March FOMC meeting' },
  { marketId: 'mock-cpi-feb',    direction: 'NO',  confidence: 7200, correctAnswer: 'NO',  description: 'CPI does not exceed 4% in February' },
  { marketId: 'mock-oil-wk11',   direction: 'YES', confidence: 8100, correctAnswer: 'YES', description: 'Oil inventories increase in week 11' },
  { marketId: 'mock-btc-100k',   direction: 'NO',  confidence: 6900, correctAnswer: 'YES', description: 'BTC reaches $100k (intentional wrong signal)' },
  { marketId: 'mock-jobs-mar',   direction: 'YES', confidence: 7500, correctAnswer: 'YES', description: 'Non-farm payrolls above 150k in March' },
  { marketId: 'mock-gdp-q1',     direction: 'YES', confidence: 8300, correctAnswer: 'YES', description: 'US GDP growth positive in Q1' },
  { marketId: 'mock-eth-5k',     direction: 'NO',  confidence: 7100, correctAnswer: 'NO',  description: 'ETH does not reach $5k before April' },
  { marketId: 'mock-spx-5k',     direction: 'YES', confidence: 6800, correctAnswer: 'YES', description: 'S&P 500 closes above 5000 in March' },
  { marketId: 'mock-fomc-may',   direction: 'YES', confidence: 7600, correctAnswer: 'YES', description: 'Fed cuts rates at May meeting' },
  { marketId: 'mock-pce-feb',    direction: 'NO',  confidence: 7900, correctAnswer: 'NO',  description: 'PCE inflation below 3% in February' },
];

// ─── Main ─────────────────────────────────────────────────────────────────

async function main() {
  if (!SIGNAL_REGISTRY_ADDRESS) throw new Error('SIGNAL_REGISTRY_ADDRESS not set — run deploy.ts first');
  if (!MOCK_MARKET_ADDRESS)      throw new Error('MOCK_MARKET_ADDRESS not set — run deploy.ts first');
  if (!ACCURACY_LEDGER_ADDRESS)  throw new Error('ACCURACY_LEDGER_ADDRESS not set — run deploy.ts first');

  const account = privateKeyToAccount(process.env.BACKEND_PRIVATE_KEY as `0x${string}`);
  const walletClient = createWalletClient({ account, transport: http(TENDERLY_RPC_URL) });
  const publicClient = createPublicClient({ transport: http(TENDERLY_RPC_URL) });

  console.log(`Seeding ${SYNTHETIC.length} synthetic signals...`);
  console.log(`Deployer: ${account.address}\n`);

  const closeTime = BigInt(Math.floor(Date.now() / 1000) - 3600); // 1 hour ago — already expired

  for (const s of SYNTHETIC) {
    const signalId      = keccak256(encodePacked(['string', 'string'], ['mock', s.marketId]));
    const reasoningHash = keccak256(toHex(s.description));

    console.log(`\n[${s.marketId}] ${s.description}`);
    console.log(`  signal ID: ${signalId}`);
    console.log(`  direction: ${s.direction}  confidence: ${s.confidence / 100}%`);
    console.log(`  answer: ${s.correctAnswer} ${s.direction === s.correctAnswer ? '✓' : '✗ (intentional wrong)'}`);

    // 1. Commit signal to SignalRegistry
    const commitHash = await walletClient.writeContract({
      chain: null,
      address: SIGNAL_REGISTRY_ADDRESS,
      abi: REGISTRY_ABI,
      functionName: 'commitSignal',
      args: [signalId, 'mock', s.marketId, s.direction, BigInt(s.confidence), closeTime, reasoningHash],
    });
    await publicClient.waitForTransactionReceipt({ hash: commitHash });
    console.log(`  ✓ committed: ${commitHash}`);

    // 2. Resolve mock market
    const resolveHash = await walletClient.writeContract({
      chain: null,
      address: MOCK_MARKET_ADDRESS,
      abi: MOCK_ABI,
      functionName: 'resolve',
      args: [s.marketId, s.correctAnswer],
    });
    await publicClient.waitForTransactionReceipt({ hash: resolveHash });
    console.log(`  ✓ market resolved: ${resolveHash}`);

    // 3. Request resolution (triggers Chainlink Functions)
    // Only call if subscription is configured
    if (SUBSCRIPTION_ID > 0n) {
      const reqHash = await walletClient.writeContract({
        chain: null,
        address: ACCURACY_LEDGER_ADDRESS,
        abi: LEDGER_ABI,
        functionName: 'requestResolution',
        args: [signalId, 'mock', s.marketId, s.direction, SUBSCRIPTION_ID, DON_ID, 300_000],
      });
      await publicClient.waitForTransactionReceipt({ hash: reqHash });
      console.log(`  ✓ resolution requested: ${reqHash}`);
    } else {
      console.log(`  ⚠ CHAINLINK_SUBSCRIPTION_ID not set — skipping Functions request`);
      console.log(`    Set up subscription at functions.chain.link, then re-run this script`);
    }
  }

  console.log('\n─── Seeding complete ────────────────────────────────────────');
  console.log(`Signals committed: ${SYNTHETIC.length}`);
  console.log('Expected AccuracyLedger result: 9/10 (90%) after DON callbacks resolve');
  console.log('');
  console.log('If CHAINLINK_SUBSCRIPTION_ID was not set, run:');
  console.log('  npx tsx scripts/trigger-resolution.ts');
  console.log('after setting up the subscription at functions.chain.link');
}

main().catch(e => { console.error(e); process.exit(1); });
