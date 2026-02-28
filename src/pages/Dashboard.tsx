import { useState, useEffect } from 'react';

const morningBrief = {
  date: 'Overnight · Feb 27–28, 2026',
  actions: [
    {
      id: 1, time: '12:02 AM', drone: 'Ops Snapshot',
      decision: 'Logged daily ops snapshot to memory',
      data: 'Residents: 0 · Scouts: 0 · Jobs: 0 · Site health: 100%',
      result: 'Baseline established for trend tracking',
      status: 'done',
    },
    {
      id: 2, time: '3:00 AM', drone: 'Workspace Backup',
      decision: 'Committed and pushed all workspace changes to GitHub',
      data: '2 files changed — GoH agenda + brand bible updates from Laura session',
      result: 'Continuity preserved — commit bc72cf0',
      status: 'done',
    },
    {
      id: 3, time: '6:00 AM', drone: 'Site Integrity',
      decision: 'Full crawl — 7 pages, desktop + mobile viewports',
      data: '0 issues found across pricing, banned phrases, images, links, mobile overflow',
      result: 'gameofhomes.app 100% clean — no action required',
      status: 'clean',
    },
  ],
};

const metrics = [
  { label: 'Site Health Score', value: '100%', delta: 'All clear', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  { label: 'Pages Passing Audit', value: '7 / 7', delta: 'No issues', color: '#16a34a', bg: '#f0fdf4', border: '#bbf7d0' },
  { label: 'Residents Signed Up', value: '0', delta: 'Pre-launch', color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb' },
  { label: 'Scout Providers', value: '0', delta: 'Pre-launch', color: '#6b7280', bg: '#f9fafb', border: '#e5e7eb' },
];

const droneStack = [
  { drone: 'Site Integrity Drone', status: 'live', lastAction: 'Clean crawl at 6:00 AM', next: 'Tomorrow 6:00 AM' },
  { drone: 'Workspace Backup', status: 'live', lastAction: 'Pushed commit bc72cf0 at 3:00 AM', next: 'Tonight 3:00 AM' },
  { drone: 'Paige (Community)', status: 'live', lastAction: 'GoH weekly agenda delivered to Laura', next: 'On demand' },
  { drone: 'Scout AI (GoH MC)', status: 'live', lastAction: 'Ops queries answered', next: 'On demand' },
  { drone: 'Coverage Drone', status: 'q2', lastAction: '—', next: 'Q2 · fires on unmatched booking' },
  { drone: 'Matching Drone', status: 'q2', lastAction: '—', next: 'Q2 · fires at T+2h unmatched' },
  { drone: 'Re-engagement Drone', status: 'q2', lastAction: '—', next: 'Q2 · fires at day-21 inactivity' },
  { drone: 'Agent of Delight', status: 'q2', lastAction: '—', next: 'Q2 · fires on magic moment signal' },
];

function getGreeting(): string {
  const h = new Date().getHours();
  if (h < 12) return 'Good morning';
  if (h < 17) return 'Good afternoon';
  return 'Good evening';
}

function Pill({ status }: { status: string }) {
  if (status === 'done' || status === 'clean')
    return <span style={{ fontSize: 10, fontWeight: 700, color: '#16a34a', background: '#f0fdf4', border: '1px solid #bbf7d0', padding: '2px 8px', borderRadius: 999 }}>✓ {status === 'clean' ? 'Clean' : 'Done'}</span>;
  return null;
}

export default function Dashboard() {
  const [time, setTime] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);
  const liveDrones = droneStack.filter(d => d.status === 'live').length;
  const q2Drones = droneStack.filter(d => d.status === 'q2').length;

  return (
    <div style={{ padding: '24px', maxWidth: 900, margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 20 }}>

      {/* HEADER */}
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 4 }}>Game of Homes — Mission Control</p>
          <h1 style={{ fontSize: 24, fontWeight: 900, color: '#111827' }}>{getGreeting()}, JJ.</h1>
          <p style={{ fontSize: 13, color: '#6b7280', marginTop: 2 }}>{morningBrief.date}</p>
        </div>
        <div style={{ textAlign: 'right' }}>
          <p style={{ fontSize: 20, fontWeight: 800, fontFamily: 'monospace', color: '#374151' }}>
            {time.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
          </p>
          <p style={{ fontSize: 11, color: '#9ca3af', marginTop: 2 }}>
            {time.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
          </p>
        </div>
      </div>

      {/* OVERNIGHT BRIEF */}
      <div style={{ background: '#f0fdf4', border: '1.5px solid #86efac', borderRadius: 14, padding: '18px 20px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 14 }}>
          <span style={{ fontSize: 16 }}>🌙</span>
          <span style={{ fontSize: 13, fontWeight: 800, color: '#166534' }}>Overnight Brief</span>
          <span style={{ fontSize: 10, fontWeight: 700, background: '#16a34a', color: '#fff', padding: '2px 9px', borderRadius: 999 }}>
            {morningBrief.actions.length} actions taken
          </span>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          {morningBrief.actions.map(a => (
            <div key={a.id} style={{ background: '#fff', border: '1px solid #d1fae5', borderRadius: 10, padding: '12px 16px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12 }}>
                <div style={{ flex: 1 }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                    <span style={{ fontSize: 10, color: '#9ca3af', fontFamily: 'monospace' }}>{a.time}</span>
                    <span style={{ fontSize: 10, fontWeight: 700, color: '#16a34a', background: '#f0fdf4', padding: '1px 7px', borderRadius: 4 }}>{a.drone}</span>
                  </div>
                  <p style={{ fontSize: 13, fontWeight: 700, color: '#111827', margin: 0 }}>{a.decision}</p>
                  <p style={{ fontSize: 11, color: '#6b7280', margin: '3px 0 0' }}>
                    <span style={{ fontWeight: 600, color: '#374151' }}>Data: </span>{a.data}
                  </p>
                  <p style={{ fontSize: 11, fontWeight: 600, color: '#16a34a', margin: '3px 0 0' }}>→ {a.result}</p>
                </div>
                <Pill status={a.status} />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* METRICS RAIL */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 12 }}>
        {metrics.map(m => (
          <div key={m.label} style={{ background: m.bg, border: `1.5px solid ${m.border}`, borderRadius: 12, padding: '14px 16px' }}>
            <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 4 }}>{m.label}</p>
            <p style={{ fontSize: 24, fontWeight: 900, color: m.color, margin: 0 }}>{m.value}</p>
            <p style={{ fontSize: 11, fontWeight: 600, color: m.color, marginTop: 2 }}>{m.delta}</p>
          </div>
        ))}
      </div>

      {/* DRONE STACK */}
      <div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
          <span style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.12em' }}>Battle Drone Stack</span>
          <span style={{ fontSize: 10, fontWeight: 700, background: '#16a34a', color: '#fff', padding: '1px 8px', borderRadius: 999 }}>{liveDrones} live</span>
          <span style={{ fontSize: 10, fontWeight: 700, background: '#fef9ec', color: '#b45309', border: '1px solid #fde68a', padding: '1px 8px', borderRadius: 999 }}>{q2Drones} incoming Q2</span>
        </div>
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 12, overflow: 'hidden' }}>
          {droneStack.map((d, i) => (
            <div key={i} style={{
              display: 'flex', alignItems: 'center', gap: 14, padding: '11px 16px',
              borderBottom: i < droneStack.length - 1 ? '1px solid #f3f4f6' : 'none',
              background: d.status === 'q2' ? '#fafafa' : '#fff',
            }}>
              <span style={{
                fontSize: 10, fontWeight: 700, padding: '2px 8px', borderRadius: 5, flexShrink: 0,
                background: d.status === 'live' ? '#f0fdf4' : '#fef9ec',
                color: d.status === 'live' ? '#16a34a' : '#b45309',
                border: `1px solid ${d.status === 'live' ? '#bbf7d0' : '#fde68a'}`,
              }}>
                {d.status === 'live' ? 'LIVE' : 'Q2'}
              </span>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#374151', width: 200, flexShrink: 0 }}>{d.drone}</span>
              <span style={{ fontSize: 12, color: '#6b7280', flex: 1 }}>{d.lastAction}</span>
              <span style={{ fontSize: 11, color: '#9ca3af', flexShrink: 0 }}>{d.next}</span>
            </div>
          ))}
        </div>
      </div>

      {/* PRE-LAUNCH STRIP */}
      <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 12, padding: '13px 18px', display: 'flex', alignItems: 'center', gap: 12 }}>
        <span style={{ fontSize: 18 }}>🌱</span>
        <div>
          <p style={{ fontSize: 13, fontWeight: 700, color: '#92400e', margin: 0 }}>Pre-launch · Beta opens April 2026</p>
          <p style={{ fontSize: 11, color: '#b45309', marginTop: 2 }}>Site live · Signups open · No live jobs yet · Drone stack building · Agent of Delight wiring Q2</p>
        </div>
      </div>

    </div>
  );
}
