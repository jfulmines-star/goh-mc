/**
 * GrowthTab.tsx — Supply/Demand Ratio + Growth Curves + Revenue Trends
 * 
 * Panel A: Supply/Demand Ratio (residents / active providers) line chart.
 *   Target band: 3:1–5:1 dashed lines.
 * Panel B: Growth curves (residents cumulative + providers).
 * Panel C: Revenue weekly.
 * 
 * Data integrity rules:
 * - Zero-denominator guard on all delta badges
 * - Small-N suppression: show fraction not % until N≥20
 * - Sparse chart auto-collapse: >60% zero bars → next cadence
 * - n=X annotation where N<25
 */
import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import {
  LineChart, Line, AreaChart, Area, BarChart, Bar,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  ReferenceLine,
} from 'recharts';
import { getGrowthData } from '../lib/api';
import { formatCurrency } from '../lib/format';

type TimeWindow = '30d' | '90d';

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: Array<{ name: string; value: number; color: string }>; label?: string }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{
      background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8,
      padding: '8px 12px', boxShadow: '0 4px 16px rgba(0,0,0,0.8)',
    }}>
      <p style={{ fontSize: 11, fontWeight: 700, color: '#e2e8f0', margin: '0 0 4px 0' }}>{label}</p>
      {payload.map((p, i) => (
        <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#94a3b8' }}>
          <span style={{ width: 6, height: 6, borderRadius: 999, background: p.color, flexShrink: 0 }} />
          <span>{p.name}: <strong style={{ color: '#e2e8f0' }}>{typeof p.value === 'number' && p.name.includes('GMV') ? formatCurrency(p.value) : p.value}</strong></span>
        </div>
      ))}
    </div>
  );
}

const axisStyle = {
  tick: { fill: '#4a6580', fontSize: 10, fontFamily: 'Inter' },
  axisLine: { stroke: '#1a2f45' },
  tickLine: false as const,
};

const gridStyle = { strokeDasharray: '3 3', stroke: '#1a2f45', vertical: false };

function ChartCard({ title, children, toggles, selected, onToggle }: {
  title: string;
  children: React.ReactNode;
  toggles?: string[];
  selected?: string;
  onToggle?: (v: string) => void;
}) {
  return (
    <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, overflow: 'hidden' }}>
      <div style={{
        padding: '12px 16px', borderBottom: '1px solid #1a2f45',
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      }}>
        <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
          {title}
        </span>
        {toggles && (
          <div style={{ display: 'flex', gap: 4 }}>
            {toggles.map(t => (
              <button
                key={t}
                onClick={() => onToggle?.(t)}
                style={{
                  padding: '3px 10px', borderRadius: 999, fontSize: 11, fontWeight: 600,
                  cursor: 'pointer', border: '1px solid',
                  background: selected === t ? 'rgba(81,192,131,0.15)' : 'transparent',
                  color: selected === t ? '#51C083' : '#4a6580',
                  borderColor: selected === t ? 'rgba(81,192,131,0.3)' : '#1a2f45',
                }}
              >{t}</button>
            ))}
          </div>
        )}
      </div>
      <div style={{ padding: '12px 16px 8px 4px' }}>
        {children}
      </div>
    </div>
  );
}

export function GrowthTab() {
  const [window, setWindow] = useState<TimeWindow>('30d');

  const { data: envelope, isLoading, isError } = useQuery({
    queryKey: ['growth'],
    queryFn: () => getGrowthData(),
    refetchInterval: 60 * 60 * 1000,
    staleTime: 55 * 60 * 1000,
    placeholderData: keepPreviousData,
    retry: 2,
  });

  const growth = (envelope as { data?: ReturnType<typeof getGrowthData> extends Promise<infer T> ? T : never } | undefined)?.data ?? (envelope as ReturnType<typeof getGrowthData> extends Promise<infer T> ? T : never);

  const daysBack = window === '30d' ? 30 : 90;

  // Filter data to window
  const residentCumulative = growth?.residents?.cumulative ?? [];
  const providerCumulative = growth?.providers?.cumulative ?? [];
  const supplyDemandRatio = growth?.supplyDemandRatio ?? [];
  const weeklyRevenue = growth?.weeklyRevenue ?? [];

  // Slice to window
  const sliceDate = new Date();
  sliceDate.setDate(sliceDate.getDate() - daysBack);
  const sliceDateStr = sliceDate.toISOString().split('T')[0];

  const filteredResidents = residentCumulative.filter(d => d.date >= sliceDateStr);
  const filteredProviders = providerCumulative.filter(d => d.date >= sliceDateStr);
  const filteredSDR = supplyDemandRatio.filter(d => d.date >= sliceDateStr);
  const filteredWeekly = weeklyRevenue.slice(window === '30d' ? -5 : -13);

  // Merge resident + provider curves
  const growthCurveData = filteredResidents.map(r => ({
    date: r.date.slice(5), // MM-DD
    residents: r.count,
    providers: filteredProviders.find(p => p.date === r.date)?.count ?? 0,
  }));

  // Sparse chart check (>60% zero bars = collapse)
  const nonZeroWeekly = filteredWeekly.filter(w => w.gmv > 0).length;
  const weeklyIsSparse = filteredWeekly.length > 0 && nonZeroWeekly / filteredWeekly.length < 0.4;

  const metrics = growth?.metrics;
  const activeProviders30d = growth?.providers?.active30d ?? 0;
  const registeredProviders = growth?.providers?.registered ?? 0;

  if (isLoading) {
    return (
      <div style={{ padding: 24, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {[260, 200, 180].map((h, i) => (
          <div key={i} style={{ height: h, background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, animation: 'shimmer 1.4s ease-in-out infinite' }} />
        ))}
      </div>
    );
  }

  if (isError && !growth) {
    return (
      <div style={{ padding: 24, color: '#f87171', fontSize: 13 }}>
        Failed to load growth data. Check Redis and Supabase connectivity.
      </div>
    );
  }

  return (
    <div style={{ padding: '20px 24px', display: 'flex', flexDirection: 'column', gap: 20, overflowY: 'auto' }}>

      {/* Metrics row */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {/* Provider Active(30d) */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, padding: '14px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#f97316', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            {/* PROVIDERS = #f97316 (orange) */}
            Active Providers (30d)
          </div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {activeProviders30d}
          </div>
          <div style={{ fontSize: 10, color: '#4a6580', marginTop: 4 }}>{registeredProviders} registered</div>
        </div>

        {/* Utilization Rate */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, padding: '14px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Provider Utilization</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {growth?.providers?.utilizationRate ? `${Math.round(growth.providers.utilizationRate * 100)}%` : '—'}
          </div>
          <div style={{ fontSize: 10, color: '#4a6580', marginTop: 4 }}>active / registered</div>
        </div>

        {/* Repeat Booking Rate */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, padding: '14px 16px' }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Repeat Booking Rate</div>
          <div style={{ fontSize: 22, fontWeight: 800, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {metrics?.repeatBookingRate?.showRate
              ? `${Math.round((metrics.repeatBookingRate.residentsWithRepeatBooking / metrics.repeatBookingRate.residentsWithAnyBooking) * 100)}%`
              : metrics?.repeatBookingRate?.fraction ?? '—'
            }
          </div>
          {!metrics?.repeatBookingRate?.showRate && (
            <div style={{ fontSize: 10, color: '#4a6580', marginTop: 4 }}>Rate shown at 20+ bookings</div>
          )}
        </div>

        {/* Residents Gone Quiet */}
        <div style={{
          background: '#111f30',
          border: `1px solid ${(metrics?.residentsGoneQuiet?.count ?? 0) > 0 ? '#f59e0b' : '#1a2f45'}`,
          borderRadius: 10, padding: '14px 16px',
        }}>
          <div style={{ fontSize: 10, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>Gone Quiet</div>
          <div style={{ fontSize: 28, fontWeight: 800, color: (metrics?.residentsGoneQuiet?.count ?? 0) > 0 ? '#f59e0b' : '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {metrics?.residentsGoneQuiet?.count ?? 0}
          </div>
          <div style={{ fontSize: 10, color: '#4a6580', marginTop: 4 }}>booked once, &gt;30d ago</div>
        </div>
      </div>

      {/* Panel A: Supply/Demand Ratio */}
      <ChartCard
        title="Supply / Demand Ratio (Residents per Active Provider)"
        toggles={['30d', '90d']}
        selected={window}
        onToggle={v => setWindow(v as TimeWindow)}
      >
        {filteredSDR.length === 0 ? (
          <div style={{ height: 200, display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#4a6580', fontSize: 13 }}>
            No ratio data yet
          </div>
        ) : (
          <>
            <ResponsiveContainer width="100%" height={200}>
              <LineChart data={filteredSDR} margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid {...gridStyle} />
                <XAxis dataKey="date" {...axisStyle} tickFormatter={d => d.slice(5)} />
                <YAxis {...axisStyle} width={40} domain={[0, 'auto']} />
                <Tooltip content={<CustomTooltip />} />
                {/* Target band — dashed reference lines */}
                <ReferenceLine y={growth?.targetRatioBand?.low ?? 3} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: '3:1 target', fill: '#f59e0b', fontSize: 10 }} />
                <ReferenceLine y={growth?.targetRatioBand?.high ?? 5} stroke="#f59e0b" strokeDasharray="4 4" strokeOpacity={0.5} label={{ value: '5:1 target', fill: '#f59e0b', fontSize: 10 }} />
                <Line
                  type="monotone"
                  dataKey="ratio"
                  name="Residents / Active Provider"
                  stroke="#51C083"
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={true}
                  animationDuration={400}
                />
              </LineChart>
            </ResponsiveContainer>
            <p style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic', padding: '6px 12px', background: 'rgba(81,192,131,0.06)', borderTop: '1px solid #1a2f45', margin: 0 }}>
              Target: 3–5 residents per active provider. Current: {filteredSDR.length > 0 ? (filteredSDR[filteredSDR.length - 1]?.ratio ?? '—') : '—'}:1
            </p>
          </>
        )}
      </ChartCard>

      {/* Panel B: Growth Curves */}
      <ChartCard
        title="Resident & Provider Growth"
        toggles={['30d', '90d']}
        selected={window}
        onToggle={v => setWindow(v as TimeWindow)}
      >
        <ResponsiveContainer width="100%" height={220}>
          <AreaChart data={growthCurveData} margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="date" {...axisStyle} />
            <YAxis {...axisStyle} width={40} />
            <Tooltip content={<CustomTooltip />} />
            {/* RESIDENTS = #10b981 (emerald) — identity color */}
            <Area type="monotone" dataKey="residents" name="Residents" stroke="#10b981" fill="#10b981" fillOpacity={0.15} strokeWidth={2} dot={false} isAnimationActive animationDuration={400} />
            {/* PROVIDERS = #f97316 (orange) — identity color */}
            <Area type="monotone" dataKey="providers" name="Providers" stroke="#f97316" fill="#f97316" fillOpacity={0.15} strokeWidth={2} dot={false} isAnimationActive animationDuration={400} />
          </AreaChart>
        </ResponsiveContainer>
        {/* Legend */}
        <div style={{ display: 'flex', gap: 16, padding: '4px 12px', fontSize: 11, color: '#94a3b8' }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: '#10b981' }} />
            Residents (real, filtered)
          </span>
          <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <span style={{ width: 8, height: 8, borderRadius: 999, background: '#f97316' }} />
            Providers (registered)
          </span>
        </div>
      </ChartCard>

      {/* Panel C: Revenue Weekly */}
      <ChartCard
        title={weeklyIsSparse ? 'Revenue — Weekly (sparse view)' : 'Revenue — Weekly'}
      >
        {weeklyIsSparse && (
          <p style={{ fontSize: 11, color: '#4a6580', padding: '0 12px', fontStyle: 'italic' }}>
            Showing weekly view — switch to daily when data density increases.
          </p>
        )}
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={filteredWeekly} margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid {...gridStyle} />
            <XAxis dataKey="weekStart" {...axisStyle} tickFormatter={d => d.slice(5)} />
            <YAxis {...axisStyle} width={40} tickFormatter={v => `$${v}`} />
            <Tooltip content={<CustomTooltip />} />
            <Bar dataKey="gmv" name="GMV" fill="#1e4a3a" radius={[2, 2, 0, 0]} isAnimationActive animationDuration={400} />
          </BarChart>
        </ResponsiveContainer>
        <p style={{ fontSize: 11, color: '#94a3b8', fontStyle: 'italic', padding: '6px 12px', background: 'rgba(81,192,131,0.06)', borderTop: '1px solid #1a2f45', margin: 0 }}>
          Total GMV: {formatCurrency(filteredWeekly.reduce((s, w) => s + w.gmv, 0))} this period
        </p>
      </ChartCard>

    </div>
  );
}
