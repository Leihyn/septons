'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const TABS = [
  { href: '/', label: 'dashboard' },
  { href: '/signals', label: 'signals' },
  { href: '/trader', label: 'trader' },
  { href: '/portfolio', label: 'portfolio' },
  { href: '/agents', label: 'pipeline' },
  { href: '/ask', label: 'ask' },
];

export default function TabBar({ signalCount }: { signalCount?: number; isOpen?: boolean; connected?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className="hybrid-nav" aria-label="Main navigation">
      {TABS.map((tab) => {
        const isActive = tab.href === '/'
          ? pathname === '/'
          : pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`hybrid-nav-link${isActive ? ' active' : ''}`}
            aria-current={isActive ? 'page' : undefined}
          >
            {tab.label}
            {tab.label === 'signals' && signalCount != null && signalCount > 0 && (
              <span className="hybrid-nav-count">[{signalCount}]</span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
