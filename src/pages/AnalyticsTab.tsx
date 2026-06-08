import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Smartphone, Play } from 'lucide-react';
import { getAnalytics } from '../lib/api';
import type { AnalyticsData } from '../types/mc';
import { formatTime } from '../lib/format';
import { SkeletonCard } from '../components/SkeletonRow';

function ComingSoonCard({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div style={{
      background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '32px 24px',
      textAlign: 'center', opacity: 0.7,
    }}>
      <Smartphone size={28} color="#4a6580" style={{ marginBottom: 10 }} />
      <p style={{ margin: '0 0 4px', fontSize: 15, fontWeight: 700, color: '#94a3b8' }}>{title}</p>
      <p style={{ margin: 0, fontSize: 13, color: '#4a6580', fontStyle: 'italic' }}>{subtitle}</p>
    </div>
  );
}

function StatCard({ label, value }: { label: string; value: string | number }) {
  return (
    <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
      <p style={{ margin: '0 0 4px', fontSize: 10, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</p>
      <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#e2e8f0' }}>{value}</p>
    </div>
  );
}

export function AnalyticsTab() {
  const [data, setData] = useState<AnalyticsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (bust = false) => {
    setLoading(true);
    setError(null);
    try {
      const d = await getAnalytics(bust);
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>Analytics</h2>
          {data?.cached_at && (
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#4a6580' }}>Updated {formatTime(data.cached_at)}</p>
          )}
        </div>
        <button
          onClick={() => void load(true)}
          disabled={loading}
          style={{ marginLeft: 'auto', background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '5px 12px', cursor: 'pointer', color: '#94a3b8', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SkeletonCard height={80} />
          <SkeletonCard height={200} />
        </div>
      )}

      {!loading && error && (
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '16px', color: '#f87171', fontSize: 13 }}>
          {error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {/* Mobile stores — Coming Soon (always shown) */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 24 }}>
        <ComingSoonCard
          title="App Store Analytics"
          subtitle="Coming Soon (pending GA)"
        />
        <ComingSoonCard
          title="Google Play Analytics"
          subtitle="Coming Soon (pending verification)"
        />
      </div>

      {!loading && data && !data.available && (
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '24px', marginBottom: 20 }}>
          <p style={{ margin: 0, fontSize: 13, color: '#4a6580', textAlign: 'center' }}>
            {data.message ?? 'PostHog data unavailable'}
          </p>
        </div>
      )}

      {!loading && data && data.available && (
        <>
          {/* Web analytics section */}
          <div style={{ marginBottom: 8 }}>
            <p style={{ fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
              Web Analytics — PostHog
            </p>
          </div>

          {/* DAU / WAU / MAU */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 20 }}>
            <StatCard label="DAU (Today)" value={data.dau?.toLocaleString() ?? '—'} />
            <StatCard label="WAU (7d)" value={data.wau?.toLocaleString() ?? '—'} />
            <StatCard label="MAU (approx)" value={data.mau?.toLocaleString() ?? '—'} />
          </div>

          {/* Event counts */}
          {data.eventCounts && Object.keys(data.eventCounts).length > 0 && (
            <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', marginBottom: 20 }}>
              <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Key Events Today
              </p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(160px, 1fr))', gap: 10 }}>
                {Object.entries(data.eventCounts).map(([event, count]) => (
                  <div key={event} style={{ background: '#0d1a2a', borderRadius: 6, padding: '10px 14px', border: '1px solid #1a2f45' }}>
                    <p style={{ margin: '0 0 2px', fontSize: 10, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase' }}>
                      {event.replace(/_/g, ' ')}
                    </p>
                    <p style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>{count}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Funnel — Tufte: horizontal bars, sorted, no animation, direct labels */}
          {data.funnel && data.funnel.length > 0 && (
            <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', marginBottom: 20 }}>
              <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                Funnel Conversion
              </p>
              {data.funnel.map((step, i) => (
                <div key={step.step} style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: i < data.funnel!.length - 1 ? 10 : 0 }}>
                  {/* Step name + direct labels — no decorative circles */}
                  <span style={{ fontSize: 11, color: '#4a6580', width: 16, textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                      <span style={{ fontSize: 12, color: '#94a3b8' }}>{step.step.replace(/_/g, ' ')}</span>
                      {/* Direct value label — no redundant bar fill label */}
                      <span style={{ fontSize: 12, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>{step.count.toLocaleString()} <span style={{ color: '#4a6580' }}>({step.conversionPct}%)</span></span>
                    </div>
                    {/* No transition animation — static bar */}
                    <div style={{ background: '#1a2f45', borderRadius: 2, height: 4 }}>
                      <div style={{ background: '#51C083', width: `${step.conversionPct}%`, height: '100%', borderRadius: 2 }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Top pages */}
          {data.topPages && data.topPages.length > 0 && (
            <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', marginBottom: 20 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 14 }}>
                <Play size={12} color="#94a3b8" />
                <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Top Pages (7d)</p>
              </div>
              {data.topPages.map((page, i) => (
                <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '6px 0', borderBottom: i < data.topPages!.length - 1 ? '1px solid #1a2f45' : 'none' }}>
                  <span style={{ fontSize: 11, color: '#4a6580', width: 20, textAlign: 'right', flexShrink: 0 }}>{i + 1}</span>
                  <span style={{ fontSize: 12, color: '#94a3b8', flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }} title={page.page}>{page.page}</span>
                  <span style={{ fontSize: 12, color: '#e2e8f0', fontWeight: 600, flexShrink: 0 }}>{page.views.toLocaleString()}</span>
                </div>
              ))}
            </div>
          )}

          {data.dateRange && (
            <p style={{ fontSize: 11, color: '#4a6580' }}>
              Data range: {data.dateRange.from} → {data.dateRange.to}
            </p>
          )}
        </>
      )}
    </div>
  );
}
