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
    } catch (err) {
      setError('Invalid PIN. Try again.');
      setPin('');
    } finally {
      setLoading(false);
    }
  }

  function handleDigit(d: string) {
    if (pin.length < 8) setPin(p => p + d);
  }

  function handleClear() {
    setPin('');
    setError(null);
  }

  return (
    <div style={{
      minHeight: '100vh',
      background: '#fff',
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      padding: '32px',
    }}>
      <div style={{ textAlign: 'center', marginBottom: 40 }}>
        <span style={{ fontSize: 40 }}>🏡</span>
        <h1 style={{ margin: '12px 0 4px', fontSize: 22, fontWeight: 900, color: '#111827' }}>Mission Control</h1>
        <p style={{ margin: 0, fontSize: 14, color: '#6b7280' }}>Game of Homes · Internal Operations</p>
      </div>

      <form onSubmit={e => void handleSubmit(e)} style={{ width: '100%', maxWidth: 280 }}>
        {/* PIN display */}
        <div style={{
          display: 'flex',
          justifyContent: 'center',
          gap: 10,
          marginBottom: 24,
        }}>
          {Array.from({ length: Math.max(pin.length, 4) }).map((_, i) => (
            <div
              key={i}
              style={{
                width: 14,
                height: 14,
                borderRadius: '50%',
                background: i < pin.length ? '#16a34a' : '#e5e7eb',
                transition: 'background 0.15s',
              }}
            />
          ))}
        </div>

        {/* Hidden input for keyboard entry */}
        <input
          type="password"
          value={pin}
          onChange={e => setPin(e.target.value.replace(/\D/g, '').slice(0, 8))}
          autoFocus
          inputMode="numeric"
          style={{
            position: 'absolute',
            opacity: 0,
            width: 1,
            height: 1,
            pointerEvents: 'none',
          }}
        />

        {/* Numeric pad */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 10, marginBottom: 16 }}>
          {['1','2','3','4','5','6','7','8','9','','0','⌫'].map((d, i) => {
            if (d === '') return <div key={i} />;
            return (
              <button
                key={d}
                type={d === '⌫' ? 'button' : 'button'}
                onClick={() => {
                  if (d === '⌫') setPin(p => p.slice(0, -1));
                  else handleDigit(d);
                }}
                style={{
                  padding: '16px',
                  borderRadius: 10,
                  border: '1px solid #e5e7eb',
                  background: '#f9fafb',
                  fontSize: d === '⌫' ? 20 : 18,
                  fontWeight: d === '⌫' ? 400 : 700,
                  cursor: 'pointer',
                  color: '#111827',
                  transition: 'all 0.1s',
                }}
                onMouseDown={e => (e.currentTarget.style.background = '#f3f4f6')}
                onMouseUp={e => (e.currentTarget.style.background = '#f9fafb')}
              >
                {d}
              </button>
            );
          })}
        </div>

        {/* Error */}
        {error && (
          <p style={{ textAlign: 'center', fontSize: 13, color: '#b91c1c', marginBottom: 12 }}>{error}</p>
        )}

        {/* Submit */}
        <div style={{ display: 'flex', gap: 8 }}>
          <button
            type="button"
            onClick={handleClear}
            style={{
              flex: 1,
              padding: '12px',
              borderRadius: 8,
              border: '1px solid #e5e7eb',
              background: '#fff',
              fontSize: 14,
              cursor: 'pointer',
              color: '#6b7280',
            }}
          >
            Clear
          </button>
          <button
            type="submit"
            disabled={pin.length === 0 || loading}
            style={{
              flex: 2,
              padding: '12px',
              borderRadius: 8,
              border: 'none',
              background: pin.length > 0 && !loading ? '#16a34a' : '#d1d5db',
              color: '#fff',
              fontSize: 14,
              fontWeight: 700,
              cursor: pin.length > 0 && !loading ? 'pointer' : 'default',
              transition: 'background 0.15s',
            }}
          >
            {loading ? 'Checking…' : 'Enter →'}
          </button>
        </div>
      </form>
    </div>
  );
}
