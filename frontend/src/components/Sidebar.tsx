'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

const NAV = [
  {
    label: 'Platform',
    items: [
      {
        href: '/',
        label: 'Dashboard',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <rect x="1" y="1" width="5" height="5" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="9" y="1" width="5" height="5" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="1" y="9" width="5" height="5" stroke="currentColor" strokeWidth="1.2"/>
            <rect x="9" y="9" width="5" height="5" stroke="currentColor" strokeWidth="1.2"/>
          </svg>
        ),
      },
      {
        href: '/signals',
        label: 'Signals',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <path d="M1 11 L4 7 L7 9 L10 4 L14 6" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>
        ),
      },
      {
        href: '/trader',
        label: 'Trader',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <path d="M2 11l3-4 3 2 3-5 2 2" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
            <circle cx="13" cy="6" r="1.2" fill="currentColor"/>
          </svg>
        ),
      },
      {
        href: '/portfolio',
        label: 'Portfolio',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <circle cx="7.5" cy="7.5" r="5.5" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M7.5 7.5 L7.5 2 A5.5 5.5 0 0 1 13 7.5 Z" fill="currentColor" opacity="0.5"/>
          </svg>
        ),
      },
      {
        href: '/agents',
        label: 'Agents',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <circle cx="7.5" cy="4.5" r="2.5" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M2 13.5c0-3.038 2.462-5.5 5.5-5.5s5.5 2.462 5.5 5.5" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
        ),
      },
      {
        href: '/ask',
        label: 'Ask',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <path d="M2 2h11v9H8.5L5 14v-3H2V2z" stroke="currentColor" strokeWidth="1.2" strokeLinejoin="round"/>
          </svg>
        ),
      },
    ],
  },
  {
    label: 'Reference',
    items: [
      {
        href: '/docs',
        label: 'Docs',
        icon: (
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none" aria-hidden="true">
            <rect x="2" y="1" width="11" height="13" rx="1" stroke="currentColor" strokeWidth="1.2"/>
            <path d="M5 5h5M5 8h5M5 11h3" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
          </svg>
        ),
      },
    ],
  },
];

export default function Sidebar({ signalCount, isOpen }: { signalCount?: number; isOpen?: boolean }) {
  const pathname = usePathname();

  return (
    <nav className={`sidebar${isOpen ? ' open' : ''}`} aria-label="Main navigation">
      <Link href="/" className="sidebar-logo">
        <div className="logo-mark" aria-hidden="true">
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
            <path d="M2 2h4v4H2zM8 2h4v4H8zM2 8h4v4H2zM8 8h4v4H8z" fill="currentColor"/>
          </svg>
        </div>
        <div>
          <div className="logo-text">Septons</div>
          <div className="logo-version">v1.0 · agents</div>
        </div>
      </Link>

      <div className="sidebar-nav">
        {NAV.map((section) => (
          <div key={section.label}>
            <span className="nav-section-label">{section.label}</span>
            {section.items.map((item) => {
              const isActive = item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`nav-item${isActive ? ' active' : ''}`}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {item.icon}
                  {item.label}
                  {item.label === 'Signals' && signalCount != null && signalCount > 0 && (
                    <span className="nav-badge">{signalCount}</span>
                  )}
                </Link>
              );
            })}
          </div>
        ))}
      </div>

      <div className="sidebar-footer">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--sp-2)', fontSize: '11px', color: 'var(--text-3)' }}>
          <span className="status-dot live" aria-hidden="true" />
          <span>System operational</span>
        </div>
      </div>
    </nav>
  );
}
