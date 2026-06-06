import { useState, useEffect } from 'react';
import { getPostHog } from '../lib/api';
import { SkeletonCard } from '../components/SkeletonRow';

import type { AnalyticsData } from '../types/mc';
type PostHogData = AnalyticsData & {
  projectName?: string;
  today?: { sessions: number; uniqueUsers: number };
  retentionNote?: string;
};

const EVENT_LABELS: Record<string, string> = {
  signup_complete: 'Signup Complete',
  booking_created: 'Booking Created',
  photo_submitted: 'Photo Submitted',
  job_completed: 'Job Completed',
};

export function PostHogTab() {
  const [data, setData] = useState<PostHogData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    getPostHog()
      .then(d => setData(d))
      .catch(e => setError(e instanceof Error ? e.message : 'Failed'))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div style={{ padding: '24px', maxWidth: 800 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>PostHog Analytics</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          <SkeletonCard height={80} />
          <SkeletonCard height={200} />
          <SkeletonCard height={120} />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ padding: '24px', maxWidth: 800 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>PostHog Analytics</h2>
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '16px', fontSize: 13, color: '#f87171' }}>
          {error}
        </div>
      </div>
    );
  }

  if (!data?.available) {
    return (
      <div style={{ padding: '24px', maxWidth: 800 }}>
        <h2 style={{ margin: '0 0 20px', fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>PostHog Analytics</h2>
        <div style={{ background: '#2a1a08', border: '1px solid #78350f', borderRadius: 8, padding: '20px', fontSize: 13, color: '#fbbf24' }}>
          <strong>PostHog data unavailable</strong>
          {data?.message && <p style={{ margin: '8px 0 0' }}>{data.message}</p>}
          <p style={{ margin: '8px 0 0', fontSize: 12, color: '#d97706' }}>Check POSTHOG_API_KEY env var in Vercel.</p>
        </div>
      </div>
    );
  }

  const funnel = data.funnel ?? [];
  const maxFunnelCount = Math.max(...funnel.map(f => f.count), 1);

  return (
    <div style={{ padding: '24px', maxWidth: 800 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>PostHog Analytics</h2>
        {data.projectName && (
          <span style={{ fontSize: 12, color: '#4a6580', background: '#0d1a2a', border: '1px solid #1a2f45', padding: '3px 8px', borderRadius: 999 }}>
            {data.projectName}
          </span>
        )}
      </div>

      {/* Today stats */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 20 }}>
        <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Sessions Today</p>
          <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color: '#e2e8f0' }}>{data.today?.sessions ?? 0}</p>
        </div>
        <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
          <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Unique Users Today</p>
          <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color: '#e2e8f0' }}>{data.today?.uniqueUsers ?? 0}</p>
        </div>
      </div>

      {/* Web vs App split */}
      {data.webVsApp ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 12, marginBottom: 20 }}>
          <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
            <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Web Sessions</p>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color: '#e2e8f0' }}>
              {data.webVsApp.web > 0 ? data.webVsApp.web.toLocaleString() : '—'}
            </p>
            {data.webVsApp.web === 0 && (
              <p style={{ margin: '4px 0 0', fontSize: 11, color: '#4a6580', fontStyle: 'italic' }}>Requires $lib property in PostHog events</p>
            )}
          </div>
          <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
            <p style={{ margin: '0 0 4px', fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>App Sessions</p>
            <p style={{ margin: 0, fontSize: 28, fontWeight: 900, color: '#e2e8f0' }}>
              {data.webVsApp.app > 0 ? data.webVsApp.app.toLocaleString() : '—'}
            </p>
            {data.webVsApp.app === 0 && (
              <p style={{ margin: '4px 0 0', fontSize: 11, color: '#4a6580', fontStyle: 'italic' }}>Requires $lib property in PostHog events</p>
            )}
          </div>
        </div>
      ) : null}

      {/* Event counts */}
      <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px', marginBottom: 20 }}>
        <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Event Counts Today</p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
          {Object.entries(data.eventCounts ?? {}).map(([key, count]) => (
            <div key={key} style={{ textAlign: 'center' }}>
              <p style={{ margin: '0 0 4px', fontSize: 20, fontWeight: 900, color: '#51C083' }}>{count}</p>
              <p style={{ margin: 0, fontSize: 11, color: '#4a6580' }}>{EVENT_LABELS[key] ?? key}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Funnel */}
      <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px', marginBottom: 20 }}>
        <p style={{ margin: '0 0 14px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Conversion Funnel</p>
        {funnel.map((step, i) => {
          const barW = maxFunnelCount > 0 ? (step.count / maxFunnelCount) * 100 : 0;
          return (
            <div key={step.step} style={{ marginBottom: i < funnel.length - 1 ? 12 : 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                <span style={{ fontSize: 13, color: '#94a3b8', fontWeight: 500 }}>{EVENT_LABELS[step.step] ?? step.step}</span>
                <span style={{ fontSize: 13, fontWeight: 700, color: '#e2e8f0' }}>
                  {step.count}
                  {i > 0 && (
                    <span style={{ fontSize: 11, color: '#51C083', marginLeft: 6 }}>({step.conversionPct}% from prev)</span>
                  )}
                </span>
              </div>
              <div style={{ background: '#1a2f45', borderRadius: 4, height: 8, overflow: 'hidden' }}>
                <div style={{ width: `${barW}%`, height: '100%', background: '#51C083', borderRadius: 4, transition: 'width 0.5s ease' }} />
              </div>
            </div>
          );
        })}
      </div>

      {/* Retention note */}
      {data.retentionNote && (
        <p style={{ fontSize: 12, color: '#4a6580', fontStyle: 'italic' }}>ℹ️ {data.retentionNote}</p>
      )}
    </div>
  );
}
