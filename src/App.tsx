import { useState, useEffect } from 'react';
import {
  Activity,
  AlertTriangle,
  BarChart2,
  BookOpen,
  Calendar,
  Flower2,
  Home,
  Users,
  UserCircle,
} from 'lucide-react';
import { PinGate } from './pages/PinGate';
import { PulseTab } from './pages/PulseTab';
import { BookingsTab } from './pages/BookingsTab';
import { AlertsTab } from './pages/AlertsTab';
import { PostHogTab } from './pages/PostHogTab';
import { BloomTab } from './pages/BloomTab';
import { GlossaryTab } from './pages/GlossaryTab';
import { CommandStrip } from './components/CommandStrip';
import { checkSession } from './lib/api';
import type { Tab } from './types/mc';

type AuthState = 'loading' | 'unauthenticated' | 'authenticated';

const NAV: { id: Tab; icon: React.ComponentType<{ size?: number }>; label: string; placeholder?: string }[] = [
  { id: 'pulse', icon: Activity, label: 'Pulse' },
  { id: 'bookings', icon: Calendar, label: 'Bookings' },
  { id: 'alerts', icon: AlertTriangle, label: 'Alerts' },
  { id: 'posthog', icon: BarChart2, label: 'PostHog' },
  { id: 'bloom', icon: Flower2, label: 'Bloom' },
  { id: 'glossary', icon: BookOpen, label: 'Glossary' },
  { id: 'scout', icon: Home, label: 'Scout', placeholder: 'Coming soon' },
  { id: 'providers', icon: UserCircle, label: 'Providers', placeholder: 'Coming soon' },
  { id: 'residents', icon: Users, label: 'Residents', placeholder: 'Coming soon' },
];

function Placeholder({ title, note }: { title: string; note?: string }) {
  return (
    <div style={{ padding: '60px 24px', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', flex: 1 }}>
      <span style={{ fontSize: 36, marginBottom: 16 }}>🔧</span>
      <h2 style={{ margin: '0 0 8px', fontSize: 20, fontWeight: 800, color: '#111827' }}>{title}</h2>
      <p style={{ margin: 0, fontSize: 14, color: '#9ca3af' }}>{note ?? 'Coming soon'}</p>
    </div>
  );
}

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');
  const [activeTab, setActiveTab] = useState<Tab>('pulse');

  useEffect(() => {
    // Fast path: sessionStorage flag
    const cached = sessionStorage.getItem('goh_mc_authenticated');
    if (cached === 'true') {
      // Verify the cookie is still valid server-side
      checkSession()
        .then(() => setAuthState('authenticated'))
        .catch(() => {
          sessionStorage.removeItem('goh_mc_authenticated');
          setAuthState('unauthenticated');
        });
      return;
    }
    // No cache — check server
    checkSession()
      .then(() => {
        sessionStorage.setItem('goh_mc_authenticated', 'true');
        setAuthState('authenticated');
      })
      .catch(() => setAuthState('unauthenticated'));
  }, []);

  if (authState === 'loading') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#fff',
      }}>
        <div style={{ textAlign: 'center' }}>
          <span style={{ fontSize: 32 }}>🏡</span>
          <p style={{ margin: '12px 0 0', fontSize: 14, color: '#9ca3af' }}>Loading…</p>
        </div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <PinGate onAuthenticated={() => setAuthState('authenticated')} />;
  }

  function renderTab() {
    switch (activeTab) {
      case 'pulse': return <PulseTab />;
      case 'bookings': return <BookingsTab />;
      case 'alerts': return <AlertsTab />;
      case 'posthog': return <PostHogTab />;
      case 'bloom': return <BloomTab />;
      case 'glossary': return <GlossaryTab />;
      case 'scout': return <Placeholder title="Scout" note="Voice booking AI — coming soon" />;
      case 'providers': return <Placeholder title="Providers" note="Provider management — coming soon" />;
      case 'residents': return <Placeholder title="Residents" note="Resident management — coming soon" />;
    }
  }

  return (
    <div style={{ display: 'flex', height: '100vh', background: '#fff', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      {/* Sidebar */}
      <aside style={{
        width: 200,
        background: '#fff',
        borderRight: '1px solid #e5e7eb',
        display: 'flex',
        flexDirection: 'column',
        flexShrink: 0,
      }}>
        {/* Logo */}
        <div style={{ padding: '18px 16px', borderBottom: '1px solid #e5e7eb' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 20 }}>🏡</span>
            <div>
              <p style={{ margin: 0, fontSize: 12, fontWeight: 800, color: '#111827' }}>Game of Homes</p>
              <p style={{ margin: 0, fontSize: 10, color: '#9ca3af' }}>Mission Control</p>
            </div>
          </div>
        </div>

        {/* Nav */}
        <nav style={{ flex: 1, padding: '10px 8px', display: 'flex', flexDirection: 'column', gap: 2 }}>
          {NAV.map(({ id, icon: Icon, label, placeholder }) => {
            const isActive = activeTab === id;
            const isComingSoon = !!placeholder;
            return (
              <button
                key={id}
                onClick={() => setActiveTab(id)}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: 10,
                  padding: '8px 10px',
                  borderRadius: 6,
                  border: 'none',
                  cursor: 'pointer',
                  background: isActive ? '#f0fdf4' : 'transparent',
                  color: isActive ? '#16a34a' : isComingSoon ? '#d1d5db' : '#374151',
                  fontWeight: isActive ? 700 : 500,
                  fontSize: 13,
                  textAlign: 'left',
                  width: '100%',
                  borderLeft: isActive ? '3px solid #16a34a' : '3px solid transparent',
                  transition: 'all 0.1s',
                }}
                onMouseEnter={e => { if (!isActive) e.currentTarget.style.background = '#f9fafb'; }}
                onMouseLeave={e => { if (!isActive) e.currentTarget.style.background = 'transparent'; }}
              >
                <Icon size={15} />
                <span>{label}</span>
                {isComingSoon && (
                  <span style={{ marginLeft: 'auto', fontSize: 9, fontWeight: 600, color: '#d1d5db', textTransform: 'uppercase' }}>Soon</span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Footer */}
        <div style={{ padding: '12px 16px', borderTop: '1px solid #e5e7eb' }}>
          <p style={{ margin: 0, fontSize: 10, color: '#d1d5db' }}>Kit v1 · AI-operated</p>
          <a href="https://gameofhomes.app" target="_blank" rel="noreferrer"
            style={{ fontSize: 10, color: '#16a34a', textDecoration: 'none' }}>
            gameofhomes.app ↗
          </a>
        </div>
      </aside>

      {/* Main */}
      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
        <CommandStrip />
        <main style={{ flex: 1, overflowY: 'auto' }}>
          {renderTab()}
        </main>
      </div>
    </div>
  );
}
