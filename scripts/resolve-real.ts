/**
 * Trigger Chainlink Functions resolution for committed Kalshi signals.
 *
 * Run after markets close. This queries the agent_signals table for active
 * Kalshi signals past their expiry, then calls AccuracyLedger.requestResolution()
 * for each. The Chainlink DON fetches the Kalshi result and writes back.
 *
 * Usage:
 *   source .env.testnet && BACKEND_PRIVATE_KEY=0x... npx tsx scripts/resolve-real.ts
 */

import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import { createWalletClient, createPublicClient, http, parseAbi } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { createClient } from '@supabase/supabase-js';

const ACCURACY_LEDGER_ADDRESS = process.env.ACCURACY_LEDGER_ADDRESS as `0x${string}`;
const TENDERLY_RPC_URL        = process.env.TENDERLY_RPC_URL!;
const SUBSCRIPTION_ID         = BigInt(process.env.CHAINLINK_SUBSCRIPTION_ID ?? '0');
const DON_ID                  = (process.env.CHAINLINK_DON_ID ?? '0x' + '0'.repeat(64)) as `0x${string}`;

const LEDGER_ABI = parseAbi([
  'function requestResolution(bytes32 signalId, string platform, string marketId, string direction, uint64 subscriptionId, bytes32 donId, uint32 gasLimit) external',
  'function signalRequested(bytes32 signalId) external view returns (bool)',
]);

async function main() {
  if (!ACCURACY_LEDGER_ADDRESS) throw new Error('ACCURACY_LEDGER_ADDRESS not set');
  if (SUBSCRIPTION_ID === 0n)   throw new Error('CHAINLINK_SUBSCRIPTION_ID not set');

  const supabase = createClient(
    process.env.SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
  );

  const account      = privateKeyToAccount(process.env.BACKEND_PRIVATE_KEY as `0x${string}`);
  const walletClient = createWalletClient({ account, transport: http(TENDERLY_RPC_URL) });
  const publicClient = createPublicClient({ transport: http(TENDERLY_RPC_URL) });

  // Fetch active Kalshi signals past expiry that have an onchain signal_registry_id
  const { data: signals, error } = await supabase
    .from('agent_signals')
    .select('*')
    .eq('platform', 'kalshi')
    .eq('status', 'active')
    .not('signal_registry_id', 'is', null)
    .lt('expires_at', new Date().toISOString());

  if (error) throw new Error(`Supabase query failed: ${error.message}`);
  if (!signals || signals.length === 0) {
    console.log('No expired Kalshi signals to resolve. Check back after market close times.');
    return;
  }

  console.log(`Found ${signals.length} expired signal(s) to resolve\n`);

  for (const sig of signals) {
    const signalId = sig.signal_registry_id as `0x${string}`;
    // Normalize market ID — strip "kalshi-" prefix for the contract call
    const marketId = sig.market_id.replace(/^kalshi-/, '');

    console.log(`[${marketId}] ${sig.market_title ?? ''}`);
    console.log(`  direction: ${sig.direction}  expired: ${sig.expires_at}`);

    // Check if already requested
    const alreadyRequested = await publicClient.readContract({
      address: ACCURACY_LEDGER_ADDRESS,
      abi: LEDGER_ABI,
      functionName: 'signalRequested',
      args: [signalId],
    });

    if (alreadyRequested) {
      console.log('  ⚠ already requested — waiting for DON callback');
      continue;
    }

    try {
      const hash = await walletClient.writeContract({
        chain: null,
        address: ACCURACY_LEDGER_ADDRESS,
        abi: LEDGER_ABI,
        functionName: 'requestResolution',
        args: [signalId, 'kalshi', marketId, sig.direction, SUBSCRIPTION_ID, DON_ID, 300_000],
      });
      await publicClient.waitForTransactionReceipt({ hash });
      console.log(`  ✓ resolution requested: ${hash}`);
    } catch (e) {
      console.error(`  ✗ failed:`, e);
    }
  }

  console.log('\nDone. DON callbacks will update AccuracyLedger within a few minutes.');
  console.log('Watch hitRate() change in Tenderly Explorer.');
}

main().catch(e => { console.error(e); process.exit(1); });
