'use client'

import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Separator } from '@/components/ui/separator';
import { Progress } from '@/components/ui/progress';
import { useToast } from '@/hooks/use-toast';
import { shortenAddress } from '@/components/ui/design-tokens';
import {
  Brain,
  CheckCircle2,
  XCircle,
  TrendingUp,
  RefreshCw,
  ExternalLink,
  AlertTriangle,
  Loader2,
  Sparkles,
  Activity,
} from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface Allocation {
  trader: string;
  allocation_pct: number;
  allocation_bps: number;
  max_bet_amount: string;
  performance_score: number | null;
  last_rebalanced: string | null;
  platform: string | null;
}

interface PortfolioResponse {
  success: boolean;
  delegated: boolean;
  delegation: {
    amount_wei: string;
    max_bet_amount: string;
    max_drawdown_pct: number;
    last_rebalanced: string;
  } | null;
  portfolio: {
    positions: number;
    total_allocated_pct: number;
    allocations: Allocation[];
  };
  timestamp: number;
}

// ── Helpers ────────────────────────────────────────────────────────────────────

function formatLastRebalanced(iso: string | null): string {
  if (!iso) return 'Never';
  const diff = Date.now() - new Date(iso).getTime();
  const hrs = Math.floor(diff / 3_600_000);
  if (hrs < 1) return 'Just now';
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

// ── Component ──────────────────────────────────────────────────────────────────

/**
 * AgentPortfolioCard
 *
 * Shows the user's AI-managed copy trading portfolio:
 * - Delegation status (on/off toggle)
 * - Current allocations recommended by the Portfolio Manager
 * - Guidance on applying the allocations on-chain
 *
 * Used as the "AI Portfolio" tab in the Copy Trading page.
 */
export function AgentPortfolioCard() {
  const { address, isConnected } = useAccount();
  const { toast }   = useToast();
  const queryClient = useQueryClient();
  const [isDelegating, setIsDelegating]   = useState(false);
  const [isCancelling, setIsCancelling]   = useState(false);

  // ── Fetch portfolio ──────────────────────────────────────────────────────────
  const { data, isLoading, refetch } = useQuery<PortfolioResponse>({
    queryKey: ['agent-portfolio', address],
    queryFn: async () => {
      const res = await fetch(`/api/agent/portfolio?address=${address}`);
      if (!res.ok) throw new Error('Failed to fetch portfolio');
      return res.json();
    },
    enabled: isConnected && !!address,
    staleTime: 60 * 1000,
  });

  // ── Delegate mutation ────────────────────────────────────────────────────────
  const delegateMutation = useMutation({
    mutationFn: async () => {
      setIsDelegating(true);
      const res = await fetch('/api/agent/delegate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_address: address,
          max_drawdown_pct: 20,
          max_bet_amount: '50000000000000000', // 0.05 BNB
        }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Delegation failed');
      return json;
    },
    onSuccess: () => {
      toast({ title: 'Delegation registered', description: 'The AI will build your portfolio on the next daily rebalance.' });
      queryClient.invalidateQueries({ queryKey: ['agent-portfolio', address] });
    },
    onError: (err: Error) => {
      toast({ title: 'Delegation failed', description: err.message, variant: 'destructive' });
    },
    onSettled: () => setIsDelegating(false),
  });

  // ── Cancel mutation ──────────────────────────────────────────────────────────
  const cancelMutation = useMutation({
    mutationFn: async () => {
      setIsCancelling(true);
      const res = await fetch(`/api/agent/delegate?user_address=${address}`, { method: 'DELETE' });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Cancel failed');
      return json;
    },
    onSuccess: () => {
      toast({ title: 'Delegation cancelled', description: 'AI management stopped. Existing vault follows remain unchanged.' });
      queryClient.invalidateQueries({ queryKey: ['agent-portfolio', address] });
    },
    onError: (err: Error) => {
      toast({ title: 'Cancel failed', description: err.message, variant: 'destructive' });
    },
    onSettled: () => setIsCancelling(false),
  });

  // ── Not connected ────────────────────────────────────────────────────────────
  if (!isConnected || !address) {
    return (
      <Card className="border-border/50">
        <CardContent className="py-12 text-center">
          <Brain className="w-10 h-10 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="font-medium mb-1">Connect your wallet</p>
          <p className="text-sm text-muted-foreground">Connect to see your AI-managed portfolio</p>
        </CardContent>
      </Card>
    );
  }

  // ── Loading ──────────────────────────────────────────────────────────────────
  if (isLoading) {
    return (
      <div className="space-y-3">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    );
  }

  const portfolio  = data?.portfolio;
  const delegation = data?.delegation;
  const isDelegated = data?.delegated ?? false;
  const allocations = portfolio?.allocations ?? [];
  const totalPct    = portfolio?.total_allocated_pct ?? 0;

  return (
    <div className="space-y-4">

      {/* ── Delegation status card ────────────────────────────────────────────── */}
      <Card className={`border overflow-hidden ${isDelegated ? 'border-primary/30' : 'border-border/50'}`}>
        <div className={`p-4 ${isDelegated ? 'bg-primary/5' : 'bg-surface/30'}`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${isDelegated ? 'bg-primary/20' : 'bg-muted/20'}`}>
                <Brain className={`h-5 w-5 ${isDelegated ? 'text-primary' : 'text-muted-foreground'}`} />
              </div>
              <div>
                <p className="font-semibold text-sm">AI Portfolio Manager</p>
                <div className="flex items-center gap-1.5 mt-0.5">
                  {isDelegated ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-success" />
                      <span className="text-xs text-success">Active — rebalances daily at midnight UTC</span>
                    </>
                  ) : (
                    <>
                      <XCircle className="w-3.5 h-3.5 text-muted-foreground" />
                      <span className="text-xs text-muted-foreground">Not delegated</span>
                    </>
                  )}
                </div>
              </div>
            </div>

            {isDelegated ? (
              <Button
                variant="outline"
                size="sm"
                onClick={() => cancelMutation.mutate()}
                disabled={isCancelling}
                className="text-xs border-destructive/30 text-destructive hover:bg-destructive/5"
              >
                {isCancelling ? <Loader2 className="w-3 h-3 animate-spin mr-1" /> : null}
                Cancel
              </Button>
            ) : (
              <Button
                size="sm"
                onClick={() => delegateMutation.mutate()}
                disabled={isDelegating}
                className="bg-gradient-to-r from-primary to-blue-600 text-white text-xs shadow shadow-primary/20"
              >
                {isDelegating
                  ? <Loader2 className="w-3 h-3 animate-spin mr-1" />
                  : <Sparkles className="w-3 h-3 mr-1" />
                }
                Delegate to AI
              </Button>
            )}
          </div>
        </div>

        {isDelegated && delegation && (
          <CardContent className="px-4 pb-4 pt-3">
            <div className="grid grid-cols-3 gap-3 text-center">
              <div>
                <p className="text-[10px] text-muted-foreground mb-0.5">Max Drawdown</p>
                <p className="text-sm font-semibold">{delegation.max_drawdown_pct}%</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground mb-0.5">Last Rebalanced</p>
                <p className="text-sm font-semibold">{formatLastRebalanced(delegation.last_rebalanced)}</p>
              </div>
              <div>
                <p className="text-[10px] text-muted-foreground mb-0.5">Positions</p>
                <p className="text-sm font-semibold">{allocations.length}</p>
              </div>
            </div>
          </CardContent>
        )}
      </Card>

      {/* ── Allocations card ──────────────────────────────────────────────────── */}
      {isDelegated && (
        <Card className="border-border/50">
          <CardHeader className="pb-3">
            <div className="flex items-center justify-between">
              <div>
                <CardTitle className="text-sm">AI Recommendations</CardTitle>
                <CardDescription className="text-xs mt-0.5">
                  {allocations.length === 0
                    ? 'Building your portfolio — check back after the next rebalance'
                    : `${allocations.length} traders selected · ${totalPct.toFixed(0)}% allocated`
                  }
                </CardDescription>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => refetch()}>
                <RefreshCw className="w-3.5 h-3.5" />
              </Button>
            </div>
          </CardHeader>

          {allocations.length === 0 ? (
            <CardContent className="pt-0">
              <div className="text-center py-6">
                <Activity className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40 animate-pulse" />
                <p className="text-sm text-muted-foreground">
                  Portfolio Manager is analyzing the leaderboard.<br />
                  Recommendations appear after the next rebalance.
                </p>
              </div>
            </CardContent>
          ) : (
            <CardContent className="pt-0 space-y-3">
              {/* Allocation bars */}
              <div className="space-y-3">
                {allocations.map((a, i) => (
                  <div key={a.trader}>
                    <div className="flex items-center justify-between mb-1">
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="text-xs text-muted-foreground w-4 shrink-0">{i + 1}</span>
                        <code className="text-xs font-mono truncate">{shortenAddress(a.trader)}</code>
                        {a.platform && (
                          <Badge variant="outline" className="text-[10px] px-1 py-0 shrink-0">{a.platform}</Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {a.performance_score != null && (
                          <span className="text-[10px] text-muted-foreground flex items-center gap-0.5">
                            <TrendingUp className="w-2.5 h-2.5 text-success" />
                            {(a.performance_score * 100).toFixed(0)}
                          </span>
                        )}
                        <span className="text-sm font-bold text-primary">{a.allocation_pct}%</span>
                      </div>
                    </div>
                    <Progress value={a.allocation_pct} max={40} className="h-1.5" />
                  </div>
                ))}
              </div>

              <Separator className="border-border/50" />

              {/* Apply guidance */}
              <Alert className="border-primary/20 bg-primary/5 py-3">
                <AlertDescription className="text-xs">
                  <span className="font-medium block mb-1">How to apply these recommendations</span>
                  Go to the <strong>Leaders</strong> tab and follow each trader above at the suggested allocation.
                  Phase 8 will add one-click application via an on-chain executor role.
                </AlertDescription>
              </Alert>

              {/* View traders on leaderboard */}
              <div className="flex flex-wrap gap-1.5">
                {allocations.map(a => (
                  <a
                    key={a.trader}
                    href={`https://bscscan.com/address/${a.trader}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-1 text-[10px] text-primary hover:underline"
                  >
                    {shortenAddress(a.trader)} <ExternalLink className="w-2.5 h-2.5" />
                  </a>
                ))}
              </div>
            </CardContent>
          )}
        </Card>
      )}

      {/* ── Not delegated CTA ─────────────────────────────────────────────────── */}
      {!isDelegated && (
        <Card className="border-border/50">
          <CardContent className="py-8 text-center space-y-3">
            <Sparkles className="w-8 h-8 mx-auto text-primary opacity-60" />
            <div>
              <p className="font-medium text-sm">Let AI build your portfolio</p>
              <p className="text-xs text-muted-foreground mt-1 max-w-sm mx-auto">
                The Portfolio Manager analyzes the leaderboard daily and recommends the top 3–5 traders
                to copy — weighted by skill score, activity, and platform diversity.
              </p>
            </div>
            <Button
              onClick={() => delegateMutation.mutate()}
              disabled={isDelegating}
              className="bg-gradient-to-r from-primary to-blue-600 text-white shadow shadow-primary/20"
            >
              {isDelegating
                ? <Loader2 className="w-4 h-4 animate-spin mr-2" />
                : <Brain className="w-4 h-4 mr-2" />
              }
              Delegate to AI Portfolio Manager
            </Button>
            <p className="text-[10px] text-muted-foreground">
              Analysis is automatic. Execution requires your approval per trade.
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
