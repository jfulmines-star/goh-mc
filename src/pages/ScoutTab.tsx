import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Phone, Clock, ChevronRight, X } from 'lucide-react';
import { getScout, getScoutCallThemes } from '../lib/api';
import type { ScoutData, ScoutCall } from '../types/mc';
import { formatTime } from '../lib/format';
import { SkeletonCard } from '../components/SkeletonRow';
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid,
} from 'recharts';

function fmtDuration(seconds: number | null | undefined): string {
  if (seconds == null) return '—';
  if (seconds < 60) return `${seconds}s`;
  return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

function CallDrawer({ call, onClose }: { call: ScoutCall; onClose: () => void }) {
  const [themes, setThemes] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!call.hasTranscript) return;
    setLoading(true);
    getScoutCallThemes(call.id)
      .then(d => {
        setThemes(d.themes);
        setTranscript(d.transcript ?? null);
      })
      .catch(() => {
        setThemes(null);
      })
      .finally(() => setLoading(false));
  }, [call.id, call.hasTranscript]);

  return (
    <div
      style={{
        position: 'fixed', inset: 0, zIndex: 100,
        background: 'rgba(0,0,0,0.6)', display: 'flex', alignItems: 'flex-end', justifyContent: 'flex-end',
      }}
      onClick={e => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div style={{
        width: 480, height: '100vh', background: '#0d1a2a',
        borderLeft: '1px solid #1a2f45', overflowY: 'auto', padding: 24,
        display: 'flex', flexDirection: 'column', gap: 16,
      }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#e2e8f0' }}>Scout Call</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#94a3b8', padding: 4 }}>
            <X size={18} />
          </button>
        </div>

        {/* Call details */}
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '14px' }}>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>
            {[
              { label: 'Started', value: call.startedAt ? formatTime(call.startedAt) : '—' },
              { label: 'Duration', value: fmtDuration(call.durationSeconds) },
              { label: 'Status', value: call.status ?? '—' },
              { label: 'Ended Reason', value: call.endedReason ?? '—' },
            ].map(item => (
              <div key={item.label}>
                <p style={{ margin: '0 0 2px', fontSize: 10, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase' }}>{item.label}</p>
                <p style={{ margin: 0, fontSize: 13, color: '#e2e8f0' }}>{item.value}</p>
              </div>
            ))}
          </div>
          {call.summary && (
            <div style={{ marginTop: 12 }}>
              <p style={{ margin: '0 0 4px', fontSize: 10, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase' }}>Summary</p>
              <p style={{ margin: 0, fontSize: 13, color: '#94a3b8', lineHeight: 1.5 }}>{call.summary}</p>
            </div>
          )}
        </div>

        {/* Theme synthesis */}
        <div>
          <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
            🤖 Theme Analysis
          </p>
          {!call.hasTranscript && (
            <p style={{ fontSize: 13, color: '#4a6580', fontStyle: 'italic' }}>No transcript available for this call.</p>
          )}
          {call.hasTranscript && loading && <SkeletonCard height={80} />}
          {call.hasTranscript && !loading && themes && (
            <div style={{ background: 'rgba(81,192,131,0.08)', border: '1px solid rgba(81,192,131,0.2)', borderRadius: 8, padding: '12px 14px' }}>
              <p style={{ margin: 0, fontSize: 13, color: '#51C083', lineHeight: 1.6, whiteSpace: 'pre-wrap' }}>{themes}</p>
            </div>
          )}
          {call.hasTranscript && !loading && !themes && (
            <p style={{ fontSize: 13, color: '#4a6580', fontStyle: 'italic' }}>Theme analysis unavailable</p>
          )}
        </div>

        {/* Transcript */}
        {transcript && (
          <div>
            <p style={{ margin: '0 0 8px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Transcript</p>
            <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '14px', maxHeight: 300, overflowY: 'auto' }}>
              <pre style={{ margin: 0, fontSize: 12, color: '#94a3b8', whiteSpace: 'pre-wrap', fontFamily: 'inherit', lineHeight: 1.6 }}>
                {transcript}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export function ScoutTab() {
  const [data, setData] = useState<ScoutData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedCall, setSelectedCall] = useState<ScoutCall | null>(null);

  const load = useCallback(async (bust = false) => {
    setLoading(true);
    setError(null);
    try {
      const d = await getScout(bust);
      setData(d);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  const noCalls = !loading && !error && data && data.calls.length === 0;

  return (
    <div style={{ padding: '24px', maxWidth: 1100, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>Scout</h2>
          <p style={{ margin: '2px 0 0', fontSize: 12, color: '#4a6580' }}>Voice booking AI — Vapi call analytics</p>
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

      {noCalls && (
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '60px 24px', textAlign: 'center' }}>
          <Phone size={32} color="#4a6580" style={{ marginBottom: 12 }} />
          <p style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#94a3b8' }}>No Scout calls yet</p>
          <p style={{ margin: '8px 0 0', fontSize: 13, color: '#4a6580' }}>Scout calls will appear here as customers use the voice booking system.</p>
        </div>
      )}

      {!loading && !error && data && data.calls.length > 0 && (
        <>
          {/* Stats strip */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12, marginBottom: 24 }}>
            {[
              { label: 'Total Calls', value: data.stats.total_calls.toLocaleString(), icon: <Phone size={16} /> },
              { label: 'Avg Duration', value: fmtDuration(data.stats.avg_duration_seconds), icon: <Clock size={16} /> },
              { label: 'Last 30 Days', value: data.stats.calls_by_day.reduce((s, d) => s + d.count, 0).toLocaleString(), icon: <Phone size={16} /> },
            ].map(item => (
              <div key={item.label} style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '16px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                  <span style={{ color: '#4a6580' }}>{item.icon}</span>
                  <p style={{ margin: 0, fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{item.label}</p>
                </div>
                <p style={{ margin: 0, fontSize: 22, fontWeight: 800, color: '#e2e8f0' }}>{item.value}</p>
              </div>
            ))}
          </div>

          {/* Calls by day chart */}
          <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', marginBottom: 20 }}>
            <p style={{ margin: '0 0 12px', fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Calls Per Day (Last 30d)</p>
            <ResponsiveContainer width="100%" height={160}>
              <BarChart data={data.stats.calls_by_day} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#1a2f45" vertical={false} />
                <XAxis dataKey="date" tick={{ fill: '#4a6580', fontSize: 10 }} axisLine={false} tickLine={false}
                  tickFormatter={d => d.slice(5)} interval={Math.floor(data.stats.calls_by_day.length / 6)} />
                <YAxis allowDecimals={false} tick={{ fill: '#4a6580', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip
                  contentStyle={{ fontSize: 12, background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 6, color: '#e2e8f0' }}
                  // eslint-disable-next-line @typescript-eslint/no-explicit-any
                  formatter={(v: any) => [Number(v) || 0, 'Calls']}
                />
                <Bar dataKey="count" name="Calls" fill="#51C083" radius={[2, 2, 0, 0]} maxBarSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Call list */}
          <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, overflow: 'hidden' }}>
            <div style={{ padding: '12px 16px', borderBottom: '1px solid #1a2f45', display: 'flex', alignItems: 'center' }}>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Recent Calls</p>
              <span style={{ marginLeft: 8, fontSize: 11, color: '#4a6580' }}>({data.calls.length})</span>
            </div>
            <table style={{ width: '100%', borderCollapse: 'collapse' }}>
              <thead>
                <tr style={{ background: '#0d1a2a' }}>
                  {['Started', 'Duration', 'Status', 'Ended Reason', 'Transcript', ''].map(h => (
                    <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#4a6580', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.calls.slice(0, 50).map(call => (
                  <tr
                    key={call.id}
                    onClick={() => setSelectedCall(call)}
                    style={{ borderTop: '1px solid #1a2f45', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#0d1a2a')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8', whiteSpace: 'nowrap' }}>
                      {call.startedAt ? formatTime(call.startedAt) : '—'}
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#e2e8f0' }}>
                      {fmtDuration(call.durationSeconds)}
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 12 }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: 12, fontSize: 11, fontWeight: 600,
                        background: call.status === 'ended' ? 'rgba(81,192,131,0.15)' : 'rgba(148,163,184,0.15)',
                        color: call.status === 'ended' ? '#51C083' : '#94a3b8',
                      }}>
                        {call.status ?? '—'}
                      </span>
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#4a6580' }}>
                      {call.endedReason ?? '—'}
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 12 }}>
                      {call.hasTranscript
                        ? <span style={{ color: '#51C083', fontSize: 11 }}>✓ Available</span>
                        : <span style={{ color: '#4a6580', fontSize: 11 }}>—</span>
                      }
                    </td>
                    <td style={{ padding: '10px 12px' }}>
                      <ChevronRight size={14} color="#4a6580" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {selectedCall && (
        <CallDrawer call={selectedCall} onClose={() => setSelectedCall(null)} />
      )}
    </div>
  );
}
