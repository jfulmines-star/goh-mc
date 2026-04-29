import { useState } from 'react';
import { login } from '../lib/api';

interface Props {
  onAuthenticated: () => void;
}

export function PinGate({ onAuthenticated }: Props) {
  const [pin, setPin] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!pin.trim()) return;
    setLoading(true);
    setError(null);
    try {
      await login(pin);
      sessionStorage.setItem('goh_mc_authenticated', 'true');
      onAuthenticated();
    } catch {
      setError('Invalid PIN. Try again.');
      setPin('');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: 'linear-gradient(135deg, #001F3F 0%, #00804C 100%)',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px',
    }}>
      {/* Logo */}
      <div style={{ marginBottom: 36, textAlign: 'center' }}>
        <img
          src="/goh-logo.svg"
          alt="Game of Homes"
          style={{ height: 40, filter: 'brightness(0) invert(1)', display: 'block', margin: '0 auto 12px' }}
        />
        <p style={{ margin: 0, fontSize: 13, color: 'rgba(255,255,255,0.55)', letterSpacing: '0.12em', textTransform: 'uppercase', fontWeight: 600 }}>
          Mission Control
        </p>
      </div>

      {/* Card */}
      <div style={{
        background: '#fff',
        borderRadius: 16,
        padding: '32px 28px',
        width: '100%',
        maxWidth: 300,
        boxShadow: '0 24px 48px rgba(0,31,63,0.3)',
      }}>
        <p style={{ margin: '0 0 24px', textAlign: 'center', fontSize: 14, color: '#6b7280', fontWeight: 500 }}>
          Enter your PIN to continue
        </p>

        {/* PIN dots */}
        <div style={{ display: 'flex', justifyContent: 'center', gap: 10, marginBottom: 24 }}>
          {Array.from({ length: Math.max(pin.length, 4) }).map((_, i) => (
            <div key={i} style={{
              width: 13,
              height: 13,
              borderRadius: '50%',
              background: i < pin.length ? '#51C083' : '#e5e7eb',
              transition: 'background 0.15s',
            }} />
          ))}
        </div>

        <form onSubmit={e => void handleSubmit(e)}>
          {/* Hidden keyboard input */}
          <input
            type="password"
            value={pin}
            onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
            autoFocus
            inputMode="numeric"
            style={{ position: 'absolute', opacity: 0, width: 1, height: 1, pointerEvents: 'none' }}
          />

          {/* Numpad */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
            {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d, i) => {
              if (d === '') return <div key={i} />;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    if (d === '⌫') setPin(p => p.slice(0, -1));
                    else if (pin.length < 8) setPin(p => p + d);
                  }}
                  style={{
                    padding: '15px',
                    borderRadius: 10,
                    border: '1.5px solid #e5e7eb',
                    background: '#f9fafb',
                    fontSize: d === '⌫' ? 18 : 18,
                    fontWeight: 700,
                    cursor: 'pointer',
                    color: '#111827',
                    transition: 'all 0.1s',
                  }}
                  onMouseDown={e => (e.currentTarget.style.background = '#f0fdf4')}
                  onMouseUp={e => (e.currentTarget.style.background = '#f9fafb')}
                >
                  {d}
                </button>
              );
            })}
          </div>

          {error && (
            <p style={{ textAlign: 'center', fontSize: 13, color: '#b91c1c', margin: '0 0 12px' }}>{error}</p>
          )}

          <div style={{ display: 'flex', gap: 8 }}>
            <button
              type="button"
              onClick={() => { setPin(''); setError(null); }}
              style={{
                flex: 1, padding: '12px', borderRadius: 8,
                border: '1.5px solid #e5e7eb', background: '#fff',
                fontSize: 14, cursor: 'pointer', color: '#6b7280', fontWeight: 500,
              }}
            >
              Clear
            </button>
            <button
              type="submit"
              disabled={pin.length === 0 || loading}
              style={{
                flex: 2, padding: '12px', borderRadius: 8, border: 'none',
                background: pin.length > 0 && !loading ? '#51C083' : '#d1d5db',
                color: '#fff', fontSize: 14, fontWeight: 700,
                cursor: pin.length > 0 && !loading ? 'pointer' : 'default',
                transition: 'background 0.15s',
              }}
            >
              {loading ? 'Checking…' : 'Enter →'}
            </button>
          </div>
        </form>
      </div>

      <p style={{ marginTop: 24, fontSize: 11, color: 'rgba(255,255,255,0.35)' }}>
        Internal use only · Kit-operated
      </p>
    </div>
  );
}
