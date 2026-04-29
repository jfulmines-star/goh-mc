import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, ChevronDown, ChevronRight } from 'lucide-react';
import { getAlerts } from '../lib/api';
import type { Alert } from '../types/mc';

// ─── Acknowledgement helpers ──────────────────────────────────────────────────

function ackKey(alertId: string): string {
  const today = new Date().toISOString().split('T')[0];
  return `goh_mc_ack_${alertId}_${today}`;
}

function isAcknowledged(alertId: string): boolean {
  return localStorage.getItem(ackKey(alertId)) === '1';
}

function acknowledge(alertId: string) {
  localStorage.setItem(ackKey(alertId), '1');
}

// ─── Incidents ───────────────────────────────────────────────────────────────

const INCIDENTS = [
  {
    datetime: '2026-04-29 07:14',
    sev: 'SEV1',
    what: 'Double-charge risk — no idempotency key on Stripe PaymentIntent',
    cause: 'No idempotency key + no charged_at guard + status updated before charge confirmed',
    mitigation: 'Idempotency key added, charged_at guard, rollback on Stripe failure',
    ttr: 'Proactive (pre-launch)',
    status: '✅ Resolved',
  },
  {
    datetime: '2026-04-29 07:14',
    sev: 'SEV2',
    what: '5 API endpoints unauthenticated',
    cause: 'Auth middleware missing on photos/upload, setup-intent (×2), propose-times, send-email',
    mitigation: 'Standard auth pattern added to all 5',
    ttr: 'Proactive (pre-launch)',
    status: '✅ Resolved',
  },
  {
    datetime: '2026-04-29 07:14',
    sev: 'SEV2',
    what: 'Provider real name returned to residents in booking list',
    cause: 'SELECT query included name alongside gamertag',
    mitigation: 'Query returns gamertag only',
    ttr: 'Proactive (pre-launch)',
    status: '✅ Resolved',
  },
];

const SEV_LEVELS = [
  { level: 'SEV1', def: 'Money at risk', response: 'Auto-correct + DM JJ + SMS + 5-Whys incident report' },
  { level: 'SEV2', def: 'Core flow broken', response: 'Alert JJ + Nick + investigate + incident report' },
  { level: 'SEV3', def: 'Degraded, workaround exists', response: 'MC alert, DM JJ if unresolved >4hrs' },
  { level: 'SEV4', def: 'Non-critical, no user impact', response: 'Log in MC, fix next deploy' },
  { level: 'SEV5', def: 'Informational', response: 'MC only' },
];

function sevColor(sev: string): { bg: string; color: string; border: string } {
  if (sev === 'SEV1') return { bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' };
  if (sev === 'SEV2') return { bg: '#fffbeb', color: '#b45309', border: '#fde68a' };
  return { bg: '#f9fafb', color: '#374151', border: '#e5e7eb' };
}

// ─── Alert Card ───────────────────────────────────────────────────────────────

function AlertCard({ alert, onAck }: { alert: Alert; onAck: () => void }) {
  const sevBg: Record<string, string> = {
    critical: '#fef2f2',
    warning: '#fffbeb',
    info: '#f9fafb',
  };
  const sevBorder: Record<string, string> = {
    critical: '#fecaca',
    warning: '#fde68a',
    info: '#e5e7eb',
  };

  return (
    <div style={{
      background: sevBg[alert.severity],
      border: `1px solid ${sevBorder[alert.severity]}`,
      borderRadius: 8,
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
    }}>
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontSize: 13, fontWeight: 600, color: '#111827' }}>{alert.message}</p>
        <p style={{ margin: '3px 0 0', fontSize: 11, color: '#9ca3af' }}>
          {new Date(alert.created_at).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true })} ET
          {' · '}ref: <span style={{ fontFamily: 'monospace' }}>{alert.ref_id.slice(-8)}</span>
        </p>
      </div>
      <button
        onClick={onAck}
        style={{
          padding: '5px 12px',
          borderRadius: 6,
          border: '1px solid #e5e7eb',
          background: '#fff',
          cursor: 'pointer',
          fontSize: 11,
          fontWeight: 600,
          color: '#6b7280',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        Ack 24h
      </button>
    </div>
  );
}

// ─── Main ─────────────────────────────────────────────────────────────────────

export function AlertsTab() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [acknowledged, setAcknowledged] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sevOpen, setSevOpen] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const { alerts: a } = await getAlerts();
      setAlerts(a);
      // Load acks from localStorage
      const acked = new Set<string>();
      a.forEach(alert => { if (isAcknowledged(alert.id)) acked.add(alert.id); });
      setAcknowledged(acked);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load alerts');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function handleAck(alertId: string) {
    acknowledge(alertId);
    setAcknowledged(prev => new Set([...prev, alertId]));
  }

  const visible = alerts.filter(a => !acknowledged.has(a.id));
  const critical = visible.filter(a => a.severity === 'critical');
  const warning = visible.filter(a => a.severity === 'warning');
  const info = visible.filter(a => a.severity === 'info');

  return (
    <div style={{ padding: '24px', maxWidth: 900 }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#111827' }}>Alerts</h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280' }}>
            {loading ? '…' : `${visible.length} active · ${alerts.length - visible.length} acknowledged`}
          </p>
        </div>
        <button
          onClick={() => void load()}
          style={{ background: 'none', border: '1px solid #e5e7eb', borderRadius: 6, padding: '6px 12px', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, color: '#374151' }}
        >
          <RefreshCw size={13} /> Refresh
        </button>
      </div>

      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#b91c1c' }}>
          {error}
        </div>
      )}

      {/* Critical */}
      {critical.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#b91c1c', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>🔴 Critical ({critical.length})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {critical.map(a => <AlertCard key={a.id} alert={a} onAck={() => handleAck(a.id)} />)}
          </div>
        </div>
      )}

      {/* Warning */}
      {warning.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#b45309', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>🟡 Warning ({warning.length})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {warning.map(a => <AlertCard key={a.id} alert={a} onAck={() => handleAck(a.id)} />)}
          </div>
        </div>
      )}

      {/* Info */}
      {info.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>⚪ Info ({info.length})</p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {info.map(a => <AlertCard key={a.id} alert={a} onAck={() => handleAck(a.id)} />)}
          </div>
        </div>
      )}

      {!loading && visible.length === 0 && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '20px', textAlign: 'center', marginBottom: 20 }}>
          <span style={{ fontSize: 20 }}>✅</span>
          <p style={{ margin: '8px 0 0', fontSize: 14, color: '#166534', fontWeight: 600 }}>All clear — no active alerts</p>
        </div>
      )}

      {/* Incidents Log */}
      <div style={{ marginTop: 32 }}>
        <p style={{ fontSize: 13, fontWeight: 800, color: '#111827', marginBottom: 14, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
          Incidents Log
        </p>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 700 }}>
              <thead>
                <tr style={{ background: '#f9fafb' }}>
                  {['Date/Time ET', 'SEV', 'What Happened', 'Root Cause', 'Mitigation', 'TTR', 'Status'].map(h => (
                    <th key={h} style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', borderBottom: '1px solid #e5e7eb', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {INCIDENTS.map((inc, i) => {
                  const sc = sevColor(inc.sev);
                  return (
                    <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap', fontFamily: 'monospace' }}>{inc.datetime}</td>
                      <td style={{ padding: '10px 12px' }}>
                        <span style={{ fontSize: 11, fontWeight: 700, background: sc.bg, color: sc.color, border: `1px solid ${sc.border}`, padding: '2px 8px', borderRadius: 4 }}>
                          {inc.sev}
                        </span>
                      </td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#111827', maxWidth: 200 }}>{inc.what}</td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151', maxWidth: 200 }}>{inc.cause}</td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151', maxWidth: 200 }}>{inc.mitigation}</td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>{inc.ttr}</td>
                      <td style={{ padding: '10px 12px', fontSize: 12, color: '#16a34a', whiteSpace: 'nowrap' }}>{inc.status}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SEV Reference */}
      <div style={{ marginTop: 24 }}>
        <button
          onClick={() => setSevOpen(o => !o)}
          style={{
            display: 'flex', alignItems: 'center', gap: 8, background: 'none', border: 'none',
            cursor: 'pointer', padding: 0, marginBottom: 12,
          }}
        >
          {sevOpen ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
          <span style={{ fontSize: 12, fontWeight: 700, color: '#374151' }}>SEV Reference</span>
        </button>

        {sevOpen && (
          <>
            <p style={{ fontSize: 12, color: '#6b7280', marginBottom: 12, fontStyle: 'italic' }}>
              Bugs can happen. We have the below framework to identify and mitigate in as close to real time as possible.
            </p>
            <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                <thead>
                  <tr style={{ background: '#f9fafb' }}>
                    {['Level', 'Definition', 'Kit Response'].map(h => (
                      <th key={h} style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {SEV_LEVELS.map((s, i) => {
                    const sc = sevColor(s.level);
                    return (
                      <tr key={i} style={{ borderBottom: '1px solid #f3f4f6' }}>
                        <td style={{ padding: '10px 12px' }}>
                          <span style={{ fontSize: 11, fontWeight: 700, background: sc.bg, color: sc.color, border: `1px solid ${sc.border}`, padding: '2px 8px', borderRadius: 4 }}>
                            {s.level}
                          </span>
                        </td>
                        <td style={{ padding: '10px 12px', fontSize: 13, color: '#111827' }}>{s.def}</td>
                        <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{s.response}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
