'use client';

import { useState } from 'react';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3005';
const API_KEY = process.env.NEXT_PUBLIC_API_KEY ?? 'dev-key-change-me';

export default function TriggerButton({ agent }: { agent: string }) {
  const [state, setState] = useState<'idle' | 'running' | 'done' | 'error'>('idle');

  async function trigger() {
    if (state === 'running') return;
    setState('running');
    try {
      const res = await fetch(`${API_URL}/agents/${agent}/trigger`, {
        method: 'POST',
        headers: { 'X-API-Key': API_KEY },
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error ?? `${res.status}`);
      }
      setState('done');
      setTimeout(() => setState('idle'), 3000);
    } catch {
      setState('error');
      setTimeout(() => setState('idle'), 3000);
    }
  }

  const label = state === 'running' ? 'Running...'
    : state === 'done' ? 'Triggered'
    : state === 'error' ? 'Failed'
    : 'Run Now';

  return (
    <button
      onClick={trigger}
      disabled={state === 'running'}
      style={{
        background: state === 'done' ? 'var(--accent-dim)' : state === 'error' ? 'var(--err-dim)' : 'var(--bg-2)',
        color: state === 'done' ? 'var(--accent)' : state === 'error' ? 'var(--err)' : 'var(--text-2)',
        border: '1px solid var(--border)',
        padding: '4px 12px',
        fontSize: 11,
        fontFamily: 'var(--font-mono)',
        cursor: state === 'running' ? 'not-allowed' : 'pointer',
        transition: 'background 200ms ease-out, color 200ms ease-out',
      }}
    >
      {label}
    </button>
  );
}
