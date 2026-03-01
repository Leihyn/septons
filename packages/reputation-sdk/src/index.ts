/**
 * @septons/reputation-sdk
 *
 * Decentralized reputation SDK for prediction markets.
 * Index any protocol, get unified SeptonScore.
 *
 * @example
 * ```typescript
 * import {
 *   ReputationSDK,
 *   createPancakeSwapAdapter,
 *   createPolymarketAdapter,
 * } from '@septons/reputation-sdk';
 *
 * const sdk = new ReputationSDK({
 *   adapters: [
 *     createPancakeSwapAdapter('https://bsc-dataseed.binance.org'),
 *     createPolymarketAdapter('https://polygon-rpc.com'),
 *   ],
 * });
 *
 * await sdk.initialize();
 *
 * // Get unified SeptonScore
 * const score = await sdk.getSeptonScore('0x...');
 * console.log(`SeptonScore: ${score.totalScore} (${score.tier})`);
 *
 * // Get all bets across platforms
 * const bets = await sdk.getAllBets('0x...');
 * console.log(`Total bets: ${bets.length}`);
 * ```
 */

// Main SDK
export { ReputationSDK } from './core/ReputationSDK.js';

// Adapters
export { PancakeSwapAdapter, createPancakeSwapAdapter } from './adapters/pancakeswap.js';
export { PolymarketAdapter, createPolymarketAdapter } from './adapters/polymarket.js';

// Core
export { BaseAdapter } from './core/BaseAdapter.js';
export { ScoringEngine, scoringEngine } from './core/ScoringEngine.js';

// Types
export type {
  Bet,
  UserStats,
  SeptonScore,
  AdapterConfig,
  AdapterEvent,
  BetEvent,
  ResolveEvent,
  EventCallback,
  ProtocolAdapter,
  StorageProvider,
  ReputationSDKOptions,
} from './types/index.js';
