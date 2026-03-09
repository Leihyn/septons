'use client';

import { useState, useEffect } from 'react';
import { ConnectButton } from '@rainbow-me/rainbowkit';
import TabBar from './Sidebar';

function UtcClock() {
  const [time, setTime] = useState('');

  useEffect(() => {
    function update() {
      const now = new Date();
      const h = String(now.getUTCHours()).padStart(2, '0');
      const m = String(now.getUTCMinutes()).padStart(2, '0');
      const s = String(now.getUTCSeconds()).padStart(2, '0');
      setTime(`UTC ${h}:${m}:${s}`);
    }
    update();
    const id = setInterval(update, 1000);
    return () => clearInterval(id);
  }, []);

  return <span suppressHydrationWarning>{time || 'UTC --:--:--'}</span>;
}

export default function Shell({
  children,
  pageTitle,
  signalCount,
  connected,
}: {
  children: React.ReactNode;
  pageTitle: string;
  signalCount?: number;
  connected?: boolean;
}) {
  return (
    <div className="shell-v2">
      <header className="hybrid-topbar">
        <div className="hybrid-topbar-left">
          <a href="/" className="hybrid-topbar-home">
            <img src="/septons-logo.jpg" alt="Septons" className="hybrid-topbar-logo" />
            <span className="hybrid-topbar-name">SEPTONS</span>
          </a>
          <span className="hybrid-topbar-sep">/</span>
          <span className="hybrid-topbar-page">{pageTitle.toUpperCase()}</span>
        </div>
        <div className="hybrid-topbar-center">
          <span className={`status-dot ${connected === false ? 'err' : 'live'}`} aria-hidden="true" />
        </div>
        <div className="hybrid-topbar-actions">
          <ConnectButton
            chainStatus="icon"
            accountStatus="address"
            showBalance={false}
          />
          <div className="hybrid-topbar-right">
            <UtcClock />
          </div>
        </div>
      </header>

      <TabBar signalCount={signalCount} connected={connected} />

      <main className="hybrid-main">
        {children}
      </main>
    </div>
  );
}
