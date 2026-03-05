/**
 * Onchain commitment helper for Market Scout.
 *
 * Calls SignalRegistry.commitSignal() after a high-confidence signal is stored
 * in Supabase. Writes the tx hash and signal ID back to agent_signals.
 *
 * No-ops gracefully when SIGNAL_REGISTRY_ADDRESS or BACKEND_PRIVATE_KEY are unset —
 * the agent runs normally without the onchain layer.
 */

import {
  createWalletClient, createPublicClient, http,
  keccak256, encodePacked, toHex, parseAbi,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { db } from '../../lib/supabase';

const REGISTRY_ADDRESS  = process.env.SIGNAL_REGISTRY_ADDRESS as `0x${string}` | undefined;
const PRIVATE_KEY       = process.env.BACKEND_PRIVATE_KEY as `0x${string}` | undefined;
const RPC_URL           = process.env.TENDERLY_RPC_URL ?? process.env.BSC_RPC_URL ?? 'https://bsc-dataseed1.binance.org';

const REGISTRY_ABI = parseAbi([
  'function commitSignal(bytes32 signalId, string platform, string marketId, string direction, uint256 confidence, uint256 closeTime, bytes32 reasoningHash) external',
]);

export interface CommitParams {
  supabaseId: string;   // agent_signals.id — used to write back tx hash
  platform:   string;
  marketId:   string;
  direction:  string;
  confidence: number;   // 0–1
  closeTime:  number;   // unix timestamp (seconds)
  reasoning:  string;
}

/**
 * Commits a signal to SignalRegistry onchain and writes the tx hash back to Supabase.
 * Non-blocking — call with .catch() in the agent so failures are logged, not thrown.
 */
export async function commitSignalOnchain(params: CommitParams): Promise<void> {
  if (!REGISTRY_ADDRESS || !PRIVATE_KEY) return; // silently skip if not configured

  const { supabaseId, platform, marketId, direction, confidence, closeTime, reasoning } = params;

  const signalId      = keccak256(encodePacked(['string', 'string'], [platform, marketId]));
  const reasoningHash = keccak256(toHex(reasoning ?? ''));
  const confidenceBps = BigInt(Math.round(confidence * 10_000)); // 0.75 → 7500
  const closeTimeBn   = BigInt(Math.floor(closeTime));

  const account      = privateKeyToAccount(PRIVATE_KEY);
  const walletClient = createWalletClient({ account, transport: http(RPC_URL) });
  const publicClient = createPublicClient({ transport: http(RPC_URL) });

  const hash = await walletClient.writeContract({
    chain: null,
    address: REGISTRY_ADDRESS,
    abi: REGISTRY_ABI,
    functionName: 'commitSignal',
    args: [signalId, platform, marketId, direction, confidenceBps, closeTimeBn, reasoningHash],
  });

  await publicClient.waitForTransactionReceipt({ hash });

  console.log(`[MarketScout] Committed onchain: ${signalId.slice(0, 12)}… tx: ${hash}`);

  // Write back to Supabase — non-fatal if it fails
  await db
    .from('agent_signals')
    .update({ onchain_tx_hash: hash, signal_registry_id: signalId })
    .eq('id', supabaseId);
}
