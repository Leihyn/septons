// ============================================================================
// Protocol Adapter Registry
//
// Maps adapter names (as stored in tenant config and env vars) to their
// ProtocolAdapter implementations. The Autonomous Trader always receives a
// ProtocolAdapter — it never imports a chain-specific module directly.
//
// To add a new protocol:
//   1. Implement ProtocolAdapter in a new file (e.g., adapters/protocol/myprotocol.ts)
//   2. Import and register it below
//   3. Add the name to AdapterName
//
// Usage:
//   const adapter = createProtocolAdapter('azuro');   // → AzuroAdapter
//   const adapter = createProtocolAdapter('pancakeswap'); // → PancakeSwapAdapter
// ============================================================================

import type { ProtocolAdapter } from './index';
import { PancakeSwapAdapter } from './pancakeswap';
import { TruthBountyAdapter } from './truthbounty';
import { AzuroAdapter }       from './azuro';
import { KalshiAdapter }      from './kalshi';
import { SXBetAdapter }       from './sxbet';
import { LimitlessAdapter }   from './limitless';
import { PolymarketAdapter }  from './polymarket';

export type AdapterName = 'pancakeswap' | 'truthbounty' | 'azuro' | 'kalshi' | 'sxbet' | 'limitless' | 'polymarket';

type AdapterFactory = () => ProtocolAdapter;

const registry = new Map<AdapterName, AdapterFactory>([
  ['pancakeswap', () => new PancakeSwapAdapter()],
  ['truthbounty', () => new TruthBountyAdapter()],
  ['azuro',       () => new AzuroAdapter()],
  ['kalshi',      () => new KalshiAdapter()],
  ['sxbet',       () => new SXBetAdapter()],
  ['limitless',   () => new LimitlessAdapter()],
  ['polymarket',  () => new PolymarketAdapter()],
]);

/**
 * Returns a new ProtocolAdapter instance for the given name.
 * Throws if the name is not registered.
 */
export function createProtocolAdapter(name: AdapterName): ProtocolAdapter {
  const factory = registry.get(name);
  if (!factory) {
    const known = [...registry.keys()].join(', ');
    throw new Error(`Unknown protocol adapter: "${name}". Registered adapters: ${known}`);
  }
  return factory();
}

/**
 * Returns the list of all registered adapter names.
 */
export function listProtocolAdapters(): AdapterName[] {
  return [...registry.keys()];
}
