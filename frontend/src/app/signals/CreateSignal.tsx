'use client';

import { useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';

export default function CreateSignal({ onCreated }: { onCreated?: () => void }) {
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const [title, setTitle] = useState('');
  const [platform, setPlatform] = useState('polymarket');
  const [direction, setDirection] = useState<'YES' | 'NO'>('YES');
  const [confidence, setConfidence] = useState(75);
  const [currentPrice, setCurrentPrice] = useState('');
  const [targetPrice, setTargetPrice] = useState('');

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || loading) return;
    setLoading(true);
    setError('');
    setSuccess('');

    try {
      const res = await fetch(`${API_URL}/signals`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-API-Key': API_KEY },
        body: JSON.stringify({
          platform,
          market_title: title.trim(),
          direction,
          confidence: confidence / 100,
          current_price: currentPrice ? parseFloat(currentPrice) / 100 : undefined,
          target_price: targetPrice ? parseFloat(targetPrice) / 100 : undefined,
        }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `${res.status}`);
      }

      setSuccess(`Signal created: ${direction} on "${title.trim()}"`);
      setTitle('');
      setCurrentPrice('');
      setTargetPrice('');
      setConfidence(75);
      onCreated?.();
      setTimeout(() => { setSuccess(''); setOpen(false); }, 2000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }

  if (!open) {
    return (
      <button
        onClick={() => setOpen(true)}
        style={{
          background: 'var(--accent-dim)',
          color: 'var(--accent)',
          border: '1px solid var(--border)',
          padding: 'var(--sp-2) var(--sp-4)',
          fontSize: 11,
          fontFamily: 'var(--font-mono)',
          cursor: 'pointer',
          letterSpacing: '0.04em',
        }}
      >
        + New Signal
      </button>
    );
  }

  return (
    <form
      onSubmit={submit}
      style={{
        background: 'var(--bg-1)',
        border: '1px solid var(--border)',
        padding: 'var(--sp-4)',
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--sp-3)',
        marginBottom: 'var(--sp-4)',
      }}
    >
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <span style={{ fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Create Signal
        </span>
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{ background: 'none', border: 'none', color: 'var(--text-3)', cursor: 'pointer', fontSize: 14 }}
        >
          x
        </button>
      </div>

      <input
        type="text"
        placeholder="Market question, e.g. Will Trump win 2028 election?"
        value={title}
        onChange={e => setTitle(e.target.value)}
        required
        style={{
          background: 'var(--bg)',
          border: '1px solid var(--border)',
          color: 'var(--text)',
          fontFamily: 'var(--font-mono)',
          fontSize: 13,
          padding: 'var(--sp-2) var(--sp-3)',
        }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--sp-3)' }}>
        <div>
          <label style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            Platform
          </label>
          <select
            value={platform}
            onChange={e => setPlatform(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              padding: 'var(--sp-2)',
            }}
          >
            <option value="polymarket">Polymarket</option>
            <option value="kalshi">Kalshi</option>
            <option value="azuro">Azuro</option>
            <option value="sxbet">SX Bet</option>
            <option value="limitless">Limitless</option>
          </select>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            Direction
          </label>
          <div style={{ display: 'flex', gap: 1 }}>
            {(['YES', 'NO'] as const).map(d => (
              <button
                key={d}
                type="button"
                onClick={() => setDirection(d)}
                style={{
                  flex: 1,
                  padding: 'var(--sp-2)',
                  fontSize: 11,
                  fontFamily: 'var(--font-mono)',
                  fontWeight: 500,
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  background: direction === d
                    ? (d === 'YES' ? 'var(--accent-dim)' : 'var(--err-dim)')
                    : 'var(--bg)',
                  color: direction === d
                    ? (d === 'YES' ? 'var(--accent)' : 'var(--err)')
                    : 'var(--text-3)',
                }}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            Confidence: {confidence}%
          </label>
          <input
            type="range"
            min={50}
            max={99}
            value={confidence}
            onChange={e => setConfidence(parseInt(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--accent)' }}
          />
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--sp-3)' }}>
        <div>
          <label style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            Current price (cents, optional)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="e.g. 42"
            value={currentPrice}
            onChange={e => setCurrentPrice(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              padding: 'var(--sp-2)',
            }}
          />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: 10, color: 'var(--text-3)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>
            Target price (cents, optional)
          </label>
          <input
            type="number"
            min={0}
            max={100}
            placeholder="e.g. 75"
            value={targetPrice}
            onChange={e => setTargetPrice(e.target.value)}
            style={{
              width: '100%',
              background: 'var(--bg)',
              border: '1px solid var(--border)',
              color: 'var(--text)',
              fontFamily: 'var(--font-mono)',
              fontSize: 12,
              padding: 'var(--sp-2)',
            }}
          />
        </div>
      </div>

      {error && <div style={{ fontSize: 11, color: 'var(--err)' }}>{error}</div>}
      {success && <div style={{ fontSize: 11, color: 'var(--accent)' }}>{success}</div>}

      <div style={{ display: 'flex', gap: 'var(--sp-3)', justifyContent: 'flex-end' }}>
        <button
          type="button"
          onClick={() => setOpen(false)}
          style={{
            background: 'var(--bg-2)',
            border: '1px solid var(--border)',
            color: 'var(--text-3)',
            padding: 'var(--sp-2) var(--sp-4)',
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            cursor: 'pointer',
          }}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!title.trim() || loading}
          style={{
            background: 'var(--accent-dim)',
            color: 'var(--accent)',
            border: '1px solid var(--border)',
            padding: 'var(--sp-2) var(--sp-4)',
            fontSize: 11,
            fontFamily: 'var(--font-mono)',
            fontWeight: 500,
            cursor: !title.trim() || loading ? 'not-allowed' : 'pointer',
            opacity: !title.trim() || loading ? 0.5 : 1,
          }}
        >
          {loading ? 'Creating...' : 'Create Signal'}
        </button>
      </div>
    </form>
  );
}
