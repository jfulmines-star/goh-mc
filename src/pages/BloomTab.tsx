import { useState, useEffect, useCallback } from 'react';
import { getBloom, sendBloom } from '../lib/api';
import type { Booking } from '../types/mc';
import { SkeletonCard } from '../components/SkeletonRow';
import { formatCurrency, formatTime, formatService } from '../lib/format';

export function BloomTab() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [bloomSentThisWeek, setBloomSentThisWeek] = useState(0);
  const [bloomColumnExists, setBloomColumnExists] = useState(true);
  const [note, setNote] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [sending, setSending] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBloom();
      setBookings(data.bookings as Booking[]);
      setBloomSentThisWeek(data.bloomSentThisWeek);
      setBloomColumnExists(data.bloomColumnExists);
      setNote(data.note ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  function showToast(msg: string) {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(null), 3500);
  }

  async function handleFireBloom(bookingId: string) {
    setSending(bookingId);
    try {
      const data = await sendBloom(bookingId);
      showToast(data.message ?? 'Coming soon — Bloom send endpoint TBD');
    } catch {
      showToast('Bloom send endpoint TBD');
    } finally {
      setSending(null);
    }
  }

  return (
    <div style={{ padding: '24px', maxWidth: 900 }}>
      {/* Toast */}
      {toastMsg && (
        <div style={{
          position: 'fixed', bottom: 24, right: 24, background: '#111827', color: '#fff',
          padding: '12px 20px', borderRadius: 8, fontSize: 13, fontWeight: 500,
          zIndex: 1000, boxShadow: '0 4px 12px rgba(0,0,0,0.2)',
        }}>
          {toastMsg}
        </div>
      )}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 20 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#111827' }}>Bloom</h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280' }}>Post-service outreach — review + referral</p>
        </div>
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '10px 16px', textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 22, fontWeight: 900, color: '#16a34a' }}>{bloomSentThisWeek}</p>
          <p style={{ margin: '2px 0 0', fontSize: 11, color: '#16a34a', fontWeight: 600 }}>Sent this week</p>
        </div>
      </div>

      {/* Note */}
      {!bloomColumnExists && note && (
        <div style={{ background: '#fffbeb', border: '1px solid #fde68a', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#92400e' }}>
          ⚠️ {note}
        </div>
      )}

      {/* Error */}
      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#b91c1c' }}>
          {error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {/* Table */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          {[1, 2, 3, 4].map(i => <SkeletonCard key={i} height={52} />)}
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div style={{ background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: 8, padding: '32px', textAlign: 'center' }}>
          <span style={{ fontSize: 24 }}>🌸</span>
          <p style={{ margin: '8px 0 0', fontSize: 14, fontWeight: 600, color: '#166534' }}>All blooms sent!</p>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#4ade80' }}>No pending post-service outreach</p>
        </div>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['Resident', 'ZIP', 'Service', 'Completed', 'Price', 'Action'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bookings.map(b => {
                const resident = (b.resident_profiles as { first_name?: string } | null)?.first_name ?? '—';
                return (
                  <tr key={b.id} style={{ borderBottom: '1px solid #f3f4f6' }}>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#111827' }}>{resident}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{b.zip ?? '—'}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{formatService(b.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280' }}>{formatTime(b.approved_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600 }}>{formatCurrency(b.price)}</td>
                    <td style={{ padding: '10px 12px' }}>
                      <button
                        onClick={() => void handleFireBloom(b.id)}
                        disabled={sending === b.id}
                        style={{
                          padding: '5px 14px',
                          borderRadius: 6,
                          border: 'none',
                          background: '#16a34a',
                          color: '#fff',
                          fontSize: 12,
                          fontWeight: 600,
                          cursor: sending === b.id ? 'default' : 'pointer',
                          opacity: sending === b.id ? 0.6 : 1,
                        }}
                      >
                        {sending === b.id ? '…' : '🌸 Fire Bloom'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
