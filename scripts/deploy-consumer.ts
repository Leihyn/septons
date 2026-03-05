/**
 * Deploy SignalConsumer.sol to Ethereum Sepolia and Base Sepolia.
 *
 * These are the CCIP destination chains. Run AFTER deploy.ts has deployed
 * SignalRegistry and AccuracyLedger on BSC (Tenderly fork).
 *
 * Usage:
 *   DEPLOY_CHAIN=eth-sepolia BACKEND_PRIVATE_KEY=0x... npx tsx scripts/deploy-consumer.ts
 *   DEPLOY_CHAIN=base-sepolia BACKEND_PRIVATE_KEY=0x... npx tsx scripts/deploy-consumer.ts
 */

import { createWalletClient, createPublicClient, http, parseAbi, encodeDeployData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia, baseSepolia } from 'viem/chains';
import fs from 'node:fs';
import path from 'node:path';

// CCIP Router addresses (official testnet addresses)
const CCIP_ROUTERS: Record<string, `0x${string}`> = {
  'eth-sepolia':  '0x0BF3dE8c5D3e8A2B34D2BEeB17ABfCeBaf363A59',
  'base-sepolia': '0xD3b06cEbF099CE7DA4AcCf578aaebFDBd6e88a93',
};

const CHAINS: Record<string, { chain: typeof sepolia | typeof baseSepolia; rpcEnv: string }> = {
  'eth-sepolia':  { chain: sepolia,     rpcEnv: 'ETH_SEPOLIA_RPC_URL'  },
  'base-sepolia': { chain: baseSepolia, rpcEnv: 'BASE_SEPOLIA_RPC_URL' },
};

const CONSUMER_ABI = parseAbi(['constructor(address ccipRouter, address _trustedSender)']);

function loadBytecode(name: string): `0x${string}` {
  const p = path.join(process.cwd(), 'out', `${name}.sol`, `${name}.json`);
  if (!fs.existsSync(p)) throw new Error(`Not found: ${p}\nRun: forge build`);
  return JSON.parse(fs.readFileSync(p, 'utf8')).bytecode.object as `0x${string}`;
}

const CONSUMER_BYTECODE = loadBytecode('SignalConsumer');

async function main() {
  const deployChain = process.env.DEPLOY_CHAIN ?? 'eth-sepolia';
  const privateKey  = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;

  if (!privateKey) throw new Error('BACKEND_PRIVATE_KEY required');

  const chainConfig = CHAINS[deployChain];
  if (!chainConfig) throw new Error(`Unknown DEPLOY_CHAIN: ${deployChain}`);

  const rpcUrl      = process.env[chainConfig.rpcEnv] ?? `https://rpc.${deployChain}.infura.io/v3/...`;
  const ccipRouter  = CCIP_ROUTERS[deployChain];
  const trustedSender = (process.env.BACKEND_ADDRESS ?? '0x0000000000000000000000000000000000000000') as `0x${string}`;

  const account = privateKeyToAccount(privateKey);

  const walletClient = createWalletClient({ account, transport: http(rpcUrl) });
  const publicClient = createPublicClient({ transport: http(rpcUrl) });

  console.log(`Deploying SignalConsumer on ${deployChain}...`);
  console.log(`  CCIP Router: ${ccipRouter}`);
  console.log(`  Trusted sender: ${trustedSender}`);

  const data = encodeDeployData({
    abi: CONSUMER_ABI,
    bytecode: CONSUMER_BYTECODE,
    args: [ccipRouter, trustedSender],
  });

  const hash = await walletClient.sendTransaction({ account, data, chain: null });
  console.log(`  tx: ${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  console.log(`  address: ${receipt.contractAddress}`);

  const envKey = deployChain === 'eth-sepolia'
    ? 'SIGNAL_CONSUMER_ETH_SEPOLIA'
    : 'SIGNAL_CONSUMER_BASE_SEPOLIA';

  const line = `${envKey}=${receipt.contractAddress}\n`;
  fs.appendFileSync(path.join(process.cwd(), '.env.testnet'), line);
  console.log(`\nAppended to .env.testnet: ${line.trim()}`);
}

main().catch(e => { console.error(e); process.exit(1); });
