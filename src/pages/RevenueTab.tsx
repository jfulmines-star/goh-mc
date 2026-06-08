import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, AlertTriangle } from 'lucide-react';
import { getRevenue } from '../lib/api';
import type { RevenueData, RevenueBucket } from '../types/mc';
import { formatCurrency, formatTime } from '../lib/format';
import { SkeletonCard } from '../components/SkeletonRow';
import {
  BarChart, Bar, XAxis, YAxis, ResponsiveContainer,
} from 'recharts';

type Period = 'day' | 'week' | 'month';

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div style={{
      background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px',
    }}>
      <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</p>
      <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#e2e8f0' }}>{value}</p>
    </div>
  );
}

export function RevenueTab() {
  const [period, setPeriod] = useState<Period>('week');
  const [data, setData] = useState<RevenueData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (p: Period, bust = false) => {
    setLoading(true);
    setError(null);
    try {
      const d = await getRevenue(p, bust);
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(period); }, [period, load]);

  const chartData: Array<RevenueBucket & { name: string }> = (data?.buckets ?? []).map(b => ({
    ...b,
    name: b.label,
  }));

  const summary = data?.summary ?? { total_revenue_all_time: 0, total_payouts_all_time: 0, total_goh_margin_all_time: 0, commission_rate: null, commission_rate_warning: false };
  const commissionWarning = summary.commission_rate_warning;

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>Revenue</h2>
          {data?.cached_at && (
            <p style={{ margin: '2px 0 0', fontSize: 11, color: '#4a6580' }}>Updated {formatTime(data.cached_at)}</p>
          )}
        </div>
        <button
          onClick={() => void load(period, true)}
          disabled={loading}
          style={{ marginLeft: 'auto', background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '5px 12px', cursor: 'pointer', color: '#94a3b8', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {/* Commission warning */}
      {commissionWarning && (
        <div style={{ background: 'rgba(245,158,11,0.1)', border: '1px solid rgba(245,158,11,0.4)', borderRadius: 8, padding: '10px 16px', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8 }}>
          <AlertTriangle size={16} color="#f59e0b" />
          <span style={{ fontSize: 13, color: '#f59e0b' }}>Commission rate not configured — verify GOH_COMMISSION_RATE env var.</span>
        </div>
      )}

      {/* Period toggle */}
      <div style={{ display: 'inline-flex', background: '#0d1a2a', borderRadius: 8, padding: 3, gap: 2, marginBottom: 20 }}>
        {(['day', 'week', 'month'] as Period[]).map(p => (
          <button
            key={p}
            onClick={() => setPeriod(p)}
            style={{
              padding: '6px 18px', borderRadius: 6, border: 'none', cursor: 'pointer', fontSize: 13, fontWeight: 600,
              background: period === p ? '#111f30' : 'transparent',
              color: period === p ? '#e2e8f0' : '#4a6580',
              boxShadow: period === p ? '0 1px 3px rgba(0,0,0,0.3)' : 'none',
              transition: 'all 0.15s',
              textTransform: 'capitalize',
            }}
          >
            {p === 'day' ? 'Last 24h' : p === 'week' ? 'Last 7d' : 'Last 4w'}
          </button>
        ))}
      </div>

      {/* All-time summary cards */}
      {data && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
          <SummaryCard label="Total Revenue All Time" value={formatCurrency(summary.total_revenue_all_time)} />
          <SummaryCard label="Total Payouts All Time" value={formatCurrency(summary.total_payouts_all_time)} />
          <SummaryCard label="Total GoH Margin" value={formatCurrency(summary.total_goh_margin_all_time)} />
        </div>
      )}

      {loading && <SkeletonCard height={300} />}

      {!loading && error && (
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '16px', color: '#f87171', fontSize: 13 }}>
          {error} — <button onClick={() => void load(period)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* Revenue + margin bar chart */}
          <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', marginBottom: 20 }}>
            <p style={{ margin: '0 0 16px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Revenue vs GoH Margin</p>
            {chartData.length === 0 ? (
              <p style={{ color: '#4a6580', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>No revenue data for this period</p>
            ) : (
              <>
                {/* Direct legend labels — no floating Legend component */}
                <div style={{ display: 'flex', gap: 16, marginBottom: 8, fontSize: 11, color: '#94a3b8' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 3, background: '#51C083', display: 'inline-block', borderRadius: 1 }} />
                    Revenue
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 3, background: '#334d66', display: 'inline-block', borderRadius: 1 }} />
                    GoH Margin
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                    {/* Tufte: no CartesianGrid — remove gridlines entirely */}
                    <XAxis dataKey="name" tick={{ fill: '#4a6580', fontSize: 11 }} axisLine={{ stroke: '#1a2f45', strokeWidth: 0.5 }} tickLine={false} />
                    <YAxis tickFormatter={v => `$${v}`} tick={{ fill: '#4a6580', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                    <Bar dataKey="total_revenue" name="Revenue" fill="#51C083" radius={[2, 2, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                    <Bar dataKey="goh_margin" name="GoH Margin" fill="#334d66" radius={[2, 2, 0, 0]} maxBarSize={32} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            )}
          </div>

          {/* Service breakdown */}
          <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px' }}>
            <p style={{ margin: '0 0 16px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Service Breakdown — Lawn Cuts vs Landscaping</p>
            {chartData.length === 0 ? (
              <p style={{ color: '#4a6580', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>No service data for this period</p>
            ) : (
              <>
                {/* Direct legend labels */}
                <div style={{ display: 'flex', gap: 16, marginBottom: 8, fontSize: 11, color: '#94a3b8' }}>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 3, background: '#51C083', display: 'inline-block', borderRadius: 1 }} />
                    Lawn Cuts
                  </span>
                  <span style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
                    <span style={{ width: 10, height: 3, background: '#6b7a8d', display: 'inline-block', borderRadius: 1 }} />
                    Landscaping
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={200}>
                  <BarChart data={chartData} margin={{ top: 16, right: 8, left: 0, bottom: 0 }}>
                    {/* Tufte: no CartesianGrid */}
                    <XAxis dataKey="name" tick={{ fill: '#4a6580', fontSize: 11 }} axisLine={{ stroke: '#1a2f45', strokeWidth: 0.5 }} tickLine={false} />
                    <YAxis tickFormatter={v => `$${v}`} tick={{ fill: '#4a6580', fontSize: 11 }} axisLine={false} tickLine={false} width={48} />
                    <Bar dataKey="lawn_cut_revenue" name="Lawn Cuts" fill="#51C083" radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                    <Bar dataKey="landscaping_revenue" name="Landscaping" fill="#6b7a8d" radius={[2, 2, 0, 0]} maxBarSize={28} isAnimationActive={false} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            )}
          </div>

          <p style={{ marginTop: 8, fontSize: 11, color: '#4a6580' }}>
            Revenue source: <code style={{ background: '#0d1a2a', padding: '1px 4px', borderRadius: 3 }}>{data.revenue_source}</code>
            {summary.commission_rate != null && ` · Commission rate: ${(summary.commission_rate * 100).toFixed(0)}%`}
          </p>
        </>
      )}
    </div>
  );
}
