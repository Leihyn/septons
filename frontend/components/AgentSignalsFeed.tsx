'use client'

import { useQuery } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { TrendingUp, TrendingDown, Zap, Clock } from 'lucide-react';

interface AgentSignal {
  id: number;
  platform: string;
  market_title: string | null;
  direction: string;
  confidence: number;
  reasoning: string | null;
  current_odds: number | null;
  expires_at: string | null;
  created_at: string;
}

function formatTimeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60_000);
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function confidenceColor(confidence: number): string {
  if (confidence >= 0.85) return 'text-success border-success/30 bg-success/10';
  if (confidence >= 0.75) return 'text-secondary border-secondary/30 bg-secondary/10';
  return 'text-warning border-warning/30 bg-warning/10';
}

function DirectionIcon({ direction }: { direction: string }) {
  const up = ['YES', 'BULL', 'LONG'].includes(direction.toUpperCase());
  return up
    ? <TrendingUp className="w-3.5 h-3.5 text-success" />
    : <TrendingDown className="w-3.5 h-3.5 text-destructive" />;
}

/**
 * AgentSignalsFeed
 *
 * Displays the 5 most recent active AI signals from the Market Scout.
 * Compact widget designed for the Markets page header area.
 */
export function AgentSignalsFeed() {
  const { data, isLoading } = useQuery<{ signals: AgentSignal[] }>({
    queryKey: ['agent-signals-feed'],
    queryFn: async () => {
      const res = await fetch('/api/agent/signals?limit=5&status=active');
      if (!res.ok) throw new Error('Failed to fetch signals');
      return res.json();
    },
    staleTime: 2 * 60 * 1000,   // 2 min
    refetchInterval: 5 * 60 * 1000, // 5 min
  });

  const signals: AgentSignal[] = data?.signals ?? [];

  return (
    <Card className="border-border/50 overflow-hidden">
      <CardHeader className="pb-3 pt-4 px-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
              <Zap className="w-4 h-4 text-primary" />
            </div>
            <CardTitle className="text-sm font-semibold">AI Signals</CardTitle>
            <span className="text-xs text-muted-foreground">Market Scout</span>
          </div>
          {signals.length > 0 && (
            <div className="flex items-center gap-1.5">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-success opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-success" />
              </span>
              <span className="text-xs text-success font-medium">{signals.length} active</span>
            </div>
          )}
        </div>
      </CardHeader>

      <CardContent className="px-4 pb-4 pt-0">
        {isLoading ? (
          <div className="space-y-2">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-10 rounded-lg" />)}
          </div>
        ) : signals.length === 0 ? (
          <p className="text-xs text-muted-foreground py-3 text-center">
            No active signals — Market Scout runs every 15 minutes
          </p>
        ) : (
          <div className="space-y-2">
            {signals.map(signal => (
              <div
                key={signal.id}
                className="flex items-start gap-3 p-2.5 rounded-lg bg-surface/50 hover:bg-surface transition-colors"
              >
                {/* Direction */}
                <div className="flex items-center gap-1 shrink-0 mt-0.5">
                  <DirectionIcon direction={signal.direction} />
                  <span className="text-[10px] font-bold uppercase tracking-wide text-muted-foreground">
                    {signal.direction}
                  </span>
                </div>

                {/* Market info */}
                <div className="flex-1 min-w-0">
                  <p className="text-xs font-medium truncate leading-tight">
                    {signal.market_title ?? signal.platform}
                  </p>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className="text-[10px] text-muted-foreground capitalize">{signal.platform}</span>
                    {signal.current_odds != null && (
                      <span className="text-[10px] text-muted-foreground">
                        {(signal.current_odds * 100).toFixed(0)}% prob
                      </span>
                    )}
                    <span className="flex items-center gap-0.5 text-[10px] text-muted-foreground">
                      <Clock className="w-2.5 h-2.5" />
                      {formatTimeAgo(signal.created_at)}
                    </span>
                  </div>
                </div>

                {/* Confidence */}
                <Badge
                  variant="outline"
                  className={`text-[10px] px-1.5 py-0 shrink-0 ${confidenceColor(signal.confidence)}`}
                >
                  {Math.round(signal.confidence * 100)}%
                </Badge>
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
