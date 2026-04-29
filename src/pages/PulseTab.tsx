import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { getSummary, refreshSummary, getActiveJobs, getCompletedToday, getEventStream, getTrend } from '../lib/api';
import type { Booking } from '../types/mc';
import { StatusPill } from '../components/StatusPill';
import { BookingDrawer } from '../components/BookingDrawer';
import { SkeletonCard } from '../components/SkeletonRow';
import { formatCurrency, formatTime, waitTime, formatService } from '../lib/format';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts';

type Lens = 'now' | 'today' | 'trend';

// ─── Summary Block ───────────────────────────────────────────────────────────

function SummaryBlock() {
  const [summary, setSummary] = useState<string | null>(null);
  const [generatedAt, setGeneratedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rateLimited, setRateLimited] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const data = await getSummary();
      setSummary(data.summary);
      setGeneratedAt(data.generated_at);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function handleRefresh() {
    setRefreshing(true);
    setRateLimited(null);
    try {
      const data = await refreshSummary();
      setSummary(data.summary);
      setGeneratedAt(data.generated_at);
    } catch (e) {
      const msg = e instanceof Error ? e.message : 'Failed';
      if (msg.includes('Rate limited')) setRateLimited(msg);
      else setError(msg);
    } finally {
      setRefreshing(false);
    }
  }

  return (
    <div style={{
      background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 8,
      padding: '16px 20px', marginBottom: 20,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 14 }}>🤖</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#166534' }}>Kit Summary</span>
        <button
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          style={{
            marginLeft: 'auto', background: 'none', border: '1px solid #86efac',
            borderRadius: 6, padding: '3px 10px', cursor: 'pointer', color: '#166534',
            fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4,
          }}
        >
          <RefreshCw size={11} className={refreshing ? 'spin' : ''} />
          Refresh
        </button>
      </div>
      {loading && <SkeletonCard height={40} />}
      {!loading && error && (
        <p style={{ color: '#b91c1c', fontSize: 13 }}>{error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', textDecoration: 'underline' }}>retry</button></p>
      )}
      {!loading && summary && (
        <>
          <p style={{ margin: 0, fontSize: 14, color: '#166534', lineHeight: 1.6 }}>{summary}</p>
          {generatedAt && (
            <p style={{ margin: '6px 0 0', fontSize: 11, color: '#4ade80' }}>
              Generated {formatTime(generatedAt)}
            </p>
          )}
        </>
      )}
      {rateLimited && (
        <p style={{ margin: '6px 0 0', fontSize: 11, color: '#b45309' }}>⏱ {rateLimited}</p>
      )}
    </div>
  );
}

// ─── Active Jobs Feed ─────────────────────────────────────────────────────────

function ActiveJobsFeed({ onRowClick }: { onRowClick: (id: string) => void }) {
  const [jobs, setJobs] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const { jobs: j } = await getActiveJobs();
      setJobs(j);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function WaitFlag({ createdAt, status }: { createdAt: string; status: string }) {
    if (status !== 'pending') return null;
    const mins = Math.floor((Date.now() - new Date(createdAt).getTime()) / 60000);
    if (mins >= 120) return <span title="Unmatched >2hrs">🔴</span>;
    if (mins >= 60) return <span title="Unmatched >1hr">⚠️</span>;
    return null;
  }

  return (
    <div style={{ marginBottom: 24 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Active Jobs</span>
        {!loading && <span style={{ fontSize: 11, color: '#9ca3af' }}>({jobs.length})</span>}
        <button onClick={() => void load()} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#9ca3af' }}>
          <RefreshCw size={12} />
        </button>
      </div>

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[1, 2, 3].map(i => <SkeletonCard key={i} height={52} />)}
        </div>
      )}

      {!loading && error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: '#b91c1c' }}>
          {error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '20px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
          No active jobs
        </div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Time', 'Address', 'Service', 'Price', 'Status', 'Provider', 'Wait'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.map(j => {
                const provider = (j.provider_profiles as { gamertag?: string } | null)?.gamertag ?? 'Unmatched';
                const street = j.address?.split(',')[0] ?? '—';
                return (
                  <tr
                    key={j.id}
                    onClick={() => onRowClick(j.id)}
                    style={{ borderTop: '1px solid #f3f4f6', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>{formatTime(j.created_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#111827', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{formatService(j.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#111827' }}>{formatCurrency(j.price)}</td>
                    <td style={{ padding: '10px 12px' }}><StatusPill status={j.status} /></td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: provider === 'Unmatched' ? '#9ca3af' : '#374151', fontStyle: provider === 'Unmatched' ? 'italic' : 'normal' }}>{provider}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>
                      <WaitFlag createdAt={j.created_at} status={j.status} />
                      {' '}{waitTime(j.created_at)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── Completed Today ──────────────────────────────────────────────────────────

function CompletedToday({ onRowClick }: { onRowClick: (id: string) => void }) {
  const [completed, setCompleted] = useState<Booking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getCompletedToday()
      .then(({ completed: c }) => setCompleted(c))
      .catch(e => setError(e instanceof Error ? e.message : 'Failed'))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 12 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Completed Today</span>
        {!loading && <span style={{ fontSize: 11, color: '#9ca3af' }}>({completed.length})</span>}
      </div>

      {loading && <SkeletonCard height={52} />}
      {!loading && error && <p style={{ color: '#b91c1c', fontSize: 13 }}>{error}</p>}
      {!loading && !error && completed.length === 0 && (
        <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '16px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
          No completed jobs yet today
        </div>
      )}

      {!loading && !error && completed.length > 0 && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Completed At', 'Address', 'Service', 'Price', 'Provider', 'Photos', 'Geo'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {completed.map(b => {
                const provider = (b.provider_profiles as { gamertag?: string } | null)?.gamertag ?? '—';
                const street = b.address?.split(',')[0] ?? '—';
                return (
                  <tr
                    key={b.id}
                    onClick={() => onRowClick(b.id)}
                    style={{ borderTop: '1px solid #f3f4f6', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>{formatTime(b.approved_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#111827' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{formatService(b.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600 }}>{formatCurrency(b.price)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{provider}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {b.before_photo_url && (
                          <img src={b.before_photo_url} alt="before" style={{ width: 32, height: 24, objectFit: 'cover', borderRadius: 3, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                            onClick={e => { e.stopPropagation(); window.open(b.before_photo_url!, '_blank'); }}
                          />
                        )}
                        {b.after_photo_url && (
                          <img src={b.after_photo_url} alt="after" style={{ width: 32, height: 24, objectFit: 'cover', borderRadius: 3, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                            onClick={e => { e.stopPropagation(); window.open(b.after_photo_url!, '_blank'); }}
                          />
                        )}
                        {!b.before_photo_url && !b.after_photo_url && <span style={{ fontSize: 11, color: '#d1d5db' }}>—</span>}
                      </div>
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 13 }}>
                      {b.after_photo_geo_flagged ? '⚠️' : '✓'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ─── TODAY Lens ───────────────────────────────────────────────────────────────

function TodayLens({ onBookingClick }: { onBookingClick: (id: string) => void }) {
  const [data, setData] = useState<{
    events: Array<{ time: string; timestamp: string; message: string; booking_id: string; type: string }>;
    newResidents: Array<{ id: string; first_name: string | null; zip: string | null; created_at: string; stripe_customer_id?: string | null }>;
    newProviders: Array<{ id: string; gamertag: string | null; zip: string | null; stripe_onboarded: boolean; created_at: string }>;
  } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getEventStream()
      .then(d => setData(d))
      .catch(e => setError(e instanceof Error ? e.message : 'Failed'))
      .finally(() => setLoading(false));
  }, []);

  const eventTypeColor: Record<string, string> = {
    created: '#6b7280',
    completed: '#16a34a',
    charged: '#3b82f6',
    cancelled: '#ef4444',
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
      {/* Event stream */}
      <div>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Today's Event Stream</p>
        {loading && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{[1,2,3,4,5].map(i => <SkeletonCard key={i} height={40} />)}</div>}
        {error && <p style={{ color: '#b91c1c', fontSize: 13 }}>{error}</p>}
        {!loading && !error && (data?.events ?? []).length === 0 && (
          <div style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '24px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
            No activity today yet
          </div>
        )}
        {!loading && !error && (data?.events ?? []).length > 0 && (
          <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
            {(data?.events ?? []).map((ev, i) => (
              <div
                key={i}
                onClick={() => onBookingClick(ev.booking_id)}
                style={{
                  padding: '10px 16px',
                  borderBottom: i < (data?.events.length ?? 0) - 1 ? '1px solid #f3f4f6' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
                onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                onMouseLeave={e => (e.currentTarget.style.background = '')}
              >
                <span style={{ fontSize: 11, color: '#9ca3af', fontFamily: 'monospace', width: 60, flexShrink: 0, paddingTop: 1 }}>
                  [{ev.time}]
                </span>
                <span style={{ fontSize: 13, color: eventTypeColor[ev.type] ?? '#111827', flex: 1 }}>
                  {ev.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Signups sidebar */}
      <div>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>New Signups</p>

        {/* Residents */}
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8, fontWeight: 600 }}>
            Residents ({data?.newResidents.length ?? 0})
          </p>
          {(data?.newResidents ?? []).map(r => (
            <div key={r.id} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: '8px 12px', marginBottom: 6 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#111827' }}>{r.first_name ?? 'Unknown'}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#6b7280' }}>
                ZIP {r.zip ?? '—'} · {r.stripe_customer_id ? '💳 CC on file' : 'No CC'} · {formatTime(r.created_at)}
              </p>
            </div>
          ))}
          {!loading && (data?.newResidents ?? []).length === 0 && (
            <p style={{ fontSize: 12, color: '#d1d5db' }}>None today</p>
          )}
        </div>

        {/* Providers */}
        <div>
          <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 8, fontWeight: 600 }}>
            Providers ({data?.newProviders.length ?? 0})
          </p>
          {(data?.newProviders ?? []).map(p => (
            <div key={p.id} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 6, padding: '8px 12px', marginBottom: 6 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#111827' }}>{p.gamertag ?? 'Unknown'}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#6b7280' }}>
                ZIP {p.zip ?? '—'} · {p.stripe_onboarded ? '✅ Stripe' : '⏳ Stripe pending'} · {formatTime(p.created_at)}
              </p>
            </div>
          ))}
          {!loading && (data?.newProviders ?? []).length === 0 && (
            <p style={{ fontSize: 12, color: '#d1d5db' }}>None today</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── TREND Lens ───────────────────────────────────────────────────────────────

type TrendDay = {
  date: string; bookings: number; gmv: number; take: number;
  matchRate: number; completionRate: number; newSignups: number;
  cancelled: number; disputed: number;
};

function TrendLens() {
  const [data, setData] = useState<{ days: TrendDay[]; summary: { mtdGmv: number; mtdTake: number; avgTimeToMatch: number | null; cancelRate: number; disputeRate: number } } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getTrend()
      .then(d => setData(d))
      .catch(e => setError(e instanceof Error ? e.message : 'Failed'))
      .finally(() => setLoading(false));
  }, []);

  function Sparkline({ dataKey, label, color = '#16a34a', format = 'number' }: {
    dataKey: keyof TrendDay; label: string; color?: string; format?: 'number' | 'currency' | 'percent';
  }) {
    const days = data?.days ?? [];
    const vals = days.map(d => d[dataKey] as number);
    const max = Math.max(...vals, 1);

    function fmtTick(v: number) {
      if (format === 'currency') return `$${v}`;
      if (format === 'percent') return `${v}%`;
      return String(v);
    }

    return (
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '14px 16px' }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{label}</p>
        <p style={{ fontSize: 22, fontWeight: 800, color: '#111827', margin: '0 0 10px' }}>
          {format === 'currency' ? formatCurrency(vals[vals.length - 1] ?? 0) : format === 'percent' ? `${vals[vals.length - 1] ?? 0}%` : (vals[vals.length - 1] ?? 0)}
        </p>
        {loading ? (
          <div style={{ height: 60 }}><SkeletonCard height={60} /></div>
        ) : (
          <ResponsiveContainer width="100%" height={60}>
            <BarChart data={days} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" hide />
              <YAxis domain={[0, max * 1.1]} hide />
              <Tooltip
                formatter={(v: number | undefined) => [fmtTick(v ?? 0), label] as [string, string]}
                labelFormatter={(l: unknown) => String(l ?? "")}
                contentStyle={{ fontSize: 11, borderRadius: 6 }}
              />
              <Bar dataKey={dataKey as string} fill={color} radius={[2, 2, 0, 0]} maxBarSize={16} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    );
  }

  const s = data?.summary;

  return (
    <div>
      {/* Summary row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: 12, marginBottom: 24 }}>
        {[
          { label: 'MTD GMV', value: s ? formatCurrency(s.mtdGmv) : '—' },
          { label: 'MTD Take', value: s ? formatCurrency(s.mtdTake) : '—' },
          { label: 'Avg Time to Match', value: s?.avgTimeToMatch != null ? `${s.avgTimeToMatch}m` : 'N/A' },
          { label: 'Cancel Rate', value: s ? `${s.cancelRate}%` : '—' },
          { label: 'Dispute Rate', value: s ? `${s.disputeRate}%` : '—' },
        ].map(item => (
          <div key={item.label} style={{ background: '#f9fafb', border: '1px solid #e5e7eb', borderRadius: 8, padding: '12px 14px' }}>
            <p style={{ fontSize: 10, color: '#9ca3af', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 4px' }}>{item.label}</p>
            <p style={{ fontSize: 18, fontWeight: 800, color: '#111827', margin: 0 }}>{loading ? '—' : item.value}</p>
          </div>
        ))}
      </div>

      {error && <p style={{ color: '#b91c1c', fontSize: 13 }}>{error}</p>}

      {/* Sparklines grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        <Sparkline dataKey="bookings" label="Bookings / Day" />
        <Sparkline dataKey="gmv" label="GMV / Day" color="#16a34a" format="currency" />
        <Sparkline dataKey="take" label="GoH Take / Day" color="#16a34a" format="currency" />
        <Sparkline dataKey="matchRate" label="Match Rate %" color="#3b82f6" format="percent" />
        <Sparkline dataKey="completionRate" label="Completion Rate %" color="#8b5cf6" format="percent" />
        <Sparkline dataKey="newSignups" label="New Signups / Day" color="#f59e0b" />
      </div>

      {/* Cancellation breakdown */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, padding: '16px' }}>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#374151', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Cancellations / Day</p>
        <p style={{ fontSize: 11, color: '#9ca3af', marginBottom: 10 }}>
          Breakdown by initiator coming — requires initiator column. Showing total cancelled per day.
        </p>
        {!loading && data && (
          <ResponsiveContainer width="100%" height={80}>
            <BarChart data={data.days} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" hide />
              <YAxis hide />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6 }} />
              <Bar dataKey="cancelled" fill="#ef4444" radius={[2, 2, 0, 0]} maxBarSize={16} name="Cancelled" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ─── Main PulseTab ────────────────────────────────────────────────────────────

export function PulseTab() {
  const [lens, setLens] = useState<Lens>('now');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  function LensToggle() {
    const opts: { key: Lens; label: string }[] = [
      { key: 'now', label: 'Now' },
      { key: 'today', label: 'Today' },
      { key: 'trend', label: 'Trend' },
    ];
    return (
      <div style={{ display: 'inline-flex', background: '#f3f4f6', borderRadius: 8, padding: 3, gap: 2, marginBottom: 20 }}>
        {opts.map(o => (
          <button
            key={o.key}
            onClick={() => setLens(o.key)}
            style={{
              padding: '6px 18px',
              borderRadius: 6,
              border: 'none',
              cursor: 'pointer',
              fontSize: 13,
              fontWeight: 600,
              background: lens === o.key ? '#fff' : 'transparent',
              color: lens === o.key ? '#111827' : '#6b7280',
              boxShadow: lens === o.key ? '0 1px 3px rgba(0,0,0,0.1)' : 'none',
              transition: 'all 0.15s',
            }}
          >
            {o.label}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>
      <LensToggle />

      {lens === 'now' && (
        <>
          <SummaryBlock />
          <ActiveJobsFeed onRowClick={setSelectedBookingId} />
          <CompletedToday onRowClick={setSelectedBookingId} />
        </>
      )}

      {lens === 'today' && (
        <TodayLens onBookingClick={setSelectedBookingId} />
      )}

      {lens === 'trend' && <TrendLens />}

      <BookingDrawer
        bookingId={selectedBookingId}
        onClose={() => setSelectedBookingId(null)}
      />
    </div>
  );
}

// suppress unused import warning
void AlertTriangle;