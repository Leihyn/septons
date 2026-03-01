// ============================================================================
// Autonomous Trader — Chain Client
//
// viem-based client for the PancakeSwap Prediction V2 contract on BSC.
// All on-chain reads and writes go through this module.
//
// The walletClient is lazily initialised so that:
//   - SIMULATION_MODE=true works without a private key set
//   - Startup doesn't fail if the RPC is briefly unavailable
// ============================================================================

import {
  createPublicClient,
  createWalletClient,
  http,
  formatEther,
  parseEther,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bsc } from 'viem/chains';

// ── Contract address ─────────────────────────────────────────────────────────
export const PANCAKE_PREDICTION_ADDRESS =
  (process.env.PANCAKE_PREDICTION_ADDRESS ??
  '0x18B2A687610328590Bc8F2e5fEdDe3b582A49cdA') as `0x${string}`;

// Minimum bet enforced by the contract (0.001 BNB)
export const MIN_BET_BNB = 0.001;

// ── ABI ──────────────────────────────────────────────────────────────────────
export const PANCAKE_PREDICTION_ABI = [
  {
    name: 'betBull',
    type: 'function',
    inputs: [{ name: 'epoch', type: 'uint256' }],
    outputs: [],
    stateMutability: 'payable',
  },
  {
    name: 'betBear',
    type: 'function',
    inputs: [{ name: 'epoch', type: 'uint256' }],
    outputs: [],
    stateMutability: 'payable',
  },
  {
    name: 'claim',
    type: 'function',
    inputs: [{ name: 'epochs', type: 'uint256[]' }],
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    name: 'currentEpoch',
    type: 'function',
    inputs: [],
    outputs: [{ name: '', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    name: 'rounds',
    type: 'function',
    inputs: [{ name: 'epoch', type: 'uint256' }],
    outputs: [
      { name: 'epoch',               type: 'uint256' },
      { name: 'startTimestamp',      type: 'uint256' },
      { name: 'lockTimestamp',       type: 'uint256' },
      { name: 'closeTimestamp',      type: 'uint256' },
      { name: 'lockPrice',           type: 'int256'  },
      { name: 'closePrice',          type: 'int256'  },
      { name: 'lockOracleId',        type: 'uint256' },
      { name: 'closeOracleId',       type: 'uint256' },
      { name: 'totalAmount',         type: 'uint256' },
      { name: 'bullAmount',          type: 'uint256' },
      { name: 'bearAmount',          type: 'uint256' },
      { name: 'rewardBaseCalAmount', type: 'uint256' },
      { name: 'rewardAmount',        type: 'uint256' },
      { name: 'oracleCalled',        type: 'bool'    },
    ],
    stateMutability: 'view',
  },
  {
    name: 'claimable',
    type: 'function',
    inputs: [
      { name: 'epoch', type: 'uint256' },
      { name: 'user',  type: 'address' },
    ],
    outputs: [{ name: '', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    name: 'ledger',
    type: 'function',
    inputs: [
      { name: 'user',  type: 'address' },
      { name: 'epoch', type: 'uint256' },
    ],
    outputs: [
      { name: 'position', type: 'uint8'   },
      { name: 'amount',   type: 'uint256' },
      { name: 'claimed',  type: 'bool'    },
    ],
    stateMutability: 'view',
  },
] as const;

// ── Clients ───────────────────────────────────────────────────────────────────
const rpcUrl = process.env.BSC_RPC_URL ?? 'https://bsc-dataseed1.binance.org';

export const publicClient = createPublicClient({
  chain: bsc,
  transport: http(rpcUrl),
});

function getWalletClient() {
  const pk = process.env.AGENT_WALLET_PRIVATE_KEY;
  if (!pk) {
    throw new Error(
      'AGENT_WALLET_PRIVATE_KEY not set. ' +
      'Set SIMULATION_MODE=true or provide a private key.'
    );
  }
  const account = privateKeyToAccount(pk as `0x${string}`);
  return createWalletClient({ account, chain: bsc, transport: http(rpcUrl) });
}

export function getAgentAddress(): `0x${string}` {
  const pk = process.env.AGENT_WALLET_PRIVATE_KEY;
  if (!pk) return '0x0000000000000000000000000000000000000000';
  return privateKeyToAccount(pk as `0x${string}`).address;
}

// ── Read helpers ──────────────────────────────────────────────────────────────

export async function getCurrentEpoch(): Promise<bigint> {
  return publicClient.readContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'currentEpoch',
  });
}

export interface RoundInfo {
  epoch: bigint;
  startTimestamp: bigint;
  lockTimestamp: bigint;
  closeTimestamp: bigint;
  lockPrice: bigint;
  closePrice: bigint;
  totalAmount: bigint;
  bullAmount: bigint;
  bearAmount: bigint;
  oracleCalled: boolean;
  // Derived
  bettingOpen: boolean;
  secondsToLock: number;
  bullPct: number;
  bearPct: number;
  totalBnb: number;
}

export async function getRoundInfo(epoch: bigint): Promise<RoundInfo> {
  const raw = await publicClient.readContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'rounds',
    args: [epoch],
  });

  const now = BigInt(Math.floor(Date.now() / 1000));
  const bettingOpen = now >= raw[1] && now < raw[2]; // startTimestamp..lockTimestamp
  const secondsToLock = Number(raw[2]) - Math.floor(Date.now() / 1000);
  const total = Number(formatEther(raw[8]));
  const bull  = Number(formatEther(raw[9]));
  const bear  = Number(formatEther(raw[10]));

  return {
    epoch:          raw[0],
    startTimestamp: raw[1],
    lockTimestamp:  raw[2],
    closeTimestamp: raw[3],
    lockPrice:      raw[4],
    closePrice:     raw[5],
    totalAmount:    raw[8],
    bullAmount:     raw[9],
    bearAmount:     raw[10],
    oracleCalled:   raw[13],
    bettingOpen,
    secondsToLock,
    bullPct: total > 0 ? Math.round((bull / total) * 100) : 50,
    bearPct: total > 0 ? Math.round((bear / total) * 100) : 50,
    totalBnb: total,
  };
}

export async function getWalletBalance(address: `0x${string}`): Promise<number> {
  const wei = await publicClient.getBalance({ address });
  return parseFloat(formatEther(wei));
}

export async function isClaimable(epoch: bigint, user: `0x${string}`): Promise<boolean> {
  return publicClient.readContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'claimable',
    args: [epoch, user],
  });
}

// ── Write helpers ─────────────────────────────────────────────────────────────

export async function placeBullBet(epoch: bigint, amountBnb: number): Promise<`0x${string}`> {
  const wc = getWalletClient();
  const value = parseEther(amountBnb.toString());
  return wc.writeContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'betBull',
    args: [epoch],
    value,
  });
}

export async function placeBearBet(epoch: bigint, amountBnb: number): Promise<`0x${string}`> {
  const wc = getWalletClient();
  const value = parseEther(amountBnb.toString());
  return wc.writeContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'betBear',
    args: [epoch],
    value,
  });
}

export async function claimEpochs(epochs: bigint[]): Promise<`0x${string}`> {
  const wc = getWalletClient();
  return wc.writeContract({
    address: PANCAKE_PREDICTION_ADDRESS,
    abi: PANCAKE_PREDICTION_ABI,
    functionName: 'claim',
    args: [epochs],
  });
}
