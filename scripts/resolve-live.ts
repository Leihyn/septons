/**
 * resolve-live.ts — Check committed live predictions against market outcomes.
 *
 * Phase 1 companion to commit-live.ts. Run this after markets have resolved.
 *
 * Flow:
 *   1. Query Supabase for is_live_prediction=true signals that are still active
 *   2. For each: check Polymarket CLOB API for resolution
 *   3. If resolved: drive through MockFunctionsRouter → AccuracyLedger → markResolved
 *   4. Update Supabase signal status
 *
 * Usage:
 *   npx tsx scripts/resolve-live.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, parseAbi,
  encodeFunctionData,
  encodeAbiParameters, parseAbiParameters,
  decodeEventLog,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createClient } from '@supabase/supabase-js';

// ── Config ──────────────────────────────────────────────────────────────────

const RPC            = process.env.TENDERLY_RPC_URL!;
const PRIVATE_KEY    = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
const LEDGER_ADDR    = process.env.ACCURACY_LEDGER_ADDRESS as `0x${string}`;
const MOCK_ROUTER    = process.env.MOCK_FUNCTIONS_ROUTER_ADDRESS as `0x${string}`;
const SUPABASE_URL   = process.env.SUPABASE_URL!;
const SUPABASE_KEY   = process.env.SUPABASE_SERVICE_ROLE_KEY!;

if (!RPC || !PRIVATE_KEY || !LEDGER_ADDR || !MOCK_ROUTER) {
  console.error('Required: TENDERLY_RPC_URL  BACKEND_PRIVATE_KEY  ACCURACY_LEDGER_ADDRESS  MOCK_FUNCTIONS_ROUTER_ADDRESS');
  process.exit(1);
}

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet  = createWalletClient({ account, transport: http(RPC, { timeout: 120_000 }) });
const reader  = createPublicClient({ transport: http(RPC, { timeout: 120_000 }) });
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const DELAY = 5000;

const MOCK_ROUTER_ABI = parseAbi([
  'function fulfillMockRequest(address target, bytes32 requestId, bytes response) external',
]);

const LEDGER_ABI = parseAbi([
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function hitRate() external view returns (uint256)',
  'function totalSignals() external view returns (uint256)',
  'function correctSignals() external view returns (uint256)',
  'event ResolutionRequested(bytes32 indexed signalId, bytes32 requestId)',
]);

// ── Check market resolution on Polymarket ───────────────────────────────────

async function checkResolution(conditionId: string): Promise<{ resolved: boolean; winner: string | null }> {
  try {
    const res = await fetch(`https://clob.polymarket.com/markets/${conditionId}`, {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return { resolved: false, winner: null };

    const data = await res.json() as any;
    const tokens = data.tokens ?? [];
    const winnerToken = tokens.find((t: any) => t.winner === true);

    if (!winnerToken) return { resolved: false, winner: null };
    return { resolved: true, winner: winnerToken.outcome?.toUpperCase() || null };
  } catch {
    return { resolved: false, winner: null };
  }
}

// ── Main ────────────────────────────────────────────────────────────────────

async function main() {
  console.log('Phase 1: Resolve live predictions\n');

  // 1. Get pending live predictions from Supabase
  const { data: signals, error } = await supabase
    .from('agent_signals')
    .select('*')
    .eq('is_live_prediction', true)
    .eq('status', 'active')
    .order('created_at', { ascending: true });

  if (error) {
    console.error('Supabase error:', error.message);
    process.exit(1);
  }

  if (!signals || signals.length === 0) {
    console.log('No pending live predictions. Run commit-live.ts first.');
    process.exit(0);
  }

  console.log(`Found ${signals.length} pending live predictions:\n`);

  let resolved = 0;
  let correct = 0;
  let pending = 0;

  const ZERO_DON = ('0x' + '0'.repeat(64)) as `0x${string}`;

  for (const sig of signals) {
    const conditionId = sig.market_id.replace('poly-', '');

    // Pad conditionId back to full length if it was truncated
    // The commit-live script stores poly-{first16chars}
    // We need the full conditionId to check resolution
    // Try gamma API to find the full conditionId
    let fullConditionId = conditionId;

    console.log(`[${sig.direction}] ${(sig.market_title || sig.market_id).slice(0, 55)}`);

    // Check if market has resolved
    const result = await checkResolution(fullConditionId);

    if (!result.resolved) {
      const expiresAt = sig.expires_at ? new Date(sig.expires_at) : null;
      const daysLeft = expiresAt ? Math.round((expiresAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)) : '?';
      console.log(`  Pending — ${daysLeft} days until close`);
      pending++;
      continue;
    }

    // Market resolved — check if our prediction was correct
    const ourDirection = sig.direction?.toUpperCase();
    const marketWinner = result.winner;
    const isCorrect = ourDirection === marketWinner;

    console.log(`  Resolved: winner=${marketWinner}, ours=${ourDirection} → ${isCorrect ? 'CORRECT' : 'WRONG'}`);

    // Drive through AccuracyLedger
    if (sig.signal_registry_id) {
      const signalId = sig.signal_registry_id as `0x${string}`;

      try {
        // a. requestResolution
        await sleep(DELAY);
        const reqData = encodeFunctionData({
          abi: LEDGER_ABI,
          functionName: 'requestResolution',
          args: [signalId, 'polymarket', sig.market_id, sig.direction, BigInt(0), ZERO_DON, 300_000],
        });
        const reqHash = await wallet.sendTransaction({ account, to: LEDGER_ADDR, data: reqData, chain: null });
        const reqRcpt = await reader.waitForTransactionReceipt({ hash: reqHash });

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
          } catch { /* not this event */ }
        }

        if (!requestId) {
          console.log(`  Could not parse requestId — skipping fulfillment`);
          continue;
        }

        // c. fulfillMockRequest
        const response = encodeAbiParameters(
          parseAbiParameters('uint256'),
          [BigInt(isCorrect ? 1 : 0)],
        ) as `0x${string}`;

        await sleep(DELAY);
        await wallet.sendTransaction({
          account,
          to: MOCK_ROUTER,
          data: encodeFunctionData({
            abi: MOCK_ROUTER_ABI,
            functionName: 'fulfillMockRequest',
            args: [LEDGER_ADDR, requestId, response],
          }),
          chain: null,
        });

        console.log(`  On-chain: AccuracyLedger updated (correct=${isCorrect})`);
      } catch (e) {
        console.log(`  On-chain error: ${e instanceof Error ? e.message : 'unknown'}`);
      }
    }

    // Update Supabase
    await supabase
      .from('agent_signals')
      .update({ status: isCorrect ? 'acted' : 'expired' })
      .eq('id', sig.id);

    resolved++;
    if (isCorrect) correct++;
  }

  // Summary
  console.log('\n── Summary ──────────────────────────────────────────────────────');
  console.log(`Resolved: ${resolved}  Correct: ${correct}  Pending: ${pending}`);

  if (resolved > 0) {
    console.log(`Live accuracy: ${correct}/${resolved} = ${((correct / resolved) * 100).toFixed(1)}%`);
  }

  // Read on-chain state
  const [bps, total, correctOnchain] = await Promise.all([
    reader.readContract({ address: LEDGER_ADDR, abi: LEDGER_ABI, functionName: 'hitRate' }),
    reader.readContract({ address: LEDGER_ADDR, abi: LEDGER_ABI, functionName: 'totalSignals' }),
    reader.readContract({ address: LEDGER_ADDR, abi: LEDGER_ABI, functionName: 'correctSignals' }),
  ]);

  console.log(`\nAccuracyLedger: ${correctOnchain}/${total} = ${(Number(bps) / 100).toFixed(1)}%`);
}

main().catch(e => { console.error(e); process.exit(1); });
