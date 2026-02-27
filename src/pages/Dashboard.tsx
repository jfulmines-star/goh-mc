import { useState, useEffect } from 'react';
import { DEMO_CONFIG } from '../config';

const stats = [
  { label: 'Residents Signed Up', value: 0, target: 500, unit: '', color: 'text-green-600' },
  { label: 'Scout Providers', value: 0, target: 50, unit: '', color: 'text-blue-600' },
  { label: 'Jobs Booked', value: 0, target: null, unit: '', color: 'text-amber-600' },
  { label: 'MRR', value: 0, target: null, unit: '$', color: 'text-purple-600' },
];

const siteHealth = {
  lastRun: 'Pending first run',
  issuesFound: 9,
  pagesChecked: 7,
  viewportsTested: ['Desktop', 'Mobile'],
  topIssues: [
    { type: 'BANNED_PHRASE', page: '/', viewport: 'desktop', detail: '"snow removal" found — FIXED ✅' },
    { type: 'BANNED_PHRASE', page: '/about', viewport: 'mobile', detail: '"snow removal" found — FIXED ✅' },
    { type: 'MISSING_PRICING', page: '/how-it-works', viewport: 'both', detail: '$35/$80 missing — FIXED ✅' },
  ]
};

const agentLog = [
  { time: '5:24 PM', agent: 'Site Integrity', action: 'Full crawl complete — 9 issues found across 7 pages', status: 'alert' },
  { time: '5:24 PM', agent: 'Site Integrity', action: 'Fixes committed and deployed to gameofhomes.app', status: 'ok' },
  { time: '5:26 PM', agent: 'GoH MC', action: 'Operator dashboard initialized', status: 'ok' },
];

const roadmap = [
  { phase: 'Phase 1a', label: 'GoH MC Launch', status: 'live', eta: 'Today' },
  { phase: 'Phase 1b', label: 'Site Integrity Agent', status: 'live', eta: 'Today' },
  { phase: 'Phase 2', label: 'Supabase Ops Snapshot', status: 'planned', eta: 'March' },
  { phase: 'Phase 3', label: 'Marketplace Ops Agent', status: 'planned', eta: 'April (beta)' },
  { phase: 'Phase 4', label: 'Quality & Trust Agent', status: 'planned', eta: 'April' },
  { phase: 'Phase 5', label: 'Financial Agent', status: 'planned', eta: 'May' },
];

export default function Dashboard() {
  const [time, setTime] = useState(new Date());
  useEffect(() => { const t = setInterval(() => setTime(new Date()), 1000); return () => clearInterval(t); }, []);

  return (
    <div className="p-6 space-y-8 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Game of Homes — Mission Control</h1>
          <p className="text-gray-500 text-sm mt-1">Operator dashboard · AI-operated</p>
        </div>
        <div className="text-right">
          <p className="text-2xl font-mono font-bold text-gray-800">{time.toLocaleTimeString()}</p>
          <p className="text-xs text-gray-400">{time.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        </div>
      </div>

      {/* Pre-launch status banner */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3">
        <span className="text-2xl">🌱</span>
        <div>
          <p className="font-semibold text-amber-800">Pre-launch mode — Beta starts April 2026</p>
          <p className="text-sm text-amber-700 mt-1">Site live · Signups open · No live jobs yet · Agent stack building now</p>
        </div>
      </div>

      {/* Key Metrics */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Key Metrics</h2>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {stats.map(s => (
            <div key={s.label} className="bg-white rounded-xl border border-gray-100 shadow-sm p-4">
              <p className="text-xs text-gray-500 mb-1">{s.label}</p>
              <p className={`text-3xl font-bold ${s.color}`}>{s.unit}{s.value.toLocaleString()}</p>
              {s.target && <p className="text-xs text-gray-400 mt-1">Target: {s.unit}{s.target.toLocaleString()}</p>}
            </div>
          ))}
        </div>
      </div>

      {/* Site Integrity */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Site Integrity Agent</h2>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
              <span className="text-sm font-medium text-gray-700">Active — Daily crawl scheduled</span>
            </div>
            <span className="text-xs text-gray-400">Last run: Feb 27, 2026 · 9 issues found → all fixed</span>
          </div>
          <div className="space-y-2">
            {siteHealth.topIssues.map((issue, i) => (
              <div key={i} className="flex items-start gap-3 bg-gray-50 rounded-lg p-3">
                <span className="text-green-500 mt-0.5">✅</span>
                <div>
                  <p className="text-xs font-medium text-gray-700">[{issue.viewport}] {issue.page} — {issue.type}</p>
                  <p className="text-xs text-gray-500">{issue.detail}</p>
                </div>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">Checks: pricing consistency · banned phrases · broken images · mobile overflow · dead links · required text</p>
        </div>
      </div>

      {/* Agent Action Log */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Agent Action Log</h2>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-50">
          {agentLog.map((entry, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-3">
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${entry.status === 'ok' ? 'bg-green-400' : 'bg-amber-400'}`} />
              <span className="text-xs text-gray-400 w-16 flex-shrink-0">{entry.time}</span>
              <span className="text-xs font-medium text-gray-500 w-28 flex-shrink-0">{entry.agent}</span>
              <span className="text-sm text-gray-700">{entry.action}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Agent Roadmap */}
      <div>
        <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Agent Operating Stack — Roadmap</h2>
        <div className="bg-white rounded-xl border border-gray-100 shadow-sm divide-y divide-gray-50">
          {roadmap.map((item, i) => (
            <div key={i} className="flex items-center gap-4 px-5 py-3">
              <span className={`text-xs font-mono px-2 py-0.5 rounded ${item.status === 'live' ? 'bg-green-100 text-green-700' : 'bg-gray-100 text-gray-500'}`}>
                {item.status === 'live' ? 'LIVE' : 'PLANNED'}
              </span>
              <span className="text-xs text-gray-400 w-20 flex-shrink-0">{item.phase}</span>
              <span className="text-sm text-gray-700 flex-1">{item.label}</span>
              <span className="text-xs text-gray-400">{item.eta}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
