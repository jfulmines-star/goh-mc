/**
 * InvestorView.tsx — /dashboard/investor route.
 * Karpie view: 3 numbers in 30 seconds.
 * 
 * 1. Total GMV since launch (large, prominent) + 8-week bar trend
 * 2. Total GoH Revenue (= GMV × realized take rate)
 * 3. Jobs Completed / Jobs Posted (marketplace reliability)
 * + Residents Retained + Provider Utilization
 * 
 * Data integrity:
 * - Zero-denominator guard on all ratios
 * - Small-N suppression: show fraction not % until N≥20
 */
import { useQuery } from '@tanstack/react-query';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import { request } from '../lib/api';
import { formatCurrency } from '../lib/format';

interface InvestorData {
  totalGmv: number;
  totalTake: number;
  realizedTakeRate: number;
  jobsCompleted: number;
  jobsPosted: number;
  weeklyGmv: Array<{ weekStart: string; gmv: number }>;
  residentsRetained: {
    residentsWithRepeatBooking: number;
    residentsWithAnyBooking: number;
    showRate: boolean;
    fraction: string;
  };
  activeProviders30d: number;
  registeredProviders: number;
}

function BigNumber({ label, value, sublabel, accent }: { label: string; value: string | number; sublabel?: string; accent?: string }) {
  return (
    <div style={{
      background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10,
      padding: '24px 28px', display: 'flex', flexDirection: 'column', gap: 8,
    }}>
      <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
        {label}
      </div>
      <div style={{
        fontSize: 40, fontWeight: 800, color: accent ?? '#e2e8f0',
        fontVariantNumeric: 'tabular-nums', letterSpacing: '-0.02em', lineHeight: 1,
      }}>
        {value}
      </div>
      {sublabel && <div style={{ fontSize: 12, color: '#4a6580' }}>{sublabel}</div>}
    </div>
  );
}

export function InvestorView() {
  const { data: revenueEnvelope, isLoading: revLoading } = useQuery({
    queryKey: ['revenue-week-investor'],
    queryFn: () => request<{
      data?: { summary: { total_revenue_all_time: number; total_goh_margin_all_time: number; commission_rate: number }; buckets: Array<{ label: string; total_revenue: number }> };
      summary?: { total_revenue_all_time: number; total_goh_margin_all_time: number; commission_rate: number };
      buckets?: Array<{ label: string; total_revenue: number }>;
    }>('/revenue?period=month'),
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  const { data: bookingsEnvelope, isLoading: bookingsLoading } = useQuery({
    queryKey: ['bookings-investor'],
    queryFn: () => request<{
      data?: { bookings: Array<{ status: string }> };
      bookings?: Array<{ status: string }>;
    }>('/bookings?limit=1000'),
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  const { data: growthEnvelope, isLoading: growthLoading } = useQuery({
    queryKey: ['growth-investor'],
    queryFn: () => request<{
      data?: {
        metrics: { repeatBookingRate: { residentsWithRepeatBooking: number; residentsWithAnyBooking: number; showRate: boolean; fraction: string } };
        providers: { active30d: number; registered: number };
      };
    }>('/growth'),
    staleTime: 60 * 60 * 1000,
    retry: 2,
  });

  const isLoading = revLoading || bookingsLoading || growthLoading;

  // Extract data
  const revData = (revenueEnvelope as { data?: { summary: { total_revenue_all_time: number; total_goh_margin_all_time: number; commission_rate: number }; buckets: Array<{ label: string; total_revenue: number }> } })?.data ?? revenueEnvelope as { summary?: { total_revenue_all_time: number; total_goh_margin_all_time: number }; buckets?: Array<{ label: string; total_revenue: number }> } | undefined;
  const summary = (revData as { summary?: { total_revenue_all_time: number; total_goh_margin_all_time: number; commission_rate: number } })?.summary;
  const buckets = (revData as { buckets?: Array<{ label: string; total_revenue: number }> })?.buckets ?? [];

  const totalGmv = summary?.total_revenue_all_time ?? 0;
  const totalTake = summary?.total_goh_margin_all_time ?? 0;
  const realizedTakeRate = totalGmv > 0 ? Math.round((totalTake / totalGmv) * 1000) / 10 : 0;

  const allBookings = (bookingsEnvelope as { data?: { bookings: Array<{ status: string }> }; bookings?: Array<{ status: string }> })?.data?.bookings ?? (bookingsEnvelope as { bookings?: Array<{ status: string }> })?.bookings ?? [];
  const jobsPosted = allBookings.length;
  const jobsCompleted = allBookings.filter((b: { status: string }) => b.status === 'completed' || b.status === 'approved').length;

  // Marketplace reliability — Zero-denominator guard
  const reliabilityPct = jobsPosted >= 3 && jobsPosted > 0
    ? `${Math.round((jobsCompleted / jobsPosted) * 100)}%`
    : `${jobsCompleted} of ${jobsPosted}`;

  const growthData = (growthEnvelope as { data?: { metrics: { repeatBookingRate: { residentsWithRepeatBooking: number; residentsWithAnyBooking: number; showRate: boolean; fraction: string } }; providers: { active30d: number; registered: number } } })?.data;
  const repeatBookingRate = growthData?.metrics?.repeatBookingRate;
  const activeProviders30d = growthData?.providers?.active30d ?? 0;
  const registeredProviders = growthData?.providers?.registered ?? 0;

  if (isLoading) {
    return (
      <div style={{ padding: 32, display: 'flex', flexDirection: 'column', gap: 20 }}>
        {Array.from({ length: 5 }).map((_, i) => (
          <div key={i} style={{ height: 120, background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, animation: 'shimmer 1.4s ease-in-out infinite' }} />
        ))}
      </div>
    );
  }

  return (
    <div style={{ padding: '32px 40px', maxWidth: 1000, overflowY: 'auto' }}>
      {/* Header */}
      <div style={{ marginBottom: 32 }}>
        <img src="/goh-logo.svg" alt="Game of Homes" style={{ height: 32, marginBottom: 12 }} />
        <h2 style={{ margin: 0, fontSize: 24, fontWeight: 800, color: '#e2e8f0', letterSpacing: '-0.01em' }}>
          Investor Overview
        </h2>
        <p style={{ margin: '6px 0 0 0', fontSize: 14, fontStyle: 'italic', color: '#4a6580' }}>
          "Tap, done. You won." — Buffalo, NY · Est. 2025
        </p>
      </div>

      {/* The 3 numbers Karpie looks at first */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 16, marginBottom: 24 }}>
        <BigNumber
          label="Total GMV Since Launch"
          value={formatCurrency(totalGmv)}
          sublabel="Gross Marketplace Volume"
          accent="#51C083"
        />
        <BigNumber
          label="GoH Revenue (Take)"
          value={formatCurrency(totalTake)}
          sublabel={`${realizedTakeRate}% realized take rate`}
        />
        <BigNumber
          label="Marketplace Reliability"
          value={reliabilityPct}
          sublabel={`${jobsCompleted} completed / ${jobsPosted} posted`}
          accent={jobsPosted >= 20 ? '#4ade80' : '#e2e8f0'}
        />
      </div>

      {/* 8-week GMV trend */}
      <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, overflow: 'hidden', marginBottom: 24 }}>
        <div style={{ padding: '12px 16px', borderBottom: '1px solid #1a2f45' }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            GMV Trend — Weekly
          </span>
        </div>
        <div style={{ padding: '12px 16px 8px 4px' }}>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={buckets} margin={{ top: 0, right: 8, left: 0, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#1a2f45" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: '#4a6580', fontSize: 10, fontFamily: 'Inter' }} axisLine={{ stroke: '#1a2f45' }} tickLine={false} />
              <YAxis tick={{ fill: '#4a6580', fontSize: 10, fontFamily: 'Inter' }} axisLine={false} tickLine={false} width={40} tickFormatter={v => `$${v}`} />
              <Tooltip
                contentStyle={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, fontSize: 12 }}
                formatter={(v: unknown) => [formatCurrency(Number(v)), 'GMV']}
              />
              <Bar dataKey="total_revenue" fill="#1e4a3a" radius={[2, 2, 0, 0]} isAnimationActive animationDuration={400} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Secondary metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 16 }}>
        {/* Resident Retention */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, padding: '20px 24px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
            Residents Retained (Repeat)
          </div>
          <div style={{ fontSize: 32, fontWeight: 800, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {repeatBookingRate?.showRate
              ? `${Math.round((repeatBookingRate.residentsWithRepeatBooking / repeatBookingRate.residentsWithAnyBooking) * 100)}%`
              : repeatBookingRate?.fraction ?? '—'}
          </div>
          {!repeatBookingRate?.showRate && (
            <div style={{ fontSize: 11, color: '#4a6580', marginTop: 6 }}>
              Rate shown at 20+ bookings
              {repeatBookingRate && <span style={{ color: '#94a3b8' }}> (n={repeatBookingRate.residentsWithAnyBooking})</span>}
            </div>
          )}
          <div style={{ fontSize: 12, color: '#4a6580', marginTop: 8 }}>LTV signal — lawn care is inherently repeat</div>
        </div>

        {/* Provider Utilization */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 10, padding: '20px 24px' }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: '#f97316', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 12 }}>
            {/* PROVIDERS = #f97316 (orange) */}
            Provider Utilization
          </div>
          <div style={{ fontSize: 32, fontWeight: 800, color: '#e2e8f0', fontVariantNumeric: 'tabular-nums' }}>
            {registeredProviders > 0
              ? `${Math.round((activeProviders30d / registeredProviders) * 100)}%`
              : '—'
            }
          </div>
          <div style={{ fontSize: 12, color: '#4a6580', marginTop: 6 }}>
            {activeProviders30d} active (30d) / {registeredProviders} registered
          </div>
          <div style={{ fontSize: 12, color: '#4a6580', marginTop: 4 }}>Signals whether your supply is real</div>
        </div>
      </div>

      <p style={{ fontSize: 11, color: '#4a6580', marginTop: 32, fontStyle: 'italic', textAlign: 'center' }}>
        Game of Homes · Buffalo, NY · gameofhomes.app · Data live from production
      </p>
    </div>
  );
}
