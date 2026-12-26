import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Calendar,
  FileText,
  LayoutDashboard,
  MoreHorizontal,
  Pill,
  Plus,
  Settings,
  ShieldCheck,
  Timer,
  WifiOff,
  X,
  Zap,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { NavPage } from '../types/models';
import { APP_NAME, APP_TAGLINE, APP_VERSION } from '../constants/defaults';
import { formatElapsedMs } from '../utils/dateTime';

const NAV_ITEMS: Array<{ id: NavPage; label: string; icon: React.ReactNode; mobilePrimary?: boolean }> = [
  { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard size={19} />, mobilePrimary: true },
  { id: 'calendar', label: 'Calendar', icon: <Calendar size={19} />, mobilePrimary: true },
  { id: 'diary', label: 'Migraine Diary', icon: <BookOpen size={19} />, mobilePrimary: true },
  { id: 'medications', label: 'Medications', icon: <Pill size={19} /> },
  { id: 'analytics', label: 'Analytics', icon: <BarChart3 size={19} />, mobilePrimary: true },
  { id: 'reports', label: 'Reports', icon: <FileText size={19} /> },
  { id: 'settings', label: 'Settings', icon: <Settings size={19} /> },
];

const PAGE_META: Record<NavPage, { title: string; subtitle: string }> = {
  dashboard: { title: 'Dashboard', subtitle: 'Monthly overview, patterns & quick actions' },
  calendar: { title: 'Interactive Calendar', subtitle: 'Multi-attack tracking, severity & migraine-free confirmation' },
  diary: { title: 'Migraine Diary', subtitle: 'Complete monthly log with search, filter & remarks' },
  medications: { title: 'Medications', subtitle: 'Personal medication list, presets & reported relief' },
  analytics: { title: 'Analytics & Trends', subtitle: 'Frequency, severity, functional impact & trigger patterns' },
  reports: { title: 'Report Center', subtitle: 'Annual & monthly printable PDF medical summaries' },
  settings: { title: 'Settings & Privacy', subtitle: 'Theme, accessibility, security, backup & preferences' },
};

const LiveTimerChip: React.FC<{ startTimestamp: number }> = ({ startTimestamp }) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);
  return <strong className="text-mono tabular">{formatElapsedMs(nowMs - startTimestamp)}</strong>;
};

export const AppShell: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const {
    activePage,
    setActivePage,
    openLogAttack,
    isDemoMode,
    toggleDemoMode,
    ongoingAttacks,
    endOngoingAttack,
    setViewingAttack,
    isOnline,
    toasts,
    dismissToast,
  } = useApp();

  const [moreOpen, setMoreOpen] = useState(false);

  const handleNav = (page: NavPage) => {
    setActivePage(page);
    setMoreOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  };

  const pageMeta = PAGE_META[activePage];
  const primaryOngoing = ongoingAttacks[0];

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="sidebar-brand">
          <img src="./icons/icon-192.png" alt="Migraine Diary icon" />
          <div className="sidebar-brand-text">
            <div className="sidebar-brand-title">{APP_NAME}</div>
            <div className="sidebar-brand-tagline">{APP_TAGLINE}</div>
          </div>
        </div>

        <button
          type="button"
          id="btn-sidebar-log-attack"
          className="btn btn-primary sidebar-cta"
          onClick={() => openLogAttack({ mode: 'full' })}
        >
          <Plus size={18} /> Log Attack
        </button>

        <nav className="sidebar-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              id={`nav-${item.id}`}
              className={`nav-item ${activePage === item.id ? 'active' : ''}`}
              aria-current={activePage === item.id ? 'page' : undefined}
              onClick={() => handleNav(item.id)}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-status-row">
            {isOnline ? <ShieldCheck size={14} /> : <WifiOff size={14} />}
            <span>{isOnline ? 'Local-first storage active' : 'Offline mode — data saved locally'}</span>
          </div>
          <div className="text-xs">Version {APP_VERSION} • Free &amp; Private</div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="main-wrapper">
        <header className="topbar">
          <div className="topbar-left">
            <img src="./icons/icon-192.png" alt="Migraine Diary" className="topbar-mobile-logo" />
            <div className="topbar-title-group">
              <div className="topbar-title">{pageMeta.title}</div>
              <div className="topbar-subtitle desktop-only">{pageMeta.subtitle}</div>
            </div>
          </div>

          <div className="topbar-actions">
            <button
              type="button"
              id="btn-quick-log"
              className="btn btn-secondary btn-sm"
              onClick={() => openLogAttack({ mode: 'quick' })}
              title="Open simplified Quick Log for active migraines"
            >
              <Zap size={16} />
              <span className="desktop-only">Quick Log</span>
            </button>
            <button
              type="button"
              id="btn-topbar-log-attack"
              className="btn btn-primary btn-sm"
              onClick={() => openLogAttack({ mode: 'full' })}
            >
              <Plus size={16} />
              <span>Log Attack</span>
            </button>
          </div>
        </header>

        {/* Demo Mode Banner */}
        {isDemoMode && (
          <div className="demo-banner" role="status">
            <span>
              <strong>Demonstration Mode:</strong> Viewing fictional sample data. Your real migraine diary is completely separate and untouched.
            </span>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => toggleDemoMode(false)}>
              Exit Demo Mode
            </button>
          </div>
        )}

        {/* Persistent Ongoing Attack Timer Banner */}
        {primaryOngoing && (
          <div className="timer-banner" role="status">
            <div className="row" style={{ gap: '0.5rem' }}>
              <Timer size={18} />
              <span>
                <strong>Ongoing Attack ({primaryOngoing.code}):</strong> Elapsed{' '}
                <LiveTimerChip startTimestamp={primaryOngoing.startTimestamp} />
                {ongoingAttacks.length > 1 ? ` (+${ongoingAttacks.length - 1} more ongoing)` : ''}
              </span>
            </div>
            <div className="row" style={{ gap: '0.45rem' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => openLogAttack({ mode: 'full', editingAttack: primaryOngoing })}
              >
                Add Symptoms / Meds
              </button>
              <button
                type="button"
                className="btn btn-navy btn-sm"
                onClick={async () => {
                  const ended = await endOngoingAttack(primaryOngoing.id);
                  if (ended) setViewingAttack(ended);
                }}
              >
                End Attack
              </button>
            </div>
          </div>
        )}

        <main className="main-content">{children}</main>
      </div>

      {/* Mobile More Sheet */}
      {moreOpen && (
        <>
          <div
            style={{ position: 'fixed', inset: 0, background: 'var(--bg-overlay)', zIndex: 44 }}
            onClick={() => setMoreOpen(false)}
          />
          <div className="mobile-more-sheet" role="dialog" aria-label="More pages">
            <div className="row-between" style={{ padding: '0 0.5rem 0.25rem' }}>
              <strong className="text-sm text-secondary">More</strong>
              <button type="button" className="btn btn-ghost btn-icon" onClick={() => setMoreOpen(false)} aria-label="Close menu">
                <X size={18} />
              </button>
            </div>
            {NAV_ITEMS.filter((i) => !i.mobilePrimary).map((item) => (
              <button
                key={item.id}
                type="button"
                className={`mobile-more-item ${activePage === item.id ? 'active' : ''}`}
                onClick={() => handleNav(item.id)}
              >
                {item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </div>
        </>
      )}

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile navigation">
        {NAV_ITEMS.filter((i) => i.mobilePrimary).map((item) => (
          <button
            key={item.id}
            type="button"
            className={`bottom-nav-btn ${activePage === item.id ? 'active' : ''}`}
            onClick={() => handleNav(item.id)}
          >
            {item.icon}
            <span>{item.id === 'diary' ? 'Diary' : item.label}</span>
          </button>
        ))}
        <button
          type="button"
          className={`bottom-nav-btn ${moreOpen || ['medications', 'reports', 'settings'].includes(activePage) ? 'active' : ''}`}
          onClick={() => setMoreOpen((v) => !v)}
        >
          <MoreHorizontal size={19} />
          <span>More</span>
        </button>
      </nav>

      {/* Toasts */}
      <div className="toast-container" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className={`toast ${t.type}`}>
            <span style={{ flex: 1 }}>{t.message}</span>
            <button
              type="button"
              className="btn btn-ghost btn-icon"
              style={{ color: '#cbd5e1', minWidth: 28, minHeight: 28, padding: 2 }}
              onClick={() => dismissToast(t.id)}
              aria-label="Dismiss notification"
            >
              <X size={15} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
};
