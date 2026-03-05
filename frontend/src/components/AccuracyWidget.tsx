/**
 * AccuracyWidget — server component.
 *
 * Reads hitRate(), totalSignals, correctSignals directly from AccuracyLedger.sol
 * via viem. No wallet required. No API middleware. The number comes from the chain.
 *
 * Placed on the dashboard above the signal table.
 * Phase 7 of BUILD_PLAN.md.
 */

import { createPublicClient, http } from 'viem';
import { bsc } from 'viem/chains';

const LEDGER_ADDRESS = (process.env.ACCURACY_LEDGER_ADDRESS ?? '') as `0x${string}`;
const TENDERLY_RPC   = process.env.TENDERLY_RPC_URL ?? process.env.NEXT_PUBLIC_API_URL;
const EXPLORER_URL   = process.env.TENDERLY_EXPLORER_URL ?? '';

const ABI = [
  { name: 'hitRate',        type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256', name: '' }] },
  { name: 'totalSignals',   type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256', name: '' }] },
  { name: 'correctSignals', type: 'function', stateMutability: 'view', inputs: [], outputs: [{ type: 'uint256', name: '' }] },
] as const;

async function readLedger() {
  if (!LEDGER_ADDRESS || LEDGER_ADDRESS === '0x') return null;

  const transport = TENDERLY_RPC ? http(TENDERLY_RPC) : http();
  const client = createPublicClient({ chain: bsc, transport });

  try {
    const [hitRateBps, total, correct] = await Promise.all([
      client.readContract({ address: LEDGER_ADDRESS, abi: ABI, functionName: 'hitRate' }),
      client.readContract({ address: LEDGER_ADDRESS, abi: ABI, functionName: 'totalSignals' }),
      client.readContract({ address: LEDGER_ADDRESS, abi: ABI, functionName: 'correctSignals' }),
    ]);
    return { hitRateBps, total, correct };
  } catch {
    return null;
  }
}

export default async function AccuracyWidget() {
  const data = await readLedger();

  const hasData  = data !== null && data.total > BigInt(0);
  const pct      = hasData ? (Number(data!.hitRateBps) / 100).toFixed(1) : null;
  const total    = hasData ? data!.total.toString() : '0';
  const correct  = hasData ? data!.correct.toString() : '0';

  return (
    <div
      className="bento-cell"
      style={{
        display: 'flex', flexDirection: 'column', gap: 6,
        borderLeft: '2px solid var(--accent)',
      }}
    >
      {/* Label */}
      <div style={{
        fontSize: 10, color: 'var(--text-3)',
        textTransform: 'uppercase', letterSpacing: '0.1em',
      }}>
        Verified accuracy
      </div>

      {/* Big number */}
      <div style={{
        fontSize: 32, fontFamily: 'var(--font-mono)',
        fontVariantNumeric: 'tabular-nums',
        color: hasData ? 'var(--accent)' : 'var(--text-3)',
        lineHeight: 1,
      }}>
        {pct != null ? `${pct}%` : '—'}
      </div>

      {/* Counts */}
      <div style={{ fontSize: 11, color: 'var(--text-3)' }}>
        {hasData
          ? `${correct} correct / ${total} signals`
          : 'Awaiting resolved signals'}
      </div>

      {/* Trust indicator */}
      <div style={{ fontSize: 10, color: 'var(--text-3)', lineHeight: 1.5 }}>
        Verified by Chainlink oracle &mdash; we cannot change this number.
      </div>

      {/* Explorer link */}
      {EXPLORER_URL && hasData && (
        <a
          href={EXPLORER_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="accuracy-explorer-link"
        >
          view contract in Tenderly →
        </a>
      )}

      {/* Placeholder state — contract not yet deployed */}
      {!LEDGER_ADDRESS && (
        <div style={{ fontSize: 10, color: 'var(--text-3)' }}>
          Deploy AccuracyLedger and set ACCURACY_LEDGER_ADDRESS env var.
        </div>
      )}
    </div>
  );
}
