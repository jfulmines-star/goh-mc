import { useState, useEffect } from 'react';
import { RefreshCw } from 'lucide-react';

export interface HiveJob {
  id: string;
  name: string;
  specialist: string;
  status: 'queued' | 'critic' | 'approved' | 'running' | 'verifying' | 'done' | 'failed';
  startedAt?: string;
  completedAt?: string;
  criticVerdict?: 'APPROVE' | 'REVISE' | 'REJECT';
}

const SEED_JOBS: HiveJob[] = [
  { id: '1', name: 'MC v2 Dashboard', specialist: 'goh-mc', status: 'running', startedAt: new Date().toISOString(), criticVerdict: 'APPROVE' },
  { id: '2', name: 'P0-005 Gamertag Audit', specialist: 'goh-frontend', status: 'done', completedAt: new Date(Date.now() - 3600000).toISOString(), criticVerdict: 'APPROVE' },
  { id: '3', name: 'P0-006 API Auth Audit', specialist: 'goh-frontend', status: 'done', completedAt: new Date(Date.now() - 7200000).toISOString(), criticVerdict: 'APPROVE' },
  { id: '4', name: 'iOS Sprint 3 — TestFlight', specialist: 'goh-native', status: 'queued' },
  { id: '5', name: 'Scout Push Notifications', specialist: 'goh-native', status: 'queued' },
];

type StatusKey = HiveJob['status'];

const STATUS_STYLES: Record<StatusKey, { text: string; bg: string }> = {
  queued:    { text: '#4a6580',  bg: '#0d1a2a' },
  critic:    { text: '#a78bfa',  bg: 'rgba(167,139,250,0.1)' },
  approved:  { text: '#60a5fa',  bg: 'rgba(96,165,250,0.1)' },
  running:   { text: '#fbbf24',  bg: 'rgba(251,191,36,0.1)' },
  verifying: { text: '#22d3ee',  bg: 'rgba(34,211,238,0.1)' },
  done:      { text: '#4ade80',  bg: 'rgba(74,222,128,0.1)' },
  failed:    { text: '#f87171',  bg: 'rgba(248,113,113,0.1)' },
};

function StatusPill({ status }: { status: StatusKey }) {
  const s = STATUS_STYLES[status] ?? STATUS_STYLES.queued;
  const isRunning = status === 'running';
  return (
    <span style={{
      display: 'inline-block',
      fontSize: 10,
      fontWeight: 700,
      color: s.text,
      background: s.bg,
      padding: '2px 8px',
      borderRadius: 999,
      textTransform: 'uppercase',
      letterSpacing: '0.05em',
      animation: isRunning ? 'hive-pulse 1.4s ease-in-out infinite' : 'none',
    }}>
      {status}
    </span>
  );
}

function VerdictBadge({ verdict }: { verdict?: 'APPROVE' | 'REVISE' | 'REJECT' }) {
  if (!verdict) return <span style={{ color: '#4a6580', fontSize: 12 }}>—</span>;
  const colors: Record<string, { text: string; bg: string }> = {
    APPROVE: { text: '#4ade80', bg: 'rgba(74,222,128,0.1)' },
    REVISE:  { text: '#fbbf24', bg: 'rgba(251,191,36,0.1)' },
    REJECT:  { text: '#f87171', bg: 'rgba(248,113,113,0.1)' },
  };
  const c = colors[verdict] ?? colors.APPROVE;
  return (
    <span style={{
      fontSize: 10,
      fontWeight: 700,
      color: c.text,
      background: c.bg,
      padding: '2px 7px',
      borderRadius: 999,
      textTransform: 'uppercase',
    }}>
      {verdict}
    </span>
  );
}

function formatJobTime(job: HiveJob): string {
  const ts = job.completedAt ?? job.startedAt;
  if (!ts) return '—';
  try {
    return new Date(ts).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
  } catch {
    return '—';
  }
}

export function AgenticHive() {
  const [jobs, setJobs] = useState<HiveJob[]>(SEED_JOBS);
  const [loading, setLoading] = useState(false);

  async function fetchJobs() {
    setLoading(true);
    try {
      const token = sessionStorage.getItem('goh_mc_token');
      const res = await fetch('/api/mc/hive-jobs', {
        credentials: 'include',
        headers: token ? { 'X-MC-Token': token } : {},
      });
      if (res.ok) {
        const data = await res.json() as { jobs: HiveJob[] };
        if (data.jobs?.length) setJobs(data.jobs);
      }
      // On non-ok (e.g., 401 on preview), keep seed data
    } catch {
      // Network error — keep seed data
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { void fetchJobs(); }, []);

  return (
    <>
      <style>{`
        @keyframes hive-pulse {
          0%, 100% { opacity: 1; }
          50%       { opacity: 0.4; }
        }
      `}</style>
      <div style={{
        background: '#111f30',
        border: '1px solid #1a2f45',
        borderRadius: 8,
        overflow: 'hidden',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '14px 16px',
          borderBottom: '1px solid #1a2f45',
          background: '#0d1a2a',
        }}>
          <span style={{ fontSize: 16, color: '#60a5fa' }}>◈</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: '#e2e8f0' }}>Agentic Hive</span>
          <span style={{ fontSize: 11, color: '#4a6580', marginLeft: 2 }}>Kit V2 Workflow</span>
          <button
            onClick={() => void fetchJobs()}
            disabled={loading}
            style={{
              marginLeft: 'auto',
              background: 'none',
              border: '1px solid #1a2f45',
              borderRadius: 6,
              padding: '4px 10px',
              cursor: 'pointer',
              color: '#4a6580',
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
            }}
          >
            <RefreshCw size={10} />
            Refresh
          </button>
        </div>

        {/* Table */}
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#0d1a2a' }}>
              {['Task', 'Specialist', 'Status', 'Critic', 'Time'].map(h => (
                <th key={h} style={{
                  padding: '8px 14px',
                  fontSize: 10,
                  fontWeight: 700,
                  color: '#4a6580',
                  textAlign: 'left',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                  whiteSpace: 'nowrap',
                }}>
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jobs.map((job, i) => (
              <tr
                key={job.id}
                style={{ borderTop: i === 0 ? 'none' : '1px solid #1a2f45' }}
              >
                <td style={{ padding: '10px 14px', fontSize: 13, color: '#e2e8f0', fontWeight: 600 }}>
                  {job.name}
                </td>
                <td style={{ padding: '10px 14px', fontSize: 11, color: '#4a6580', fontFamily: 'monospace' }}>
                  {job.specialist}
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <StatusPill status={job.status} />
                </td>
                <td style={{ padding: '10px 14px' }}>
                  <VerdictBadge verdict={job.criticVerdict} />
                </td>
                <td style={{ padding: '10px 14px', fontSize: 11, color: '#4a6580', whiteSpace: 'nowrap' }}>
                  {job.completedAt ? (
                    <span title={`Completed: ${job.completedAt}`}>{formatJobTime(job)}</span>
                  ) : job.startedAt ? (
                    <span title={`Started: ${job.startedAt}`}>{formatJobTime(job)}</span>
                  ) : (
                    '—'
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
