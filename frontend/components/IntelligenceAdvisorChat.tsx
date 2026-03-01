'use client'

import { useState, useRef, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAccount } from 'wagmi';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Brain, Send, Loader2, MessageSquare } from 'lucide-react';

// ── Types ──────────────────────────────────────────────────────────────────────

interface ConversationMessage {
  role: 'user' | 'assistant';
  message: string;
  created_at: string;
}

// Quick-start prompts shown when there's no history
const STARTER_PROMPTS = [
  'Why is my SeptonScore at its current level?',
  'Which markets should I bet on next?',
  'How do I compare to the top traders?',
  'What\'s my strongest platform?',
];

// ── Sub-components ─────────────────────────────────────────────────────────────

function MessageBubble({ msg }: { msg: ConversationMessage }) {
  const isUser = msg.role === 'user';
  return (
    <div className={`flex ${isUser ? 'justify-end' : 'justify-start'} mb-3`}>
      {!isUser && (
        <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center mr-2 mt-0.5 shrink-0">
          <Brain className="w-4 h-4 text-primary" />
        </div>
      )}
      <div
        className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${
          isUser
            ? 'bg-primary text-primary-foreground rounded-br-sm'
            : 'bg-surface border border-border/50 text-foreground rounded-bl-sm'
        }`}
      >
        {/* Render line breaks */}
        {msg.message.split('\n').map((line, i) => (
          <span key={i}>
            {line}
            {i < msg.message.split('\n').length - 1 && <br />}
          </span>
        ))}
      </div>
    </div>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

/**
 * IntelligenceAdvisorChat
 *
 * Conversational widget for the Intelligence Advisor agent.
 * Sends questions to POST /api/agent/ask and displays conversation history
 * from GET /api/agent/ask.
 *
 * Used on the Dashboard page.
 */
export function IntelligenceAdvisorChat() {
  const { address, isConnected } = useAccount();
  const queryClient = useQueryClient();
  const [input, setInput]       = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);

  // ── Load conversation history ────────────────────────────────────────────────
  const { data: historyData, isLoading: historyLoading } = useQuery<{ messages: ConversationMessage[] }>({
    queryKey: ['advisor-history', address],
    queryFn: async () => {
      const res = await fetch(`/api/agent/ask?address=${address}&limit=20`);
      if (!res.ok) throw new Error('Failed to fetch history');
      return res.json();
    },
    enabled: isConnected && !!address,
    staleTime: 30 * 1000,
  });

  const messages = historyData?.messages ?? [];

  // ── Send message mutation ────────────────────────────────────────────────────
  const [isThinking, setIsThinking] = useState(false);

  const sendMutation = useMutation({
    mutationFn: async (message: string) => {
      setIsThinking(true);
      const res = await fetch('/api/agent/ask', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ address, message }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'Advisor error');
      return json;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['advisor-history', address] });
    },
    onSettled: () => setIsThinking(false),
  });

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, isThinking]);

  const handleSend = () => {
    const msg = input.trim();
    if (!msg || isThinking) return;
    setInput('');
    sendMutation.mutate(msg);
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  // ── Not connected ────────────────────────────────────────────────────────────
  if (!isConnected || !address) {
    return (
      <Card className="border-border/50">
        <CardContent className="py-10 text-center">
          <Brain className="w-9 h-9 mx-auto mb-3 text-muted-foreground opacity-40" />
          <p className="text-sm font-medium mb-1">Intelligence Advisor</p>
          <p className="text-xs text-muted-foreground">Connect your wallet to ask questions about your performance</p>
        </CardContent>
      </Card>
    );
  }

  // ── Main UI ──────────────────────────────────────────────────────────────────
  return (
    <Card className="border-border/50 flex flex-col" style={{ minHeight: 420 }}>
      <CardHeader className="pb-3 pt-4 px-4 border-b border-border/50 shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
            <Brain className="w-4 h-4 text-primary" />
          </div>
          <CardTitle className="text-sm font-semibold">Intelligence Advisor</CardTitle>
          <span className="text-[10px] text-muted-foreground px-1.5 py-0.5 rounded-full bg-primary/10 text-primary font-medium">AI</span>
        </div>
      </CardHeader>

      {/* Message area */}
      <CardContent className="flex-1 overflow-y-auto px-4 pt-4 pb-2">
        {historyLoading ? (
          <div className="space-y-3">
            {[...Array(3)].map((_, i) => <Skeleton key={i} className={`h-10 rounded-xl ${i % 2 === 0 ? 'ml-8' : 'mr-8'}`} />)}
          </div>
        ) : messages.length === 0 && !isThinking ? (
          /* Empty state with starter prompts */
          <div className="py-4">
            <div className="text-center mb-4">
              <MessageSquare className="w-8 h-8 mx-auto mb-2 text-muted-foreground opacity-40" />
              <p className="text-sm text-muted-foreground">Ask anything about your prediction performance</p>
            </div>
            <div className="space-y-2">
              {STARTER_PROMPTS.map(prompt => (
                <button
                  key={prompt}
                  onClick={() => { setInput(prompt); }}
                  className="w-full text-left text-xs px-3 py-2 rounded-lg border border-border/50 hover:border-primary/30 hover:bg-primary/5 transition-colors text-muted-foreground hover:text-foreground"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div>
            {messages.map((msg, i) => (
              <MessageBubble key={`${msg.created_at}-${i}`} msg={msg} />
            ))}
            {/* Thinking indicator */}
            {isThinking && (
              <div className="flex items-center gap-2 mb-3">
                <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                  <Brain className="w-4 h-4 text-primary" />
                </div>
                <div className="bg-surface border border-border/50 rounded-2xl rounded-bl-sm px-4 py-2.5">
                  <div className="flex items-center gap-1.5">
                    <Loader2 className="w-3.5 h-3.5 text-muted-foreground animate-spin" />
                    <span className="text-xs text-muted-foreground">Analyzing your data...</span>
                  </div>
                </div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>
        )}
      </CardContent>

      {/* Input bar */}
      <div className="px-4 pb-4 pt-2 border-t border-border/50 shrink-0">
        <div className="flex gap-2">
          <Input
            value={input}
            onChange={e => setInput(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Ask about your score, performance, or markets..."
            disabled={isThinking}
            className="flex-1 text-sm"
          />
          <Button
            onClick={handleSend}
            disabled={!input.trim() || isThinking}
            size="icon"
            className="h-9 w-9 shrink-0"
          >
            {isThinking
              ? <Loader2 className="w-4 h-4 animate-spin" />
              : <Send className="w-4 h-4" />
            }
          </Button>
        </div>
        <p className="text-[10px] text-muted-foreground mt-1.5">
          Fetches your live on-chain data before answering. Typically takes 5–15 seconds.
        </p>
      </div>
    </Card>
  );
}
