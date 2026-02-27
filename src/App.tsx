import { BrowserRouter, Routes, Route, NavLink } from 'react-router-dom'
import { LayoutDashboard, Bot, Activity, AlertTriangle, Map } from 'lucide-react'
import Dashboard from './pages/Dashboard'
import LexChat from './pages/LexChat'
import { DEMO_CONFIG } from './config'

const nav = [
  { to: '/',        icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/scout',   icon: Bot,             label: 'Scout AI' },
  { to: '/integrity', icon: Activity,      label: 'Site Integrity' },
  { to: '/alerts',  icon: AlertTriangle,   label: 'Alerts' },
  { to: '/coverage', icon: Map,            label: 'Coverage Map' },
];

function Placeholder({ title }: { title: string }) {
  return (
    <div className="p-8 flex items-center justify-center h-full">
      <div className="text-center">
        <p className="text-4xl mb-4">🔧</p>
        <h2 className="text-xl font-semibold text-gray-700">{title}</h2>
        <p className="text-gray-400 mt-2">Coming in Phase 2 — April 2026</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="flex h-screen bg-gray-50 font-sans">
        {/* Sidebar */}
        <aside className="w-56 bg-white border-r border-gray-100 flex flex-col shadow-sm">
          <div className="px-5 py-5 border-b border-gray-100">
            <div className="flex items-center gap-2">
              <span className="text-2xl">{DEMO_CONFIG.agentIcon}</span>
              <div>
                <p className="text-sm font-bold text-gray-900">{DEMO_CONFIG.company}</p>
                <p className="text-xs text-gray-400">{DEMO_CONFIG.prospectTitle}</p>
              </div>
            </div>
          </div>
          <nav className="flex-1 px-3 py-4 space-y-1">
            {nav.map(({ to, icon: Icon, label }) => (
              <NavLink
                key={to}
                to={to}
                end={to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2 rounded-lg text-sm transition-colors ${
                    isActive
                      ? 'bg-green-50 text-green-700 font-medium'
                      : 'text-gray-600 hover:bg-gray-50'
                  }`
                }
              >
                <Icon className="w-4 h-4" />
                {label}
              </NavLink>
            ))}
          </nav>
          <div className="px-5 py-4 border-t border-gray-100">
            <p className="text-xs text-gray-400">AI-operated · Kit v1</p>
            <a href="https://gameofhomes.app" target="_blank" rel="noreferrer"
               className="text-xs text-green-600 hover:underline">gameofhomes.app ↗</a>
          </div>
        </aside>

        {/* Main */}
        <main className="flex-1 overflow-y-auto">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/scout" element={<LexChat />} />
            <Route path="/integrity" element={<Placeholder title="Site Integrity Report" />} />
            <Route path="/alerts" element={<Placeholder title="Escalation Alerts" />} />
            <Route path="/coverage" element={<Placeholder title="Provider Coverage Map" />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  )
}
