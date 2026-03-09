import dns from 'node:dns';
dns.setDefaultResultOrder('ipv4first');
dns.setServers(['8.8.8.8', '8.8.4.4']);

import { createPublicClient, http } from 'viem';
import { privateKeyToAccount } from 'viem/accounts';
import { sepolia } from 'viem/chains';

const pk = process.env.BACKEND_PRIVATE_KEY as `0x${string}`;
if (!pk) { console.error('Need BACKEND_PRIVATE_KEY'); process.exit(1); }

const account = privateKeyToAccount(pk);
console.log('Deployer address:', account.address);

const rpcs = [
  'https://rpc.sepolia.org',
  'https://ethereum-sepolia-rpc.publicnode.com',
  'https://sepolia.drpc.org',
  'https://1rpc.io/sepolia',
];

async function main() {
  for (const rpc of rpcs) {
    try {
      const client = createPublicClient({ chain: sepolia, transport: http(rpc, { timeout: 10_000 }) });
      const balance = await client.getBalance({ address: account.address });
      const ethBalance = Number(balance) / 1e18;
      console.log(`${rpc} -> ${ethBalance.toFixed(4)} ETH`);
      if (ethBalance > 0.01) {
        console.log(`\nUsable RPC found with ${ethBalance.toFixed(4)} ETH`);
      }
    } catch (e: any) {
      console.log(`${rpc} -> FAILED: ${e.message?.slice(0, 80)}`);
    }
  }

  // Also check our existing CRE SignalRegistry on Sepolia
  const creRegistry = '0xc6C76f434A1C5fBFF76D6C7aea18f884b4bb49c6';
  console.log(`\nChecking CRE SignalRegistry at ${creRegistry} on Sepolia...`);
  try {
    const client = createPublicClient({ chain: sepolia, transport: http('https://ethereum-sepolia-rpc.publicnode.com', { timeout: 10_000 }) });
    const code = await client.getCode({ address: creRegistry as `0x${string}` });
    console.log(`Contract code: ${code ? code.slice(0, 20) + '... (' + code.length + ' chars)' : 'NONE'}`);
  } catch (e: any) {
    console.log(`Failed: ${e.message?.slice(0, 80)}`);
  }
}

main().catch(console.error);
