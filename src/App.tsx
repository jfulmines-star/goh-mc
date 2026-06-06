/**
 * App.tsx — GoH Mission Control v2 (2026-06-06 redesign)
 * Design spec: docs/goh-mc-design-spec.md
 * 
 * Layout: Sidebar (200px) + Main content
 * Above fold: Header + Kit Card + KPI Grid + Tab Bar
 * Each tab manages its own scroll.
 * 
 * Color rules (NEVER BREAK):
 * RESIDENTS = #10b981 (emerald)
 * PROVIDERS = #f97316 (orange)
 * SUCCESS/POSITIVE = #51C083 (brand green)
 * WARNING = #f59e0b (amber)
 * ERROR = #ef4444
 */
import { useState, useEffect, useCallback } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Calendar,
  DollarSign,
  Phone,
  Map,
  Image,
  TrendingUp,
  Users,
} from 'lucide-react';
import { PinGate } from './pages/PinGate';
import { PulseTab } from './pages/PulseTab';
import { BookingsTab } from './pages/BookingsTab';
import { RevenueTab } from './pages/RevenueTab';
import { ScoutTab } from './pages/ScoutTab';
import { AnalyticsTab } from './pages/AnalyticsTab';
import { AlertsTab } from './pages/AlertsTab';
import { GrowthTab } from './pages/GrowthTab';
import { PhotosTab } from './pages/PhotosTab';
import { MapTab } from './pages/MapTab';
import { InvestorView } from './pages/InvestorView';
import { KitNoticeCard } from './components/KitNoticeCard';
import { KpiTile } from './components/KpiTile';
import { ServiceFilter } from './components/ServiceFilter';
import { checkSession, request } from './lib/api';
import { formatCurrency } from './lib/format';
import { useQuery } from '@tanstack/react-query';
import type { CommandStripData } from './types/mc';

type AuthState = 'loading' | 'unauthenticated' | 'authenticated';

type Tab = 'pulse' | 'bookings' | 'revenue' | 'growth' | 'scout' | 'analytics' | 'map' | 'photos' | 'alerts' | 'investor';

const NAV: { id: Tab; icon: React.ComponentType<{ size?: number }>; label: string }[] = [
  { id: 'pulse', icon: Activity, label: 'Pulse' },
  { id: 'bookings', icon: Calendar, label: 'Bookings' },
  { id: 'revenue', icon: DollarSign, label: 'Revenue' },
  { id: 'growth', icon: TrendingUp, label: 'Growth' },
  { id: 'scout', icon: Phone, label: 'Scout' },
  { id: 'analytics', icon: BarChart2, label: 'Analytics' },
  { id: 'map', icon: Map, label: 'Map' },
  { id: 'photos', icon: Image, label: 'Photos' },
  { id: 'alerts', icon: AlertTriangle, label: 'Alerts' },
  { id: 'investor', icon: Users, label: 'Investor' },
];

// Clock component
function LiveClock() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  const timeStr = time.toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', second: '2-digit', hour12: true,
    timeZone: 'America/New_York',
  });

  const dateStr = time.toLocaleDateString('en-US', {
    weekday: 'short', month: 'short', day: 'numeric',
    timeZone: 'America/New_York',
  });

  return (
    <div style={{ textAlign: 'right' }}>
      <div style={{
        fontSize: 20, fontWeight: 800, color: '#94a3b8',
        letterSpacing: '0.02em', fontVariantNumeric: 'tabular-nums',
      }}>{timeStr}</div>
      <div style={{ fontSize: 11, color: '#4a6580', marginTop: 2 }}>{dateStr} ET</div>
    </div>
  );
}

// Above-fold KPI grid
function KpiGrid({ serviceFilter }: { serviceFilter: string }) {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['command-strip', serviceFilter],
    queryFn: () => request<CommandStripData & {
      gmvTodayByService?: number;
      bookingsTodayByService?: number;
      activeProvidersActive30d?: number;
      registeredProviders?: number;
      activeProvidersN?: number;
    }>(`/command-strip${serviceFilter !== 'all' ? `?service=${serviceFilter}` : ''}`),
    refetchInterval: 60 * 1000,
    staleTime: 30 * 1000,
    retry: 2,
  });

  const { data: weeklyData, isLoading: weeklyLoading } = useQuery({
    queryKey: ['revenue-week'],
    queryFn: () => request<{ period: string; buckets: Array<{ label: string; total_revenue: number }>; data?: unknown }>('/revenue?period=week'),
    refetchInterval: 5 * 60 * 1000,
    staleTime: 4 * 60 * 1000,
  });

  // Zero-denominator guard: if no comparison data, show "—"
  const fmtDelta = (current: number, previous: number): string => {
    if (previous === 0 || !previous) return '—';
    const pct = Math.round(((current - previous) / previous) * 100);
    return pct >= 0 ? `+${pct}%` : `${pct}%`;
  };

  const gmvToday = data?.gmvToday ?? 0;
  const takeToday = data?.takeToday ?? 0;
  const bookingsToday = data?.bookingsToday ?? 0;
  const unmatched = data?.unmatched ?? 0;
  const activeJobs = data?.activeJobs ?? 0;
  const residents = data?.residents ?? 0;
  // Provider Active(30d) — NOT raw onboarded count
  const activeProviders30d = (data as Record<string, unknown> | undefined)?.['activeProvidersActive30d'] as number ?? 0;
  const registeredProviders = (data as Record<string, unknown> | undefined)?.['registeredProviders'] as number ?? data?.providers ?? 0;

  // 7-day GMV bars for inline chart
  const weekBuckets = (weeklyData as { data?: { buckets?: Array<{ label: string; total_revenue: number }> }; buckets?: Array<{ label: string; total_revenue: number }> } | undefined);
  const buckets = weekBuckets?.data?.buckets ?? weekBuckets?.buckets ?? [];

  const gridStyle: React.CSSProperties = {
    padding: '16px 24px 0 24px',
    display: 'grid',
    gridTemplateColumns: 'repeat(7, 1fr) 2fr',
    gap: 12,
  };

  if (isLoading) {
    return (
      <div style={gridStyle}>
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} style={{
            height: 88, background: '#111f30', border: '1px solid #1a2f45',
            borderRadius: 10, padding: '14px 16px',
            animation: 'shimmer 1.4s ease-in-out infinite',
          }} />
        ))}
      </div>
    );
  }

  if (isError && !data) return null;

  return (
    <div style={gridStyle}>
      {/* 1. GMV Today */}
      <KpiTile
        label="GMV Today"
        value={formatCurrency(gmvToday)}
        delta={fmtDelta(gmvToday, 0)}
        deltaLabel="vs last week"
        sampleN={bookingsToday < 3 ? bookingsToday : undefined}
        icon={<DollarSign size={13} />}
      />

      {/* 2. GoH Take Today */}
      <KpiTile
        label="GoH Take"
        value={formatCurrency(takeToday)}
        icon={<DollarSign size={13} />}
        sampleN={bookingsToday < 3 ? bookingsToday : undefined}
      />

      {/* 3. Bookings Today */}
      <KpiTile
        label="Bookings Today"
        value={bookingsToday}
        icon={<Calendar size={13} />}
      />

      {/* 4. Unmatched Bookings — alert if > 0 */}
      <KpiTile
        label="Unmatched"
        value={unmatched}
        alert={unmatched > 0}
        icon={<AlertTriangle size={13} />}
      />

      {/* 5. Active Jobs Now */}
      <KpiTile
        label="Active Jobs"
        value={activeJobs}
        icon={<Activity size={13} />}
      />

      {/* 6. Residents — EMERALD (#10b981) */}
      <KpiTile
        label="Residents"
        value={residents}
        icon={<Users size={13} />}
        accentColor="#10b981"
        // RESIDENTS = #10b981 (emerald) — identity color
      />

      {/* 7. Active Providers(30d) — ORANGE (#f97316) */}
      <KpiTile
        label="Active Providers"
        value={activeProviders30d}
        subtitle={`${registeredProviders} registered`}
        icon={<Activity size={13} />}
        accentColor="#f97316"
        // PROVIDERS = #f97316 (orange) — identity color
        // KPI shows Active(30d) NOT onboarded count — per analytics review
      />

      {/* 8-9. 7-Day GMV Bar Chart (double-wide) */}
      <div style={{
        background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10,
        padding: '12px 14px 10px 14px', height: 88,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      }}>
        <span style={{
          fontSize: 10, fontWeight: 700, color: '#94a3b8',
          textTransform: 'uppercase', letterSpacing: '0.08em',
        }}>7-Day GMV</span>

        {weeklyLoading ? (
          <div style={{ height: 48, display: 'flex', alignItems: 'flex-end', gap: 4 }}>
            {Array.from({ length: 7 }).map((_, i) => (
              <div key={i} style={{ flex: 1, borderRadius: '2px 2px 0 0', background: '#1a2f45', height: `${30 + i * 5}px`, animation: 'shimmer 1.4s ease-in-out infinite' }} />
            ))}
          </div>
        ) : (
          <div style={{ height: 48, display: 'flex', alignItems: 'flex-end', gap: 3 }}>
            {buckets.slice(-7).map((b: { label: string; total_revenue: number }, i: number, arr: typeof buckets) => {
              const maxVal = Math.max(...arr.map((x: { total_revenue: number }) => x.total_revenue), 1);
              const heightPct = b.total_revenue > 0 ? Math.max(0.1, b.total_revenue / maxVal) : 0.05;
              const isToday = i === arr.length - 1;
              return (
                <div
                  key={i}
                  style={{
                    flex: 1,
                    height: `${heightPct * 44}px`,
                    background: isToday ? '#51C083' : '#1e4a3a',
                    borderRadius: '2px 2px 0 0',
                    minHeight: 2,
                    transition: 'height 0.4s ease-out',
                  }}
                  title={`${b.label}: ${formatCurrency(b.total_revenue)}`}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [activeTab, setActiveTab] = useState<Tab>('pulse');
  const [serviceFilter, setServiceFilter] = useState<string>('all');
  const [serviceTypes, setServiceTypes] = useState<string[]>([]);

  const checkAuth = useCallback(async () => {
    try {
      await checkSession();
      sessionStorage.setItem('goh_mc_authenticated', 'true');
      setAuthState('authenticated');
    } catch {
      sessionStorage.removeItem('goh_mc_authenticated');
      setAuthState('unauthenticated');
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  // Load available service types for filter
  useEffect(() => {
    if (authState !== 'authenticated') return;
    request<{ data?: { availableServiceTypes?: string[] }; availableServiceTypes?: string[] }>('/photos?page=1').then(data => {
      const types = data?.data?.availableServiceTypes ?? (data as { availableServiceTypes?: string[] })?.availableServiceTypes ?? [];
      setServiceTypes(types);
    }).catch(() => {});
  }, [authState]);

  if (authState === 'loading') {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a1220' }}>
        <div style={{ textAlign: 'center' }}>
          <img src="/goh-logo.svg" alt="Game of Homes" style={{ height: 28, marginBottom: 12, opacity: 0.5 }} />
          <p style={{ margin: 0, fontSize: 14, color: '#94a3b8', fontFamily: 'Inter, sans-serif' }}>Loading…</p>
        </div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <PinGate onAuthenticated={() => setAuthState('authenticated')} />;
  }

  function renderTab() {
    switch (activeTab) {
      case 'pulse': return <PulseTab serviceFilter={serviceFilter} />;
      case 'bookings': return <BookingsTab />;
      case 'revenue': return <RevenueTab />;
      case 'growth': return <GrowthTab />;
      case 'scout': return <ScoutTab />;
      case 'analytics': return <AnalyticsTab />;
      case 'map': return <MapTab />;
      case 'photos': return <PhotosTab serviceFilter={serviceFilter} />;
      case 'alerts': return <AlertsTab />;
      case 'investor': return <InvestorView />;
      default: return <PulseTab serviceFilter={serviceFilter} />;
    }
  }

  return (
    <div style={{
      display: 'flex',
      height: '100vh',
      background: '#0a1220',
      fontFamily: "'Inter', system-ui, -apple-system, sans-serif",
      WebkitFontSmoothing: 'antialiased',
      overflow: 'hidden',
    }}>
      {/* ─── Sidebar (200px fixed) ─────────────────────────────────────────── */}
      <aside style={{
        width: 200, background: '#0d1a2a', borderRight: '1px solid #1a2f45',
        display: 'flex', flexDirection: 'column', flexShrink: 0, height: '100vh', overflow: 'hidden',
      }}>
        {/* Logo */}
        <div style={{ padding: '16px 16px 12px 16px', borderBottom: '1px solid #1a2f45' }}>
          <img src="/goh-logo.svg" alt="Game of Homes" style={{ height: 22, display: 'block', marginBottom: 4 }} />
          <p style={{ margin: 0, fontSize: 10, color: '#4a6580', letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 600 }}>Mission Control</p>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '10px 8px', display: 'flex', flexDirection: 'column', gap: 2, overflowY: 'auto' }}>
          {NAV.map(({ id, icon: Icon, label }) => {
            const isActive = activeTab === id;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                style={{
                  display: 'flex', alignItems: 'center', gap: 10, padding: '8px 10px', borderRadius: 6,
                  border: 'none', cursor: 'pointer',
                  background: isActive ? 'rgba(81,192,131,0.10)' : 'transparent',
                  color: isActive ? '#51C083' : '#94a3b8',
                  fontWeight: isActive ? 700 : 500, fontSize: 13, textAlign: 'left', width: '100%',
                  borderLeft: isActive ? '3px solid #51C083' : '3px solid transparent',
                  transition: 'all 0.1s',
                  fontFamily: "'Inter', sans-serif",
                }}
                onMouseEnter={e => { if (!isActive) { e.currentTarget.style.background = 'rgba(255,255,255,0.04)'; e.currentTarget.style.color = '#cbd5e1'; } }}
                onMouseLeave={e => { if (!isActive) { e.currentTarget.style.background = 'transparent'; e.currentTarget.style.color = '#94a3b8'; } }}
              >
                <Icon size={15} />
                <span>{label}</span>
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid #1a2f45' }}>
          <p style={{ margin: '0 0 2px 0', fontSize: 10, color: '#4a6580' }}>Kit · AI-operated</p>
          <a href="https://gameofhomes.app" target="_blank" rel="noreferrer"
            style={{ fontSize: 10, color: '#51C083', textDecoration: 'none' }}>
            gameofhomes.app ↗
          </a>
        </div>
      </aside>

      {/* ─── Main Content ──────────────────────────────────────────────────── */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', background: '#0a1220' }}>

        {/* Header */}
        <div style={{ padding: '20px 24px 0 24px', background: '#0a1220', flexShrink: 0 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
            <div>
              <img src="/goh-logo.svg" alt="Game of Homes" style={{ height: 24, display: 'block', marginBottom: 6 }} />
              <h1 style={{ margin: 0, fontSize: 20, fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.01em' }}>
                Mission Control
              </h1>
            </div>
            <LiveClock />
          </div>
          {/* Health strip */}
          <div style={{
            height: 4, borderRadius: 2, marginTop: 12, width: '100%',
            background: '#51C083',
            transition: 'background-color 0.4s ease',
          }} />
        </div>

        {/* Kit Notice Card */}
        <div style={{ flexShrink: 0 }}>
          <KitNoticeCard />
        </div>

        {/* KPI Grid */}
        <div style={{ flexShrink: 0 }}>
          <KpiGrid serviceFilter={serviceFilter} />
        </div>

        {/* Tab Bar */}
        <div style={{
          padding: '16px 24px 0 24px',
          borderBottom: '1px solid #1a2f45',
          display: 'flex',
          gap: 0,
          background: '#0a1220',
          flexShrink: 0,
          alignItems: 'center',
          marginTop: 16,
        }}>
          {/* Tabs */}
          <div style={{ display: 'flex', flex: 1, overflowX: 'auto', scrollbarWidth: 'none' }}>
            {NAV.map(({ id, label }) => {
              const isActive = activeTab === id;
              return (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  style={{
                    padding: '10px 16px',
                    fontSize: 13,
                    fontWeight: isActive ? 700 : 500,
                    color: isActive ? '#e2e8f0' : '#94a3b8',
                    cursor: 'pointer',
                    marginBottom: -1,
                    whiteSpace: 'nowrap',
                    background: 'none',
                    border: 'none',
                    borderBottom: isActive ? '2px solid #51C083' : '2px solid transparent',
                    transition: 'color 0.1s ease',
                    fontFamily: "'Inter', sans-serif",
                  } as React.CSSProperties}
                  onMouseEnter={e => { if (!isActive) { e.currentTarget.style.color = '#cbd5e1'; (e.currentTarget.style as CSSStyleDeclaration).borderBottom = '2px solid #2a4a6a'; } }}
                  onMouseLeave={e => { if (!isActive) { e.currentTarget.style.color = '#94a3b8'; (e.currentTarget.style as CSSStyleDeclaration).borderBottom = '2px solid transparent'; } }}
                >
                  {label}
                </button>
              );
            })}
          </div>

          {/* Service Filter (right side of tab bar) */}
          <div style={{ flexShrink: 0, marginLeft: 16 }}>
            <ServiceFilter
              value={serviceFilter}
              onChange={setServiceFilter}
              serviceTypes={serviceTypes}
            />
          </div>
        </div>

        {/* Tab Content */}
        <main style={{ flex: 1, overflowY: 'auto', background: '#0a1220' }}>
          {renderTab()}
        </main>
      </div>
    </div>
  );
}
