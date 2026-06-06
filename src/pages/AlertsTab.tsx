import { useState, useEffect, useCallback } from 'react';
import { RefreshCw, CheckCircle } from 'lucide-react';
import { getAlerts } from '../lib/api';
import type { Alert, Sev1Incident } from '../types/mc';
import { formatTime } from '../lib/format';
import { SkeletonCard } from '../components/SkeletonRow';

// ─── Acknowledgement helpers ──────────────────────────────────────────────────

function ackKey(alertId: string): string {
  const today = new Date().toISOString().split('T')[0];
  return `goh_mc_ack_${alertId}_${today}`;
}

function isAcknowledged(alertId: string): boolean {
  return localStorage.getItem(ackKey(alertId)) === '1';
}

function acknowledge(alertId: string): void {
  localStorage.setItem(ackKey(alertId), '1');
}

// ─── Alert row ────────────────────────────────────────────────────────────────

const SEV_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  critical: { bg: 'rgba(239,68,68,0.08)', text: '#f87171', border: 'rgba(239,68,68,0.3)' },
  warning: { bg: 'rgba(245,158,11,0.08)', text: '#f59e0b', border: 'rgba(245,158,11,0.3)' },
  info: { bg: 'rgba(148,163,184,0.06)', text: '#94a3b8', border: '#1a2f45' },
};

function AlertRow({ alert, onAck }: { alert: Alert; onAck: (id: string) => void }) {
  const [acked, setAcked] = useState(isAcknowledged(alert.id));
  const colors = SEV_COLORS[alert.severity] ?? SEV_COLORS.info;

  function handleAck() {
    acknowledge(alert.id);
    setAcked(true);
    onAck(alert.id);
  }

  return (
    <div style={{
      background: acked ? 'transparent' : colors.bg,
      border: `1px solid ${acked ? '#1a2f45' : colors.border}`,
      borderRadius: 8,
      padding: '12px 16px',
      display: 'flex',
      alignItems: 'flex-start',
      gap: 12,
      opacity: acked ? 0.5 : 1,
      transition: 'all 0.2s',
    }}>
      <div style={{ flex: 1 }}>
        <p style={{ margin: 0, fontSize: 13, color: acked ? '#4a6580' : colors.text, lineHeight: 1.5 }}>
          {alert.message}
        </p>
        <p style={{ margin: '3px 0 0', fontSize: 11, color: '#4a6580' }}>
          {formatTime(alert.created_at)} · ref: {alert.ref_id.slice(-8).toUpperCase()}
        </p>
      </div>
      {!acked && (
        <button
          onClick={handleAck}
          style={{
            background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '4px 10px',
            cursor: 'pointer', color: '#4a6580', fontSize: 11, flexShrink: 0,
          }}
        >
          Ack
        </button>
      )}
    </div>
  );
}

// ─── Severity badge colors ─────────────────────────────────────────────────────

const INCIDENT_SEV_COLORS: Record<string, { text: string; bg: string }> = {
  sev1: { text: '#f87171', bg: 'rgba(248,113,113,0.15)' },
  sev2: { text: '#fb923c', bg: 'rgba(251,146,60,0.15)' },
  sev3: { text: '#fbbf24', bg: 'rgba(251,191,36,0.15)' },
  sev4: { text: '#60a5fa', bg: 'rgba(96,165,250,0.15)' },
  sev5: { text: '#94a3b8', bg: 'rgba(148,163,184,0.15)' },
};

function parseSev(description: string): string {
  const m = description.match(/\bsev([1-5])\b/i);
  if (m) return `sev${m[1]}`;
  return 'sev1';
}

// ─── Incident row ─────────────────────────────────────────────────────────────

function IncidentRow({ incident }: { incident: Sev1Incident }) {
  const [expanded, setExpanded] = useState(false);
  const resolved = !!incident.resolved_at;
  const sev = parseSev(incident.description);
  const sevColors = INCIDENT_SEV_COLORS[sev] ?? INCIDENT_SEV_COLORS.sev1;
  const sevLabel = sev.toUpperCase();

  return (
    <div
      style={{
        background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '14px 16px', marginBottom: 8,
        cursor: incident.actions_taken ? 'pointer' : 'default',
      }}
      onClick={() => incident.actions_taken && setExpanded(e => !e)}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
        {/* Severity badge */}
        <span style={{
          fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 12,
          background: sevColors.bg, color: sevColors.text,
        }}>
          {sevLabel}
        </span>
        {/* Open/Resolved badge */}
        <span style={{
          fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 12,
          background: resolved ? 'rgba(81,192,131,0.15)' : 'rgba(239,68,68,0.15)',
          color: resolved ? '#51C083' : '#f87171',
        }}>
          {resolved ? 'RESOLVED' : 'OPEN'}
        </span>
        <span style={{ fontSize: 10, color: '#4a6580' }}>{formatTime(incident.detected_at)}</span>
        {incident.actions_taken && (
          <span style={{ marginLeft: 'auto', fontSize: 10, color: '#4a6580' }}>{expanded ? '▲' : '▼'}</span>
        )}
      </div>
      <p style={{ margin: '0 0 4px', fontSize: 13, color: '#e2e8f0', fontWeight: 600 }}>{incident.description}</p>
      {incident.resolved_at && (
        <p style={{ margin: '4px 0 0', fontSize: 11, color: '#4a6580' }}>Resolved: {formatTime(incident.resolved_at)}</p>
      )}
      {expanded && incident.actions_taken && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: '#0d1a2a', borderRadius: 6, borderLeft: `3px solid ${sevColors.text}` }}>
          <p style={{ margin: 0, fontSize: 12, color: '#94a3b8', lineHeight: 1.5 }}>{incident.actions_taken}</p>
        </div>
      )}
    </div>
  );
}

// ─── Main AlertsTab ───────────────────────────────────────────────────────────

type IncidentFilter = 'all' | 'open' | 'resolved';

export function AlertsTab() {
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [incidents, setIncidents] = useState<Sev1Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [ackedIds, setAckedIds] = useState<Set<string>>(new Set());
  const [incidentFilter, setIncidentFilter] = useState<IncidentFilter>('all');

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAlerts();
      setAlerts(data.alerts ?? []);
      setIncidents(data.incidents ?? []);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function handleAck(id: string) {
    setAckedIds(prev => new Set([...prev, id]));
  }

  const unackedAlerts = alerts.filter(a => !isAcknowledged(a.id) && !ackedIds.has(a.id));
  const criticals = unackedAlerts.filter(a => a.severity === 'critical');
  const warnings = unackedAlerts.filter(a => a.severity === 'warning');
  const infos = unackedAlerts.filter(a => a.severity === 'info');

  const allClear = !loading && !error && unackedAlerts.length === 0;

  return (
    <div style={{ padding: '24px', maxWidth: 900, margin: '0 auto' }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 20 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>Alerts</h2>
        <button
          onClick={() => void load()}
          disabled={loading}
          style={{ marginLeft: 'auto', background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '5px 12px', cursor: 'pointer', color: '#94a3b8', fontSize: 12, display: 'flex', alignItems: 'center', gap: 4 }}
        >
          <RefreshCw size={12} />
          Refresh
        </button>
      </div>

      {loading && <SkeletonCard height={200} />}

      {!loading && error && (
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '16px', color: '#f87171', fontSize: 13 }}>
          {error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#f87171', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {/* All-clear */}
      {allClear && (
        <div style={{
          background: 'rgba(81,192,131,0.08)', border: '1.5px solid rgba(81,192,131,0.3)', borderRadius: 10,
          padding: '32px 24px', textAlign: 'center', marginBottom: 24,
        }}>
          <CheckCircle size={32} color="#51C083" style={{ marginBottom: 10 }} />
          <p style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#51C083' }}>All systems nominal</p>
          <p style={{ margin: '6px 0 0', fontSize: 13, color: '#4a6580' }}>No active alerts</p>
        </div>
      )}

      {/* Critical alerts */}
      {!loading && criticals.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#f87171', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            Critical ({criticals.length})
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {criticals.map(a => <AlertRow key={a.id} alert={a} onAck={handleAck} />)}
          </div>
        </div>
      )}

      {/* Warning alerts */}
      {!loading && warnings.length > 0 && (
        <div style={{ marginBottom: 20 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#f59e0b', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            Warnings ({warnings.length})
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {warnings.map(a => <AlertRow key={a.id} alert={a} onAck={handleAck} />)}
          </div>
        </div>
      )}

      {/* Info alerts */}
      {!loading && infos.length > 0 && (
        <div style={{ marginBottom: 24 }}>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>
            Info ({infos.length})
          </p>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            {infos.map(a => <AlertRow key={a.id} alert={a} onAck={handleAck} />)}
          </div>
        </div>
      )}

      {/* Incident Log */}
      {!loading && (
        <div>
          {/* Header + toggle */}
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 12 }}>
            <p style={{ margin: 0, fontSize: 12, fontWeight: 700, color: '#94a3b8', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
              Incident Log ({incidents.length})
            </p>
            <div style={{ display: 'flex', gap: 4, marginLeft: 'auto' }}>
              {(['all', 'open', 'resolved'] as IncidentFilter[]).map(f => (
                <button
                  key={f}
                  onClick={() => setIncidentFilter(f)}
                  style={{
                    background: incidentFilter === f ? '#1a2f45' : 'none',
                    border: '1px solid #1a2f45',
                    borderRadius: 5,
                    padding: '3px 10px',
                    cursor: 'pointer',
                    color: incidentFilter === f ? '#e2e8f0' : '#4a6580',
                    fontSize: 11,
                    fontWeight: incidentFilter === f ? 700 : 400,
                    textTransform: 'capitalize',
                  }}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          {/* Sev badge legend */}
          <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
            {Object.entries(INCIDENT_SEV_COLORS).map(([key, c]) => (
              <span key={key} style={{
                fontSize: 10, fontWeight: 700, padding: '2px 7px', borderRadius: 12,
                background: c.bg, color: c.text,
              }}>
                {key.toUpperCase()}
              </span>
            ))}
            <span style={{ fontSize: 11, color: '#4a6580', alignSelf: 'center' }}>— Click row to expand actions</span>
          </div>

          {/* Filtered incidents */}
          {(() => {
            const filtered = incidents.filter(inc => {
              if (incidentFilter === 'open') return !inc.resolved_at;
              if (incidentFilter === 'resolved') return !!inc.resolved_at;
              return true;
            });
            if (filtered.length === 0) {
              return (
                <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '20px', textAlign: 'center', color: '#4a6580', fontSize: 13 }}>
                  No incidents logged
                </div>
              );
            }
            return filtered.map(inc => <IncidentRow key={inc.id} incident={inc} />);
          })()}
        </div>
      )}
    </div>
  );
}
