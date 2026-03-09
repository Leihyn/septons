// env loaded via shell source
import { createWalletClient, createPublicClient, http, formatEther, encodeAbiParameters, parseAbiParameters } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';
import { readFileSync } from 'fs';

const PRIVATE_KEY = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
const RPC = process.env.CHAIN_RPC_URL ?? 'https://ethereum-sepolia-rpc.publicnode.com';

const account = privateKeyToAccount(PRIVATE_KEY);
const wallet = createWalletClient({ account, chain: sepolia, transport: http(RPC) });
const reader = createPublicClient({ chain: sepolia, transport: http(RPC) });

async function main() {
  const balance = await reader.getBalance({ address: account.address });
  console.log('Deployer:', account.address);
  console.log('Balance:', formatEther(balance), 'ETH');

  const bytecode = readFileSync('/tmp/vault-bytecode.txt', 'utf-8').trim();
  const constructorArgs = encodeAbiParameters(parseAbiParameters('address'), [account.address]);
  const deployData = (bytecode + constructorArgs.slice(2)) as `0x${string}`;

  console.log('Deploying SeptonsVault...');
  console.log(`Bytecode: ${bytecode.length} chars, constructor arg (trader): ${account.address}`);

  const hash = await wallet.sendTransaction({ data: deployData, chain: sepolia });
  console.log('TX:', hash);

  const receipt = await reader.waitForTransactionReceipt({ hash });
  console.log('\nVault deployed:', receipt.contractAddress);
  console.log('Gas used:', receipt.gasUsed.toString());
  console.log(`\nAdd to .env:\nVAULT_ADDRESS=${receipt.contractAddress}`);
  console.log(`\nhttps://sepolia.etherscan.io/address/${receipt.contractAddress}`);
}

main().catch(e => { console.error(e); process.exit(1); });
