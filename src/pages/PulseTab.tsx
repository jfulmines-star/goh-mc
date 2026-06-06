import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { request } from '../lib/api';
import { getSummary, refreshSummary, getActiveJobs, getCompletedToday, getEventStream, getTrend } from '../lib/api';
import type { Booking } from '../types/mc';
import { StatusPill } from '../components/StatusPill';
import { BookingDrawer } from '../components/BookingDrawer';
import { SkeletonCard } from '../components/SkeletonRow';
import { formatCurrency, formatTime, waitTime, formatService } from '../lib/format';
import { GoHMap } from '../components/GoHMap';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer
} from 'recharts';

type Lens = 'now' | 'today' | 'trend';

// No demo pins - real data only

// ─── Map Section ──────────────────────────────────────────────────────────────

type MapPinsResponse = {
  residents: Array<{ id: string; name: string | null; first_name?: string | null; lat: number; lng: number; created_at: string }>;
  providers: Array<{ id: string; name: string | null; first_name?: string | null; lat: number; lng: number; created_at: string; status?: string }>;
  activeJobs?: Array<{ id: string; lat: number; lng: number; address: string; status: string }>;
  capped?: { residents: boolean; providers: boolean };
  cached_at?: string;
};

function MapSection() {
  const { data: envelope, dataUpdatedAt, refetch } = useQuery({
    queryKey: ['pulse-map-pins'],
    queryFn: () => request<MapPinsResponse>('/map-pins'),
    refetchInterval: 60 * 1000,
    staleTime: 45 * 1000,
    placeholderData: keepPreviousData,
    retry: 1,
  });

  const pinsData = (envelope as { data?: MapPinsResponse })?.data ?? envelope as MapPinsResponse | undefined;

  const realPins = pinsData ? [
    ...( pinsData.residents ?? []).map(r => ({
      lat: r.lat, lng: r.lng,
      name: r.name ?? r.first_name ?? 'Resident',
      role: 'resident' as const,
      ts: new Date(r.created_at).getTime(),
    })),
    ...(pinsData.providers ?? []).map(p => ({
      lat: p.lat, lng: p.lng,
      name: p.name ?? p.first_name ?? 'Provider',
      role: 'provider' as const,
      ts: new Date(p.created_at).getTime(),
    })),
    ...(pinsData.activeJobs ?? []).filter(j => j.lat && j.lng).map(j => ({
      lat: j.lat, lng: j.lng,
      name: `Active job - ${j.address}`,
      role: 'provider' as const, // active jobs use brand green override in GoHMap
    })),
  ] : [];

  const resCount = pinsData?.residents?.length ?? 0;
  const provCount = pinsData?.providers?.length ?? 0;
  const resCapped = pinsData?.capped?.residents;
  const provCapped = pinsData?.capped?.providers;
  const lastUpdated = dataUpdatedAt ? new Date(dataUpdatedAt).toISOString() : null;

  return (
    <div style={{
      background: '#111f30',
      border: '1px solid #1a2f45',
      borderRadius: 12,
      overflow: 'hidden',
      marginBottom: 24,
      height: 380,
      flexShrink: 0,
      minHeight: 380,
    }}>
      <div style={{ padding: '12px 16px', borderBottom: '1px solid #1a2f45', display: 'flex', alignItems: 'center', gap: 8 }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          Member Map
        </span>
        <span style={{ fontSize: 11, color: '#4a6580' }}>
          {pinsData
            ? `${resCount}${resCapped ? '+' : ''} residents · ${provCount}${provCapped ? '+' : ''} providers`
            : 'Loading...'}
          {(resCapped || provCapped) && (
            <span style={{ marginLeft: 4, color: '#f59e0b' }}>
              {resCapped && `Showing 500 most recent residents. `}
              {provCapped && `Showing 500 most recent providers.`}
            </span>
          )}
        </span>
        {lastUpdated && (
          <span style={{ marginLeft: 'auto', fontSize: 10, color: '#4a6580' }}>
            Updated {formatTime(lastUpdated)}
          </span>
        )}
        <button
          onClick={() => refetch()}
          style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#4a6580', padding: 4 }}
          title="Refresh map"
        >
          <RefreshCw size={11} />
        </button>
      </div>
      <div style={{ height: 'calc(380px - 41px)', minHeight: 'calc(380px - 41px)' }}>
        <GoHMap
          pins={realPins}
          height="100%"
          mapStyle="dark"
          scrollWheelZoom={false}
        />
      </div>
    </div>
  );
}

// ─── Summary Block ────────────────────────────────────────────────────────────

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
      background: 'rgba(81,192,131,0.08)', border: '1.5px solid rgba(81,192,131,0.3)', borderRadius: 8,
      padding: '16px 20px', marginBottom: 20,
    }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
        <span style={{ fontSize: 14 }}>🤖</span>
        <span style={{ fontSize: 12, fontWeight: 700, color: '#51C083' }}>Kit Summary</span>
        <button
          onClick={() => void handleRefresh()}
          disabled={refreshing}
          style={{
            marginLeft: 'auto', background: 'none', border: '1px solid rgba(81,192,131,0.3)',
            borderRadius: 6, padding: '3px 10px', cursor: 'pointer', color: '#51C083',
            fontSize: 11, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 4,
          }}
        >
          <RefreshCw size={11} className={refreshing ? 'spin' : ''} />
          Refresh
        </button>
      </div>
      {loading && <SkeletonCard height={40} />}
      {!loading && error && (
        <p style={{ color: '#f87171', fontSize: 13 }}>{error} - <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', textDecoration: 'underline' }}>retry</button></p>
      )}
      {!loading && summary && (
        <>
          <p style={{ margin: 0, fontSize: 14, color: '#51C083', lineHeight: 1.6 }}>{summary}</p>
          {generatedAt && (
            <p style={{ margin: '6px 0 0', fontSize: 11, color: '#4a6580' }}>
              Generated {formatTime(generatedAt)}
            </p>
          )}
        </>
      )}
      {rateLimited && (
        <p style={{ margin: '6px 0 0', fontSize: 11, color: '#f59e0b' }}>⏱ {rateLimited}</p>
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
        <span style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Active Jobs</span>
        {!loading && <span style={{ fontSize: 11, color: '#4a6580' }}>({jobs.length})</span>}
        <button onClick={() => void load()} style={{ marginLeft: 'auto', background: 'none', border: 'none', cursor: 'pointer', color: '#4a6580' }}>
          <RefreshCw size={12} />
        </button>
      </div>

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[1, 2, 3].map(i => <SkeletonCard key={i} height={52} />)}
        </div>
      )}

      {!loading && error && (
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: '#f87171' }}>
          {error} - <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {!loading && !error && jobs.length === 0 && (
        <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', textAlign: 'center', color: '#4a6580', fontSize: 13 }}>
          No active jobs
        </div>
      )}

      {!loading && !error && jobs.length > 0 && (
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#0d1a2a' }}>
                {['Time', 'Address', 'Service', 'Price', 'Status', 'Provider', 'Wait'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#4a6580', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {jobs.map(j => {
                const provider = (j.provider_profiles as { gamertag?: string } | null)?.gamertag ?? 'Unmatched';
                const street = j.address?.split(',')[0] ?? '-';
                return (
                  <tr
                    key={j.id}
                    onClick={() => onRowClick(j.id)}
                    style={{ borderTop: '1px solid #1a2f45', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#0d1a2a')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#4a6580', whiteSpace: 'nowrap' }}>{formatTime(j.created_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#e2e8f0', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8' }}>{formatService(j.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{formatCurrency(j.price)}</td>
                    <td style={{ padding: '10px 12px' }}><StatusPill status={j.status} /></td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: provider === 'Unmatched' ? '#4a6580' : '#94a3b8', fontStyle: provider === 'Unmatched' ? 'italic' : 'normal' }}>{provider}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#4a6580', whiteSpace: 'nowrap' }}>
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
        <span style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Completed Today</span>
        {!loading && <span style={{ fontSize: 11, color: '#4a6580' }}>({completed.length})</span>}
      </div>

      {loading && <SkeletonCard height={52} />}
      {!loading && error && <p style={{ color: '#f87171', fontSize: 13 }}>{error}</p>}
      {!loading && !error && completed.length === 0 && (
        <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px', textAlign: 'center', color: '#4a6580', fontSize: 13 }}>
          No completed jobs yet today
        </div>
      )}

      {!loading && !error && completed.length > 0 && (
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#0d1a2a' }}>
                {['Completed At', 'Address', 'Service', 'Price', 'Provider', 'Photos', 'Geo'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#4a6580', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {completed.map(b => {
                const provider = (b.provider_profiles as { gamertag?: string } | null)?.gamertag ?? '-';
                const street = b.address?.split(',')[0] ?? '-';
                return (
                  <tr
                    key={b.id}
                    onClick={() => onRowClick(b.id)}
                    style={{ borderTop: '1px solid #1a2f45', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#0d1a2a')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#4a6580', whiteSpace: 'nowrap' }}>{formatTime(b.approved_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#e2e8f0' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8' }}>{formatService(b.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{formatCurrency(b.price)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8' }}>{provider}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <div style={{ display: 'flex', gap: 4 }}>
                        {b.before_photo_url && (
                          <img src={b.before_photo_url} alt="before" style={{ width: 32, height: 24, objectFit: 'cover', borderRadius: 3, border: '1px solid #1a2f45', cursor: 'pointer' }}
                            onClick={e => { e.stopPropagation(); window.open(b.before_photo_url!, '_blank'); }}
                          />
                        )}
                        {b.after_photo_url && (
                          <img src={b.after_photo_url} alt="after" style={{ width: 32, height: 24, objectFit: 'cover', borderRadius: 3, border: '1px solid #1a2f45', cursor: 'pointer' }}
                            onClick={e => { e.stopPropagation(); window.open(b.after_photo_url!, '_blank'); }}
                          />
                        )}
                        {!b.before_photo_url && !b.after_photo_url && <span style={{ fontSize: 11, color: '#4a6580' }}>-</span>}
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
    created: '#94a3b8',
    completed: '#51C083',
    charged: '#60a5fa',
    cancelled: '#f87171',
  };

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 280px', gap: 20 }}>
      {/* Event stream */}
      <div>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>Today's Event Stream</p>
        {loading && <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>{[1,2,3,4,5].map(i => <SkeletonCard key={i} height={40} />)}</div>}
        {error && <p style={{ color: '#f87171', fontSize: 13 }}>{error}</p>}
        {!loading && !error && (data?.events ?? []).length === 0 && (
          <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '24px', textAlign: 'center', color: '#4a6580', fontSize: 13 }}>
            No activity today yet
          </div>
        )}
        {!loading && !error && (data?.events ?? []).length > 0 && (
          <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, overflow: 'hidden' }}>
            {(data?.events ?? []).map((ev, i) => (
              <div
                key={i}
                onClick={() => onBookingClick(ev.booking_id)}
                style={{
                  padding: '10px 16px',
                  borderBottom: i < (data?.events.length ?? 0) - 1 ? '1px solid #1a2f45' : 'none',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'flex-start',
                  gap: 12,
                }}
                onMouseEnter={e => (e.currentTarget.style.background = '#0d1a2a')}
                onMouseLeave={e => (e.currentTarget.style.background = '')}
              >
                <span style={{ fontSize: 11, color: '#4a6580', fontFamily: 'monospace', width: 60, flexShrink: 0, paddingTop: 1 }}>
                  [{ev.time}]
                </span>
                <span style={{ fontSize: 13, color: eventTypeColor[ev.type] ?? '#e2e8f0', flex: 1 }}>
                  {ev.message}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Signups sidebar */}
      <div>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>New Signups</p>

        {/* Residents */}
        <div style={{ marginBottom: 16 }}>
          <p style={{ fontSize: 11, color: '#4a6580', marginBottom: 8, fontWeight: 600 }}>
            Residents ({data?.newResidents.length ?? 0})
          </p>
          {(data?.newResidents ?? []).map(r => (
            <div key={r.id} style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 6, padding: '8px 12px', marginBottom: 6 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{r.first_name ?? 'Unknown'}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#4a6580' }}>
                ZIP {r.zip ?? '-'} · {r.stripe_customer_id ? '💳 CC on file' : 'No CC'} · {formatTime(r.created_at)}
              </p>
            </div>
          ))}
          {!loading && (data?.newResidents ?? []).length === 0 && (
            <p style={{ fontSize: 12, color: '#4a6580' }}>None today</p>
          )}
        </div>

        {/* Providers */}
        <div>
          <p style={{ fontSize: 11, color: '#4a6580', marginBottom: 8, fontWeight: 600 }}>
            Providers ({data?.newProviders.length ?? 0})
          </p>
          {(data?.newProviders ?? []).map(p => (
            <div key={p.id} style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 6, padding: '8px 12px', marginBottom: 6 }}>
              <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{p.gamertag ?? 'Unknown'}</p>
              <p style={{ margin: '2px 0 0', fontSize: 11, color: '#4a6580' }}>
                ZIP {p.zip ?? '-'} · {p.stripe_onboarded ? '✅ Stripe' : '⏳ Stripe pending'} · {formatTime(p.created_at)}
              </p>
            </div>
          ))}
          {!loading && (data?.newProviders ?? []).length === 0 && (
            <p style={{ fontSize: 12, color: '#4a6580' }}>None today</p>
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

  function Sparkline({ dataKey, label, color = '#51C083', format = 'number' }: {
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
      <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '14px 16px' }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>{label}</p>
        <p style={{ fontSize: 22, fontWeight: 800, color: '#e2e8f0', margin: '0 0 10px' }}>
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
                contentStyle={{ fontSize: 11, borderRadius: 6, background: '#0d1a2a', border: '1px solid #1a2f45', color: '#e2e8f0' }}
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
          { label: 'MTD GMV', value: s ? formatCurrency(s.mtdGmv) : '-' },
          { label: 'MTD Take', value: s ? formatCurrency(s.mtdTake) : '-' },
          { label: 'Avg Time to Match', value: s?.avgTimeToMatch != null ? `${s.avgTimeToMatch}m` : 'N/A' },
          { label: 'Cancel Rate', value: s ? `${s.cancelRate}%` : '-' },
          { label: 'Dispute Rate', value: s ? `${s.disputeRate}%` : '-' },
        ].map(item => (
          <div key={item.label} style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '12px 14px' }}>
            <p style={{ fontSize: 10, color: '#4a6580', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.08em', margin: '0 0 4px' }}>{item.label}</p>
            <p style={{ fontSize: 18, fontWeight: 800, color: '#e2e8f0', margin: 0 }}>{loading ? '-' : item.value}</p>
          </div>
        ))}
      </div>

      {error && <p style={{ color: '#f87171', fontSize: 13 }}>{error}</p>}

      {/* Sparklines grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
        <Sparkline dataKey="bookings" label="Bookings / Day" color="#60a5fa" />
        <Sparkline dataKey="gmv" label="GMV / Day" color="#51C083" format="currency" />
        <Sparkline dataKey="take" label="GoH Take / Day" color="#51C083" format="currency" />
        <Sparkline dataKey="matchRate" label="Match Rate %" color="#60a5fa" format="percent" />
        <Sparkline dataKey="completionRate" label="Completion Rate %" color="#a78bfa" format="percent" />
        <Sparkline dataKey="newSignups" label="New Signups / Day" color="#f59e0b" />
      </div>

      {/* Cancellation breakdown */}
      <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
        <p style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Cancellations / Day</p>
        <p style={{ fontSize: 11, color: '#4a6580', marginBottom: 10 }}>
          Breakdown by initiator coming - requires initiator column. Showing total cancelled per day.
        </p>
        {!loading && data && (
          <ResponsiveContainer width="100%" height={80}>
            <BarChart data={data.days} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
              <XAxis dataKey="date" hide />
              <YAxis hide />
              <Tooltip contentStyle={{ fontSize: 11, borderRadius: 6, background: '#0d1a2a', border: '1px solid #1a2f45', color: '#e2e8f0' }} />
              <Bar dataKey="cancelled" fill="#ef4444" radius={[2, 2, 0, 0]} maxBarSize={16} name="Cancelled" />
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </div>
  );
}

// ─── Main PulseTab ────────────────────────────────────────────────────────────

export function PulseTab({ serviceFilter: _serviceFilter = 'all' }: { serviceFilter?: string }) {
  const [lens, setLens] = useState<Lens>('now');
  const [selectedBookingId, setSelectedBookingId] = useState<string | null>(null);

  function LensToggle() {
    const opts: { key: Lens; label: string }[] = [
      { key: 'now', label: 'Now' },
      { key: 'today', label: 'Today' },
      { key: 'trend', label: 'Trend' },
    ];
    return (
      <div style={{ display: 'inline-flex', background: '#0d1a2a', borderRadius: 8, padding: 3, gap: 2, marginBottom: 20 }}>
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
              background: lens === o.key ? '#111f30' : 'transparent',
              color: lens === o.key ? '#e2e8f0' : '#4a6580',
              boxShadow: lens === o.key ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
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
      <MapSection />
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