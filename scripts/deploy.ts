/**
 * Deploy all Septons contracts to Tenderly Virtual TestNet.
 *
 * Usage:
 *   TENDERLY_RPC_URL=https://... BACKEND_PRIVATE_KEY=0x... npx tsx scripts/deploy.ts
 *
 * Writes deployed addresses to .env.testnet (create-or-append).
 *
 * Phase 1 of BUILD_PLAN.md.
 */

import { createWalletClient, createPublicClient, http, parseAbi, encodeDeployData } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { bsc } from 'viem/chains';
import fs from 'node:fs';
import path from 'node:path';
import dns from 'node:dns';

// Fix for local DNS not resolving Tenderly wildcard subdomains.
// Google DNS (8.8.8.8) resolves them correctly.
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

// ─── Chainlink addresses (BSC mainnet fork = same addresses) ───────────────

// BSC Mainnet Chainlink addresses
// Verify at: https://docs.chain.link/resources/link-token-contracts#bnb-chain
const FUNCTIONS_ROUTER_BSC = '0x9bf0f8d74f60f9b8dd75e9d67a97ab4a5c9f5699' as const;

// ─── Resolve-signal.js source ─────────────────────────────────────────────

const RESOLVE_SOURCE_PATH = path.join(process.cwd(), 'chainlink/functions/resolve-signal.js');
const resolveSource = fs.existsSync(RESOLVE_SOURCE_PATH)
  ? fs.readFileSync(RESOLVE_SOURCE_PATH, 'utf8')
  : '// placeholder — update before registering Functions subscription';

// ─── Deploy helper ────────────────────────────────────────────────────────

async function deploy(
  walletClient: ReturnType<typeof createWalletClient>,
  publicClient: ReturnType<typeof createPublicClient>,
  bytecode: `0x${string}`,
  abi: readonly unknown[],
  args: unknown[],
  label: string
): Promise<`0x${string}`> {
  console.log(`\nDeploying ${label}...`);

  const data = encodeDeployData({ abi, bytecode, args } as Parameters<typeof encodeDeployData>[0]);
  const account = walletClient.account!;

  const hash = await walletClient.sendTransaction({
    account,
    data,
    chain: null, // Tenderly fork — chain ID varies
  });

  console.log(`  tx: ${hash}`);

  const receipt = await publicClient.waitForTransactionReceipt({ hash });
  const address = receipt.contractAddress!;
  console.log(`  address: ${address}`);
  return address;
}

// ─── ABIs (minimal for deploy args encoding) ──────────────────────────────

const REGISTRY_ABI = parseAbi(['constructor(address _backend)']);
const LEDGER_ABI   = parseAbi(['constructor(address functionsRouter, address _signalAutomation, address _signalRegistry, string _resolveSource)']);
const AUTOMATION_ABI = parseAbi(['constructor(address _registry, address _ledger, uint64 _subscriptionId, bytes32 _donId, uint32 _gasLimit)']);
const CONSUMER_ABI = parseAbi(['constructor(address ccipRouter, address _trustedSender)']);
const MOCK_ABI     = parseAbi(['constructor()']);

// ─── Bytecodes: loaded from Foundry build output (out/) ──────────────────
// Run `forge build` before deploying.

function loadBytecode(contractName: string): `0x${string}` {
  const artifactPath = path.join(
    process.cwd(), 'out', `${contractName}.sol`, `${contractName}.json`
  );
  if (!fs.existsSync(artifactPath)) {
    throw new Error(`Compiled artifact not found: ${artifactPath}\nRun: forge build`);
  }
  const artifact = JSON.parse(fs.readFileSync(artifactPath, 'utf8'));
  const bytecode = artifact?.bytecode?.object as string;
  if (!bytecode || bytecode === '0x') {
    throw new Error(`Empty bytecode for ${contractName} — compile error?`);
  }
  return bytecode as `0x${string}`;
}

const BYTECODES = {
  SignalRegistry:   loadBytecode('SignalRegistry'),
  AccuracyLedger:   loadBytecode('AccuracyLedger'),
  SignalAutomation:  loadBytecode('SignalAutomation'),
  SignalConsumer:    loadBytecode('SignalConsumer'),
  MockMarket:        loadBytecode('MockMarket'),
};

// ─── Main ─────────────────────────────────────────────────────────────────

async function main() {
  const privateKey = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
  const rpcUrl     = process.env.TENDERLY_RPC_URL;

  if (!privateKey) throw new Error('BACKEND_PRIVATE_KEY required');
  if (!rpcUrl)     throw new Error('TENDERLY_RPC_URL required');

  const account      = privateKeyToAccount(privateKey);
  const tenderlyChain = { ...bsc, rpcUrls: { default: { http: [rpcUrl] } } };

  const walletClient = createWalletClient({
    account,
    transport: http(rpcUrl, { timeout: 120_000 }),
  });

  const publicClient = createPublicClient({
    transport: http(rpcUrl, { timeout: 120_000 }),
  });

  console.log(`Deployer: ${account.address}`);

  // ── 1. SignalRegistry ────────────────────────────────────────────────────
  const registryAddress = await deploy(
    walletClient, publicClient,
    BYTECODES.SignalRegistry, REGISTRY_ABI,
    [account.address],
    'SignalRegistry'
  );

  // ── 2. MockMarket (Tenderly only) ────────────────────────────────────────
  const mockMarketAddress = await deploy(
    walletClient, publicClient,
    BYTECODES.MockMarket, MOCK_ABI,
    [],
    'MockMarket'
  );

  // ── 3. AccuracyLedger ────────────────────────────────────────────────────
  // SignalAutomation address not yet known — use a placeholder, update after step 4.
  // Or: deploy SignalAutomation first (chicken-and-egg), then update AccuracyLedger.
  // For now: deploy Automation with a dummy ledger address, then redeploy Ledger.
  // Simplest fix for hackathon: deploy Ledger with deployer as signalAutomation, then
  // update after Automation is deployed. The constructor param is immutable, so the
  // cleanest flow is:
  //   1. Deploy AccuracyLedger with signalAutomation = deployer (temp)
  //   2. Deploy SignalAutomation with ledger address from step 1
  //   3. (Before hackathon judging) redeploy AccuracyLedger with correct signalAutomation
  //
  // For the seeding phase, the backend calls requestResolution() directly anyway.

  const ledgerAddress = await deploy(
    walletClient, publicClient,
    BYTECODES.AccuracyLedger, LEDGER_ABI,
    [
      FUNCTIONS_ROUTER_BSC,
      account.address, // signalAutomation = deployer for now (update after Automation deploys)
      registryAddress,
      resolveSource,
    ],
    'AccuracyLedger'
  );

  // ── 4. SignalAutomation ───────────────────────────────────────────────────
  const subscriptionId = BigInt(process.env.CHAINLINK_SUBSCRIPTION_ID ?? '0');
  const donId          = (process.env.CHAINLINK_DON_ID ?? '0x' + '0'.repeat(64)) as `0x${string}`;
  const gasLimit       = 300_000;

  const automationAddress = await deploy(
    walletClient, publicClient,
    BYTECODES.SignalAutomation, AUTOMATION_ABI,
    [registryAddress, ledgerAddress, subscriptionId, donId, gasLimit],
    'SignalAutomation'
  );

  // ── 5. SignalConsumer (Ethereum Sepolia) ──────────────────────────────────
  // CCIP Router addresses:
  // Ethereum Sepolia: 0x0BF3dE8c5D3e8A2B34D2BEeB17ABfCeBaf363A59
  // Base Sepolia:     0xD3b06cEbF099CE7DA4AcCf578aaebFDBd6e88a93
  // These deploy to separate chains — run a separate invocation with the Sepolia RPC.
  // Noted here for reference. See scripts/deploy-consumer.ts for the separate script.

  console.log('\n─── Deployed addresses ────────────────────────────────────');
  console.log(`SIGNAL_REGISTRY_ADDRESS=${registryAddress}`);
  console.log(`MOCK_MARKET_ADDRESS=${mockMarketAddress}`);
  console.log(`ACCURACY_LEDGER_ADDRESS=${ledgerAddress}`);
  console.log(`SIGNAL_AUTOMATION_ADDRESS=${automationAddress}`);
  console.log('');
  console.log('Next: deploy SignalConsumer on Ethereum Sepolia + Base Sepolia');
  console.log('      Run: DEPLOY_CHAIN=eth-sepolia npx tsx scripts/deploy-consumer.ts');

  // Write to .env.testnet
  const envLines = [
    `# Deployed ${new Date().toISOString()}`,
    `SIGNAL_REGISTRY_ADDRESS=${registryAddress}`,
    `MOCK_MARKET_ADDRESS=${mockMarketAddress}`,
    `ACCURACY_LEDGER_ADDRESS=${ledgerAddress}`,
    `SIGNAL_AUTOMATION_ADDRESS=${automationAddress}`,
    '',
  ].join('\n');

  fs.writeFileSync(path.join(process.cwd(), '.env.testnet'), envLines);
  console.log('\nAddresses written to .env.testnet');
}

main().catch(e => { console.error(e); process.exit(1); });
