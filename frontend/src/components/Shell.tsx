'use client';

import { useState } from 'react';
import Sidebar from './Sidebar';

export default function Shell({
  children,
  pageTitle,
  signalCount,
}: {
  children: React.ReactNode;
  pageTitle: string;
  signalCount?: number;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);

  return (
    <div className="shell">
      {/* Mobile topbar */}
      <div className="mobile-topbar">
        <button
          className="btn btn-ghost"
          style={{ minHeight: '44px', minWidth: '44px', padding: '0 var(--sp-2)' }}
          onClick={() => setSidebarOpen(true)}
          aria-label="Open navigation"
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path d="M2 4h12M2 8h12M2 12h12" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"/>
          </svg>
        </button>
        <span style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--text-2)' }}>
          {pageTitle}
        </span>
        <span style={{ width: '44px' }} />
      </div>

      {/* Sidebar overlay */}
      <div
        className={`sidebar-overlay${sidebarOpen ? ' open' : ''}`}
        onClick={() => setSidebarOpen(false)}
        aria-hidden="true"
      />

      {/* Sidebar */}
      <Sidebar signalCount={signalCount} isOpen={sidebarOpen} />

      {/* Main */}
      <main className="main">
        <div className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-3)' }}>
            <span style={{ color: 'var(--text-3)', fontSize: '12px' }}>septons</span>
            <span style={{ color: 'var(--text-3)' }}>/</span>
            <span className="page-title" style={{ fontFamily: 'var(--font-mono)', fontSize: '12px', color: 'var(--text-2)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              {pageTitle}
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-4)' }}>
            <span style={{ fontSize: '11px', color: 'var(--text-3)', fontVariantNumeric: 'tabular-nums' }} suppressHydrationWarning>
              {new Date().toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}
            </span>
            <span style={{ fontSize: '10px', color: 'var(--text-3)', border: '1px solid var(--border)', padding: '2px 8px', borderRadius: 'var(--r-1)', fontFamily: 'var(--font-mono)' }}>
              sim
            </span>
          </div>
        </div>

        <div className="page-content page-in">
          {children}
        </div>
      </main>
    </div>
  );
}
