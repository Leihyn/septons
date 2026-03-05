'use client';

import { useState, useRef, useEffect } from 'react';

interface Message {
  role: 'user' | 'ai';
  content: string;
  ts: Date;
}

function fmt(d: Date) {
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

const PLACEHOLDER_ADDRESS = '0x0000000000000000000000000000000000000000';

export default function AskClient() {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'ai',
      content: "Hello. I'm your Intelligence Advisor. I have access to your open positions, active Market Scout signals, and your copy trading portfolio. What would you like to know?",
      ts: new Date(),
    },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [address, setAddress] = useState('');
  const bottomRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, loading]);

  async function send() {
    const msg = input.trim();
    if (!msg || loading) return;
    setInput('');
    setError('');

    const userMsg: Message = { role: 'user', content: msg, ts: new Date() };
    setMessages(prev => [...prev, userMsg]);
    setLoading(true);

    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }

    try {
      const apiKey = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';
      const res = await fetch(
        (process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005') + '/ask',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-API-Key': apiKey },
          body: JSON.stringify({ address: address || PLACEHOLDER_ADDRESS, message: msg }),
        }
      );

      if (!res.ok) throw new Error(`${res.status}`);
      const data = await res.json();
      setMessages(prev => [...prev, { role: 'ai', content: data.reply ?? data.response ?? JSON.stringify(data), ts: new Date() }]);
    } catch (e) {
      setError(`Request failed: ${e instanceof Error ? e.message : 'unknown error'}`);
    } finally {
      setLoading(false);
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  function onInput(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    e.target.style.height = 'auto';
    e.target.style.height = Math.min(e.target.scrollHeight, 160) + 'px';
  }

  return (
    <div style={{ maxWidth: 760 }}>
      {/* Address input */}
      <div style={{ marginBottom: 'var(--sp-6)' }}>
        <label htmlFor="wallet-address" style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 'var(--sp-2)' }}>
          Wallet address (optional — for personalised advice)
        </label>
        <input
          id="wallet-address"
          type="text"
          value={address}
          onChange={e => setAddress(e.target.value)}
          placeholder="0x..."
          style={{
            width: '100%',
            background: 'var(--bg-1)',
            border: '1px solid var(--border)',
            color: 'var(--text)',
            fontFamily: 'var(--font-mono)',
            fontSize: 13,
            padding: 'var(--sp-3) var(--sp-4)',
            outline: 'none',
          }}
          onFocus={e => (e.target.style.borderColor = 'var(--accent)')}
          onBlur={e  => (e.target.style.borderColor = 'var(--border)')}
        />
      </div>

      {/* Message thread */}
      <div
        role="log"
        aria-live="polite"
        aria-label="Conversation"
        style={{ display: 'flex', flexDirection: 'column', gap: 'var(--sp-3)', marginBottom: 'var(--sp-4)', minHeight: 200 }}
      >
        {messages.map((m, i) => (
          <div key={i} role="listitem" style={{ display: 'flex', flexDirection: 'column', alignItems: m.role === 'user' ? 'flex-end' : 'flex-start' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', marginBottom: 4, flexDirection: m.role === 'user' ? 'row-reverse' : 'row' }}>
              <span style={{ fontSize: 10, color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }}>{fmt(m.ts)}</span>
              <span style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
                {m.role === 'user' ? 'you' : 'advisor'}
              </span>
            </div>
            <div className={`chat-bubble ${m.role}`}>{m.content}</div>
          </div>
        ))}

        {loading && (
          <div role="listitem">
            <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginBottom: 4 }}>
              <span style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>advisor</span>
            </div>
            <div className="chat-bubble ai" style={{ display: 'flex', gap: 6, alignItems: 'center' }} aria-label="Advisor is thinking">
              {[0, 1, 2].map(i => (
                <span key={i} style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--text-3)', display: 'inline-block', animation: `pulse-dot 1.2s ease-in-out ${i * 0.2}s infinite` }} aria-hidden="true" />
              ))}
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {error && (
        <div className="error-banner" role="alert" style={{ marginBottom: 'var(--sp-3)' }}>
          {error}
          <button className="btn btn-ghost" style={{ marginLeft: 'auto', minHeight: 32, fontSize: 11 }} onClick={() => setError('')}>Dismiss</button>
        </div>
      )}

      {/* Input */}
      <div style={{ display: 'flex', gap: 'var(--sp-3)', alignItems: 'flex-end', background: 'var(--bg-1)', border: '1px solid var(--border)', padding: 'var(--sp-3)' }}>
        <textarea
          ref={textareaRef}
          value={input}
          onChange={onInput}
          onKeyDown={onKeyDown}
          placeholder="Ask about your positions, signals, or strategy..."
          rows={1}
          disabled={loading}
          aria-label="Message"
          style={{
            flex: 1,
            background: 'transparent',
            border: 'none',
            outline: 'none',
            color: 'var(--text)',
            fontFamily: 'var(--font-mono)',
            fontSize: 13,
            lineHeight: 1.5,
            resize: 'none',
            minHeight: 20,
            maxHeight: 160,
            overflowY: 'auto',
          }}
        />
        <button
          className="btn btn-primary"
          onClick={send}
          disabled={!input.trim() || loading}
          aria-label="Send message"
          style={{ minHeight: 44, minWidth: 44, flexShrink: 0, opacity: !input.trim() || loading ? 0.5 : 1, cursor: !input.trim() || loading ? 'not-allowed' : 'pointer' }}
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden="true">
            <path d="M13 1L1 6l5 2 2 5 5-12z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" fill="none"/>
          </svg>
        </button>
      </div>
      <p style={{ fontSize: 10, color: 'var(--text-3)', marginTop: 'var(--sp-2)' }}>Enter to send · Shift+Enter for new line</p>
    </div>
  );
}
