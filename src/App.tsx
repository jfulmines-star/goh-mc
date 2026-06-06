/**
 * App.tsx — GoH Mission Control v2 (2026-06-06 redesign)
 *
 * Shell: PIN gate → DashboardV2 (map-first layout).
 * All tabs replaced by drawers. No sidebar. No tab bar. No KPI grid above fold.
 *
 * Color rules (NEVER BREAK):
 * RESIDENTS = #10b981 (emerald)
 * PROVIDERS = #f97316 (orange)
 * SUCCESS/POSITIVE = #51C083 (brand green)
 * WARNING = #f59e0b (amber)
 * ERROR = #f87171
 */
import { useState, useEffect, useCallback } from 'react';
import { PinGate } from './pages/PinGate';
import { DashboardV2 } from './pages/DashboardV2';
import { checkSession } from './lib/api';

type AuthState = 'loading' | 'unauthenticated' | 'authenticated';

export default function App() {
  const [authState, setAuthState] = useState<AuthState>('loading');

  const checkAuth = useCallback(async () => {
    try {
      await checkSession();
      sessionStorage.setItem('goh_mc_authenticated', 'true');
      setAuthState('authenticated');
    } catch {
      sessionStorage.removeItem('goh_mc_authenticated');
      setAuthState('unauthenticated');
    }
  }, []);

  useEffect(() => {
    checkAuth();
  }, [checkAuth]);

  if (authState === 'loading') {
    return (
      <div style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#0a1220',
      }}>
        <div style={{ textAlign: 'center' }}>
          <img
            src="/goh-logo.svg"
            alt="Game of Homes"
            style={{ height: 28, marginBottom: 12, opacity: 0.5 }}
          />
          <p style={{
            margin: 0,
            fontSize: 14,
            color: '#94a3b8',
            fontFamily: 'Inter, sans-serif',
          }}>
            Loading…
          </p>
        </div>
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return <PinGate onAuthenticated={() => setAuthState('authenticated')} />;
  }

  return <DashboardV2 />;
}
