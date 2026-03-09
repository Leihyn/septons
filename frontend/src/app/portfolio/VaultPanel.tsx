'use client';

import { useState, useEffect, useCallback } from 'react';
import { useAccount, usePublicClient, useWalletClient } from 'wagmi';
import { parseEther, formatEther, parseAbi } from 'viem';

const VAULT_ADDRESS = (process.env.NEXT_PUBLIC_VAULT_ADDRESS ?? '0xA7740db5350020da691C0Eed9BCA1171969c26CD') as `0x${string}`;
const EXPLORER_BASE = 'https://sepolia.etherscan.io';

const VAULT_ABI = parseAbi([
  'function deposit() external payable',
  'function withdraw(uint256 shareAmount) external',
  'function totalAssets() external view returns (uint256)',
  'function totalAssetsUsd() external view returns (uint256)',
  'function totalShares() external view returns (uint256)',
  'function balanceOf(address user) external view returns (uint256)',
  'function balanceOfUsd(address user) external view returns (uint256)',
  'function shares(address user) external view returns (uint256)',
  'function sharePrice() external view returns (uint256)',
  'function depositorCount() external view returns (uint256)',
  'function getLatestPrice() external view returns (int256)',
  'function priceFeed() external view returns (address)',
  'function trader() external view returns (address)',
]);

interface VaultState {
  totalAssets: bigint;
  totalAssetsUsd: bigint;
  totalShares: bigint;
  sharePrice: bigint;
  depositorCount: bigint;
  ethUsdPrice: bigint;
  userBalance: bigint;
  userBalanceUsd: bigint;
  userShares: bigint;
  trader: string;
}

export default function VaultPanel() {
  const { address, isConnected } = useAccount();
  const publicClient = usePublicClient();
  const { data: walletClient } = useWalletClient();

  const [vault, setVault] = useState<VaultState | null>(null);
  const [depositAmount, setDepositAmount] = useState('0.01');
  const [txState, setTxState] = useState<'idle' | 'pending' | 'success' | 'error'>('idle');
  const [txHash, setTxHash] = useState<string | null>(null);
  const [txError, setTxError] = useState<string | null>(null);

  const loadVault = useCallback(async () => {
    if (!publicClient) return;
    try {
      const [totalAssets, totalAssetsUsd, totalShares, sharePrice, depositorCount, ethUsdPrice, trader] = await Promise.all([
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'totalAssets' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'totalAssetsUsd' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'totalShares' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'sharePrice' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'depositorCount' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'getLatestPrice' }),
        publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'trader' }),
      ]);

      let userBalance = BigInt(0);
      let userBalanceUsd = BigInt(0);
      let userShares = BigInt(0);
      if (address) {
        [userBalance, userBalanceUsd, userShares] = await Promise.all([
          publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'balanceOf', args: [address] }),
          publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'balanceOfUsd', args: [address] }),
          publicClient.readContract({ address: VAULT_ADDRESS, abi: VAULT_ABI, functionName: 'shares', args: [address] }),
        ]);
      }

      setVault({ totalAssets, totalAssetsUsd, totalShares, sharePrice, depositorCount, ethUsdPrice, userBalance, userBalanceUsd, userShares, trader });
    } catch (e) {
      console.warn('Failed to load vault:', e);
    }
  }, [publicClient, address]);

  useEffect(() => { loadVault(); }, [loadVault]);

  async function handleDeposit() {
    if (!walletClient || !publicClient || !address) return;
    setTxState('pending');
    setTxError(null);
    try {
      const value = parseEther(depositAmount);
      const hash = await walletClient.writeContract({
        address: VAULT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'deposit',
        value,
      });
      setTxHash(hash);
      await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
      setTxState('success');
      loadVault();
      setTimeout(() => setTxState('idle'), 5000);
    } catch (e) {
      setTxState('error');
      setTxError(e instanceof Error ? e.message.slice(0, 100) : 'Transaction failed');
      setTimeout(() => setTxState('idle'), 5000);
    }
  }

  async function handleWithdraw() {
    if (!walletClient || !publicClient || !address || !vault) return;
    setTxState('pending');
    setTxError(null);
    try {
      const hash = await walletClient.writeContract({
        address: VAULT_ADDRESS,
        abi: VAULT_ABI,
        functionName: 'withdraw',
        args: [vault.userShares], // withdraw all
      });
      setTxHash(hash);
      await publicClient.waitForTransactionReceipt({ hash, timeout: 60_000 });
      setTxState('success');
      loadVault();
      setTimeout(() => setTxState('idle'), 5000);
    } catch (e) {
      setTxState('error');
      setTxError(e instanceof Error ? e.message.slice(0, 100) : 'Transaction failed');
      setTimeout(() => setTxState('idle'), 5000);
    }
  }

  const fmtEth = (wei: bigint) => {
    const str = formatEther(wei);
    const num = parseFloat(str);
    return num < 0.001 && num > 0 ? '<0.001' : num.toFixed(4);
  };

  const fmtUsd = (wei: bigint) => {
    const str = formatEther(wei);
    const num = parseFloat(str);
    return num < 0.01 && num > 0 ? '<$0.01' : `$${num.toFixed(2)}`;
  };

  const fmtPrice = (price8dec: bigint) => {
    const num = Number(price8dec) / 1e8;
    return `$${num.toFixed(2)}`;
  };

  return (
    <div className="vault-panel">
      <div className="vault-header">
        <div className="vault-header-title">SEPTONS_VAULT</div>
        <a
          href={`${EXPLORER_BASE}/address/${VAULT_ADDRESS}`}
          target="_blank"
          rel="noopener noreferrer"
          className="pipeline-contract-link"
          style={{ fontSize: 10 }}
        >
          Verify on-chain
        </a>
      </div>

      {/* Vault stats — always visible */}
      <div className="stats-strip">
        <div className="stats-strip-cell">
          <div className="stats-strip-label">Vault total</div>
          <div className="stats-strip-value accent">
            {vault ? `${fmtEth(vault.totalAssets)} ETH` : '--'}
          </div>
          {vault && vault.totalAssetsUsd > BigInt(0) && (
            <div className="stats-strip-sub">{fmtUsd(vault.totalAssetsUsd)}</div>
          )}
        </div>
        <div className="stats-strip-cell">
          <div className="stats-strip-label">ETH/USD</div>
          <div className="stats-strip-value">
            {vault ? fmtPrice(vault.ethUsdPrice) : '--'}
          </div>
          <div className="stats-strip-sub">Chainlink Price Feed</div>
        </div>
        <div className="stats-strip-cell">
          <div className="stats-strip-label">Depositors</div>
          <div className="stats-strip-value">
            {vault ? vault.depositorCount.toString() : '--'}
          </div>
        </div>
        <div className="stats-strip-cell">
          <div className="stats-strip-label">Your balance</div>
          <div className="stats-strip-value" style={{ color: vault && vault.userBalance > BigInt(0) ? 'var(--accent)' : undefined }}>
            {!isConnected ? 'Connect wallet' : vault ? `${fmtEth(vault.userBalance)} ETH` : '--'}
          </div>
          {isConnected && vault && vault.userBalanceUsd > BigInt(0) && (
            <div className="stats-strip-sub">{fmtUsd(vault.userBalanceUsd)}</div>
          )}
        </div>
      </div>

      {/* Deposit/Withdraw — only when connected */}
      {isConnected && (
        <div className="vault-actions">
          <div className="vault-action-row">
            <div className="vault-input-group">
              <input
                type="number"
                step="0.001"
                min="0.001"
                value={depositAmount}
                onChange={e => setDepositAmount(e.target.value)}
                className="vault-input"
                placeholder="ETH amount"
              />
              <span className="vault-input-suffix">ETH</span>
            </div>
            <button
              onClick={handleDeposit}
              disabled={txState === 'pending'}
              className="vault-btn vault-btn-deposit"
            >
              {txState === 'pending' ? 'Confirming...' : 'Deposit'}
            </button>
            {vault && vault.userShares > BigInt(0) && (
              <button
                onClick={handleWithdraw}
                disabled={txState === 'pending'}
                className="vault-btn vault-btn-withdraw"
              >
                Withdraw All
              </button>
            )}
          </div>

          {txState === 'success' && txHash && (
            <div className="vault-tx-status vault-tx-success">
              Confirmed —{' '}
              <a href={`${EXPLORER_BASE}/tx/${txHash}`} target="_blank" rel="noopener noreferrer">
                View on Etherscan
              </a>
            </div>
          )}
          {txState === 'error' && (
            <div className="vault-tx-status vault-tx-error">
              {txError ?? 'Transaction failed'}
            </div>
          )}
        </div>
      )}

      {!isConnected && (
        <div className="vault-connect-hint">
          Connect your wallet to deposit into the vault and let the AI trade for you.
        </div>
      )}
    </div>
  );
}
