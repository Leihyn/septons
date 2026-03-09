/**
 * deploy-mock-market.ts — Deploy MockPredictionMarket to Sepolia and run
 * an end-to-end test trade.
 *
 * Creates a market based on a real Polymarket question, places a bet with
 * test ETH, resolves it, and claims winnings. All on-chain, all verifiable.
 *
 * Usage:
 *   BACKEND_PRIVATE_KEY=0x... npx tsx scripts/deploy-mock-market.ts
 */
import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import {
  createWalletClient, createPublicClient, http,
  parseAbi, parseEther, formatEther,
  encodeDeployData,
} from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import fs from 'node:fs';
import path from 'node:path';

const SEPOLIA_RPC = process.env.SEPOLIA_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com';
const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;

if (!PRIVATE_KEY) {
  console.error('Need BACKEND_PRIVATE_KEY');
  process.exit(1);
}

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet = createWalletClient({
  account,
  chain: sepolia,
  transport: http(SEPOLIA_RPC, { timeout: 120_000 }),
});
const reader = createPublicClient({
  chain: sepolia,
  transport: http(SEPOLIA_RPC, { timeout: 120_000 }),
});

const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
const DELAY = 10_000;

const MARKET_ABI = parseAbi([
  'function createMarket(string externalId, uint256 closeTime) external returns (uint256)',
  'function placeBetByExternalId(string externalId, uint8 direction) external payable',
  'function resolveMarketByExternalId(string externalId, uint8 outcome) external',
  'function claimWinnings(uint256 marketId) external',
  'function marketByExternalId(string externalId) external view returns (uint256)',
  'function getMarket(uint256 marketId) external view returns (string externalId, uint256 closeTime, uint8 status, uint8 outcome, uint256 yesPool, uint256 noPool)',
  'function getBet(uint256 marketId, address bettor) external view returns (uint256 amount, uint8 direction, bool claimed)',
  'function marketCount() external view returns (uint256)',
  'event MarketCreated(uint256 indexed marketId, string externalId, uint256 closeTime)',
  'event BetPlaced(uint256 indexed marketId, address indexed bettor, uint8 direction, uint256 amount)',
  'event MarketResolved(uint256 indexed marketId, uint8 outcome)',
  'event WinningsClaimed(uint256 indexed marketId, address indexed bettor, uint256 payout)',
]);

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  if (!fs.existsSync(p)) throw new Error(`Artifact not found: ${p}\nRun: forge build`);
  return (JSON.parse(fs.readFileSync(p, 'utf8')).bytecode.object) as `0x${string}`;
}

async function main() {
  console.log('═══ Deploy MockPredictionMarket to Sepolia ═══════════════════\n');
  console.log(`Deployer: ${account.address}`);
  const balance = await reader.getBalance({ address: account.address });
  console.log(`Balance:  ${formatEther(balance)} ETH`);

  // ── Step 1: Deploy ──────────────────────────────────────────────────────

  console.log('\n── Step 1: Deploy MockPredictionMarket ─────────────────────────\n');

  const bytecode = loadBytecode('MockPredictionMarket');
  const deployData = encodeDeployData({
    abi: [{ type: 'constructor', inputs: [], stateMutability: 'nonpayable' }],
    bytecode,
    args: [],
  });

  const deployHash = await wallet.sendTransaction({ data: deployData, chain: sepolia });
  console.log(`  deploy tx: ${deployHash}`);
  const deployRcpt = await reader.waitForTransactionReceipt({ hash: deployHash, timeout: 120_000 });
  const marketAddr = deployRcpt.contractAddress!;
  console.log(`  deployed:  ${marketAddr}`);

  // ── Step 2: Create a test market ────────────────────────────────────────

  console.log('\n── Step 2: Create test market ──────────────────────────────────\n');

  const testMarketId = 'poly-0x257b18205f908a'; // Fed rates March — real Polymarket market
  const closeTime = BigInt(Math.floor(Date.now() / 1000) + 86400 * 7);

  await sleep(DELAY);
  const createHash = await wallet.writeContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'createMarket',
    args: [testMarketId, closeTime],
  });
  console.log(`  createMarket tx: ${createHash.slice(0, 22)}...`);
  await reader.waitForTransactionReceipt({ hash: createHash, timeout: 120_000 });

  const onchainId = await reader.readContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'marketByExternalId',
    args: [testMarketId],
  });
  console.log(`  On-chain market ID: ${onchainId}`);

  // ── Step 3: Place a bet ─────────────────────────────────────────────────

  console.log('\n── Step 3: Place bet (YES, 0.001 ETH) ─────────────────────────\n');

  await sleep(DELAY);
  const betAmount = parseEther('0.001');
  const betHash = await wallet.writeContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'placeBetByExternalId',
    args: [testMarketId, 0], // 0 = YES
    value: betAmount,
  });
  console.log(`  placeBet tx: ${betHash.slice(0, 22)}...`);
  await reader.waitForTransactionReceipt({ hash: betHash, timeout: 120_000 });

  // Verify bet
  const [betAmt, betDir, betClaimed] = await reader.readContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'getBet',
    args: [onchainId, account.address],
  });
  console.log(`  Bet recorded: ${formatEther(betAmt)} ETH, direction=${betDir === 0 ? 'YES' : 'NO'}, claimed=${betClaimed}`);

  // ── Step 4: Resolve market ──────────────────────────────────────────────

  console.log('\n── Step 4: Resolve market (outcome: YES) ──────────────────────\n');

  await sleep(DELAY);
  const resolveHash = await wallet.writeContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'resolveMarketByExternalId',
    args: [testMarketId, 0], // 0 = YES (our bet wins)
  });
  console.log(`  resolveMarket tx: ${resolveHash.slice(0, 22)}...`);
  await reader.waitForTransactionReceipt({ hash: resolveHash, timeout: 120_000 });

  // ── Step 5: Claim winnings ──────────────────────────────────────────────

  console.log('\n── Step 5: Claim winnings ──────────────────────────────────────\n');

  const balBefore = await reader.getBalance({ address: account.address });

  await sleep(DELAY);
  const claimHash = await wallet.writeContract({
    address: marketAddr,
    abi: MARKET_ABI,
    functionName: 'claimWinnings',
    args: [onchainId],
  });
  console.log(`  claimWinnings tx: ${claimHash.slice(0, 22)}...`);
  await reader.waitForTransactionReceipt({ hash: claimHash, timeout: 120_000 });

  const balAfter = await reader.getBalance({ address: account.address });
  const diff = balAfter - balBefore;
  console.log(`  Balance change: ${diff > 0n ? '+' : ''}${formatEther(diff)} ETH (includes gas)`);

  // ── Summary ─────────────────────────────────────────────────────────────

  console.log('\n══════════════════════════════════════════════════════════════');
  console.log(`  MockPredictionMarket: ${marketAddr}`);
  console.log(`  Test trade: BET YES 0.001 ETH → RESOLVED YES → CLAIMED`);
  console.log(`  Full on-chain lifecycle verified on Sepolia`);
  console.log('══════════════════════════════════════════════════════════════\n');

  console.log(`Add to .env:`);
  console.log(`MOCK_MARKET_ADDRESS=${marketAddr}`);
  console.log(`SIMULATION_MODE=false`);
  console.log(`\nEtherscan: https://sepolia.etherscan.io/address/${marketAddr}`);

  // Save
  const envLine = `\n# MockPredictionMarket — testnet trading\nMOCK_MARKET_ADDRESS=${marketAddr}\n`;
  fs.appendFileSync('.env', envLine);
  console.log('\nAppended MOCK_MARKET_ADDRESS to .env');
}

main().catch(e => { console.error(e); process.exit(1); });
