/**
 * LeftPanel.tsx — Fixed 300px left panel for GoH Mission Control v2.
 * Contains: logo/clock header, KPI block, recent charges, Scout status, drawer nav.
 * position: fixed, z-index: 10.
 * backdrop-filter creates a stacking context — drawers MUST be portalled, never children of this.
 */
import { useState, useEffect } from 'react';
import {
  Calendar,
  DollarSign,
  TrendingUp,
  Image,
  AlertTriangle,
  BarChart2,
} from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { request } from '../lib/api';
import { formatCurrency } from '../lib/format';
import type { CommandStripData } from '../types/mc';

type DrawerKey = 'bookings' | 'revenue' | 'growth' | 'photos' | 'alerts';

interface LeftPanelProps {
  activeDrawer: DrawerKey | null;
  onDrawerOpen: (key: DrawerKey) => void;
}

interface RecentCharge {
  amount: number;
  displayName: string | null;
  timeAgo: string;
  description: string;
}

interface ScoutData {
  calls: Array<{ durationSeconds?: number; startedAt?: string }>;
  stats: { total_calls: number };
  cached_at?: string;
}

// Live clock — time only
function LiveClock() {
  const [time, setTime] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const str = time.toLocaleTimeString('en-US', {
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
    timeZone: 'America/New_York',
  });

  return (
    <span style={{
      fontSize: 13,
      fontFamily: 'monospace',
      fontVariantNumeric: 'tabular-nums',
      color: '#51C083',
      letterSpacing: '0.02em',
    }}>
      {str}
    </span>
  );
}

// Single KPI row
function KpiRow({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      padding: '5px 0',
    }}>
      <span style={{
        fontSize: 11,
        color: '#4a6580',
        textTransform: 'uppercase',
        letterSpacing: '0.08em',
        fontWeight: 600,
      }}>
        {label}
      </span>
      <span style={{
        fontSize: 22,
        fontWeight: 800,
        color: '#e2e8f0',
        fontVariantNumeric: 'tabular-nums',
        lineHeight: 1,
      }}>
        {value}
      </span>
    </div>
  );
}

const NAV_ITEMS: {
  key: DrawerKey;
  icon: React.ComponentType<{ size?: number }>;
  label: string;
}[] = [
  { key: 'bookings', icon: Calendar, label: 'Bookings' },
  { key: 'revenue', icon: DollarSign, label: 'Revenue' },
  { key: 'growth', icon: TrendingUp, label: 'Growth' },
  { key: 'photos', icon: Image, label: 'Photos' },
  { key: 'alerts', icon: AlertTriangle, label: 'Alerts' },
];

export function LeftPanel({ activeDrawer, onDrawerOpen }: LeftPanelProps) {
  const [hoveredNav, setHoveredNav] = useState<DrawerKey | null>(null);

  // KPI data
  const { data: stripData } = useQuery({
    queryKey: ['command-strip', 'all'],
    queryFn: () => request<CommandStripData>('/command-strip'),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  // Recent charges
  const { data: chargesData } = useQuery({
    queryKey: ['recent-charges'],
    queryFn: () => request<{ charges: RecentCharge[] }>('/recent-charges'),
    refetchInterval: 60_000,
    staleTime: 30_000,
  });

  // Scout data for today's call count
  const { data: scoutData } = useQuery({
    queryKey: ['scout'],
    queryFn: () => request<ScoutData>('/scout'),
    refetchInterval: 5 * 60_000,
    staleTime: 4 * 60_000,
  });

  const gmvToday = stripData?.gmvToday ?? 0;
  const gmvAllTime = stripData?.gmvAllTime ?? 0;
  const residents = stripData?.residents ?? 0;
  const activeJobs = stripData?.activeJobs ?? 0;
  const bookingsToday = stripData?.bookingsToday ?? 0;
  const gohTakeAllTime = stripData?.gohTakeAllTime ?? 0;

  // GMV Today: show em-dash if zero (spec rule)
  const gmvTodayDisplay = gmvToday === 0 ? '—' : formatCurrency(gmvToday);

  const charges: RecentCharge[] = chargesData?.charges ?? [];

  // Scout stats
  const callsToday = scoutData?.stats?.total_calls ?? 0;
  const lastCall = scoutData?.calls?.[0];
  const lastDuration = lastCall?.durationSeconds
    ? `${Math.round(lastCall.durationSeconds)}s`
    : null;

  return (
    <div
      style={{
        position: 'fixed',
        left: 0,
        top: 0,
        bottom: 0,
        width: 300,
        background: 'rgba(13, 26, 42, 0.95)',
        backdropFilter: 'blur(12px)',
        WebkitBackdropFilter: 'blur(12px)',
        borderRight: '1px solid rgba(255,255,255,0.07)',
        display: 'flex',
        flexDirection: 'column',
        zIndex: 10,
        overflow: 'hidden',
      }}
    >
      {/* ── Header (48px) ───────────────────────────────────────── */}
      <div style={{
        height: 48,
        flexShrink: 0,
        padding: '0 16px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <img
          src="/goh-logo.svg"
          alt="Game of Homes"
          style={{ height: 20 }}
        />
        <LiveClock />
      </div>

      {/* Health bar */}
      <div style={{
        height: 4,
        flexShrink: 0,
        background: '#51C083',
        width: '100%',
      }} />

      {/* ── KPI Block ───────────────────────────────────────────── */}
      <div style={{ flexShrink: 0, padding: '14px 16px 8px 16px' }}>
        <KpiRow label="GMV TODAY" value={gmvTodayDisplay} />
        <KpiRow label="ALL-TIME" value={gmvAllTime > 0 ? formatCurrency(gmvAllTime) : '—'} />
        <KpiRow label="RESIDENTS" value={String(residents)} />
        <KpiRow label="ACTIVE JOBS" value={String(activeJobs)} />
        <KpiRow label="BOOKINGS TODAY" value={String(bookingsToday)} />
        <KpiRow label="GOH TAKE" value={gohTakeAllTime > 0 ? formatCurrency(gohTakeAllTime) : '—'} />
      </div>

      {/* Divider */}
      <div style={{
        height: 1,
        flexShrink: 0,
        background: 'rgba(255,255,255,0.06)',
        margin: '8px 0',
      }} />

      {/* ── Recent Charges ──────────────────────────────────────── */}
      <div style={{ flexShrink: 0, padding: '0 16px 8px 16px' }}>
        <div style={{
          fontSize: 10,
          color: '#4a6580',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          fontWeight: 700,
          marginBottom: 6,
        }}>
          RECENT
        </div>
        {charges.length === 0 && (
          <div style={{ fontSize: 12, color: '#4a6580', fontStyle: 'italic' }}>
            No recent charges
          </div>
        )}
        {charges.map((c, i) => {
          const amtColor = c.amount >= 200 ? '#f59e0b' : '#51C083';
          return (
            <div
              key={i}
              style={{
                display: 'flex',
                alignItems: 'baseline',
                gap: 4,
                padding: '3px 0',
                fontSize: 12,
                lineHeight: 1.4,
              }}
            >
              <span style={{ color: amtColor, fontWeight: 700, minWidth: 32 }}>
                ${c.amount}
              </span>
              <span style={{ color: '#e2e8f0', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {c.displayName ?? c.description}
              </span>
              <span style={{ color: '#4a6580', fontSize: 11, flexShrink: 0 }}>
                {c.timeAgo}
              </span>
            </div>
          );
        })}
      </div>

      {/* Divider */}
      <div style={{
        height: 1,
        flexShrink: 0,
        background: 'rgba(255,255,255,0.06)',
        margin: '4px 0',
      }} />

      {/* ── Scout Block ─────────────────────────────────────────── */}
      <div style={{ flexShrink: 0, padding: '8px 16px' }}>
        <div style={{
          fontSize: 10,
          color: '#4a6580',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
          fontWeight: 700,
          marginBottom: 6,
        }}>
          SCOUT
        </div>
        {callsToday === 0 ? (
          <div style={{ fontSize: 12, color: '#4a6580' }}>No calls today</div>
        ) : (
          <div style={{ fontSize: 12, color: '#e2e8f0' }}>
            {callsToday} call{callsToday !== 1 ? 's' : ''} today
            {lastDuration && (
              <span style={{ color: '#4a6580' }}> · last {lastDuration}</span>
            )}
          </div>
        )}
      </div>

      {/* Divider */}
      <div style={{
        height: 1,
        flexShrink: 0,
        background: 'rgba(255,255,255,0.06)',
        margin: '4px 0',
      }} />

      {/* ── Drawer Nav (pushes to bottom) ───────────────────────── */}
      <nav style={{ marginTop: 'auto', padding: '8px 0 12px 0' }}>
        {NAV_ITEMS.map(({ key, icon: Icon, label }) => {
          const isActive = activeDrawer === key;
          const isHovered = hoveredNav === key;
          return (
            <button
              key={key}
              onClick={() => onDrawerOpen(key)}
              onMouseEnter={() => setHoveredNav(key)}
              onMouseLeave={() => setHoveredNav(null)}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: 10,
                width: '100%',
                padding: '9px 16px',
                background: 'transparent',
                border: 'none',
                borderLeft: isActive ? '3px solid #51C083' : '3px solid transparent',
                cursor: 'pointer',
                color: isActive ? '#51C083' : isHovered ? '#94a3b8' : '#4a6580',
                fontSize: 13,
                fontWeight: isActive ? 600 : 400,
                fontFamily: "'Inter', system-ui, sans-serif",
                textAlign: 'left',
                transition: 'color 0.1s, border-color 0.1s',
              }}
            >
              <Icon size={15} />
              <span>{label}</span>
              {isActive && (
                <span style={{ marginLeft: 'auto', fontSize: 10, color: '#51C083' }}>
                  <BarChart2 size={12} />
                </span>
              )}
            </button>
          );
        })}
      </nav>
    </div>
  );
}
