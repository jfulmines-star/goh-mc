import { useState, useEffect, useCallback } from 'react';
import { RefreshCw } from 'lucide-react';
import { getCommandStrip } from '../lib/api';
import type { CommandStripData } from '../types/mc';
import { formatCurrency } from '../lib/format';

const REFRESH_MS = 60_000;

export function CommandStrip() {
  const [data, setData] = useState<CommandStripData | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date | null>(null);

  const fetch = useCallback(async () => {
    try {
      const d = await getCommandStrip();
      setData(d);
      setLastRefresh(new Date());
    } catch {
      // Silently fail — keep stale data
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetch();
    const t = setInterval(() => void fetch(), REFRESH_MS);
    return () => clearInterval(t);
  }, [fetch]);

  function Stat({ label, value, highlight }: { label: string; value: string | number; highlight?: boolean }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 80 }}>
        <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</span>
        <span style={{
          fontSize: 16,
          fontWeight: 800,
          color: highlight ? '#16a34a' : '#111827',
          fontFamily: 'monospace',
        }}>
          {loading ? '—' : value}
        </span>
      </div>
    );
  }

  const unmatched = data?.unmatched ?? 0;

  return (
    <div style={{
      background: '#fff',
      borderBottom: '1px solid #e5e7eb',
      padding: '10px 24px',
      display: 'flex',
      alignItems: 'center',
      gap: 32,
      flexWrap: 'wrap',
      position: 'sticky',
      top: 0,
      zIndex: 50,
    }}>
      {/* Brand */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginRight: 8 }}>
        <span style={{ fontSize: 18 }}>🏡</span>
        <span style={{ fontSize: 13, fontWeight: 800, color: '#111827' }}>Mission Control</span>
      </div>

      <div style={{ width: 1, height: 32, background: '#e5e7eb' }} />

      <Stat label="Residents" value={data?.residents ?? '—'} />
      <Stat label="Providers" value={data?.providers ?? '—'} />
      <Stat label="Onboarded" value={data?.providersOnboarded ?? '—'} />

      <div style={{ width: 1, height: 32, background: '#e5e7eb' }} />

      <Stat label="Bookings Today" value={data?.bookingsToday ?? '—'} />
      <Stat label="GMV Today" value={data ? formatCurrency(data.gmvToday) : '—'} highlight />
      <Stat label="Take Today" value={data ? formatCurrency(data.takeToday) : '—'} highlight />

      <div style={{ width: 1, height: 32, background: '#e5e7eb' }} />

      <Stat label="Active Jobs" value={data?.activeJobs ?? '—'} />
      <div style={{ display: 'flex', flexDirection: 'column', gap: 1, minWidth: 80 }}>
        <span style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Unmatched</span>
        <span style={{
          fontSize: 16,
          fontWeight: 800,
          color: unmatched > 0 ? '#b45309' : '#111827',
          fontFamily: 'monospace',
        }}>
          {loading ? '—' : unmatched}
          {unmatched > 0 && <span style={{ fontSize: 12, marginLeft: 4 }}>⚠️</span>}
        </span>
      </div>

      {/* Refresh */}
      <div style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 }}>
        {lastRefresh && (
          <span style={{ fontSize: 10, color: '#9ca3af' }}>
            {lastRefresh.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </span>
        )}
        <button
          onClick={() => void fetch()}
          title="Refresh"
          style={{
            background: 'none', border: 'none', cursor: 'pointer', padding: 4,
            color: '#9ca3af', display: 'flex', alignItems: 'center',
          }}
        >
          <RefreshCw size={14} />
        </button>
      </div>
    </div>
  );
}
