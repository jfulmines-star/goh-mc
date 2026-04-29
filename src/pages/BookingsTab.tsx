import { useState, useEffect, useCallback } from 'react';
import { Search } from 'lucide-react';
import { getBookings } from '../lib/api';
import type { Booking } from '../types/mc';
import { StatusPill } from '../components/StatusPill';
import { BookingDrawer } from '../components/BookingDrawer';
import { SkeletonRow } from '../components/SkeletonRow';
import { formatCurrency, formatTime, shortId, formatService } from '../lib/format';

const STATUS_OPTIONS = ['all', 'pending', 'accepted', 'in_progress', 'pending_approval', 'completed', 'disputed', 'cancelled'];
const DATE_OPTIONS = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
];
const SERVICE_OPTIONS = ['all', 'lawn', 'snow', 'spring_cleanup'];

export function BookingsTab() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    status: 'all',
    dateRange: 'all',
    service: 'all',
    zip: '',
    search: '',
  });

  const LIMIT = 20;

  const load = useCallback(async (pg: number = page) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBookings({ ...filters, page: pg, limit: LIMIT });
      setBookings(data.bookings);
      setTotal(data.total);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void load(1);
    setPage(1);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters]);

  function Select({ label, value, options, onChange }: {
    label: string; value: string;
    options: string[] | { value: string; label: string }[];
    onChange: (v: string) => void;
  }) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
        <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</label>
        <select
          value={value}
          onChange={e => onChange(e.target.value)}
          style={{
            padding: '6px 10px', borderRadius: 6, border: '1px solid #e5e7eb',
            fontSize: 13, background: '#fff', color: '#111827', cursor: 'pointer', minWidth: 120,
          }}
        >
          {options.map(o => {
            const val = typeof o === 'string' ? o : o.value;
            const lbl = typeof o === 'string' ? (o === 'all' ? 'All' : o.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase())) : o.label;
            return <option key={val} value={val}>{lbl}</option>;
          })}
        </select>
      </div>
    );
  }

  const pages = Math.ceil(total / LIMIT);

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#111827' }}>Bookings</h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#6b7280' }}>{total.toLocaleString()} total</p>
        </div>
      </div>

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 16, alignItems: 'flex-end' }}>
        <Select label="Status" value={filters.status} options={STATUS_OPTIONS} onChange={v => setFilters(f => ({ ...f, status: v }))} />
        <Select label="Date Range" value={filters.dateRange} options={DATE_OPTIONS} onChange={v => setFilters(f => ({ ...f, dateRange: v }))} />
        <Select label="Service" value={filters.service} options={SERVICE_OPTIONS} onChange={v => setFilters(f => ({ ...f, service: v }))} />

        {/* ZIP */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em' }}>ZIP</label>
          <input
            type="text"
            value={filters.zip}
            onChange={e => setFilters(f => ({ ...f, zip: e.target.value }))}
            placeholder="14222"
            style={{ padding: '6px 10px', borderRadius: 6, border: '1px solid #e5e7eb', fontSize: 13, width: 80 }}
          />
        </div>

        {/* Search */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, flex: 1, minWidth: 200 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#6b7280', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Search</label>
          <div style={{ position: 'relative' }}>
            <Search size={14} style={{ position: 'absolute', left: 9, top: '50%', transform: 'translateY(-50%)', color: '#9ca3af' }} />
            <input
              type="text"
              value={filters.search}
              onChange={e => setFilters(f => ({ ...f, search: e.target.value }))}
              placeholder="Address or booking ID"
              style={{ padding: '6px 10px 6px 28px', borderRadius: 6, border: '1px solid #e5e7eb', fontSize: 13, width: '100%' }}
            />
          </div>
        </div>
      </div>

      {/* Error */}
      {error && (
        <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#b91c1c' }}>
          {error} — <button onClick={() => void load()} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#b91c1c', textDecoration: 'underline' }}>retry</button>
        </div>
      )}

      {/* Table */}
      <div style={{ background: '#fff', border: '1px solid #e5e7eb', borderRadius: 8, overflow: 'hidden' }}>
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', minWidth: 900 }}>
            <thead>
              <tr style={{ background: '#f9fafb' }}>
                {['ID', 'Date', 'Address', 'ZIP', 'Service', 'Price', 'Status', 'Provider', 'Resident', 'Booked At', 'Completed', 'Charged'].map(h => (
                  <th key={h} style={{ padding: '10px 12px', fontSize: 11, fontWeight: 600, color: '#6b7280', textAlign: 'left', whiteSpace: 'nowrap', borderBottom: '1px solid #e5e7eb' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && <SkeletonRow cols={12} rows={8} />}
              {!loading && bookings.length === 0 && (
                <tr>
                  <td colSpan={12} style={{ padding: '32px', textAlign: 'center', color: '#9ca3af', fontSize: 13 }}>
                    No bookings found
                  </td>
                </tr>
              )}
              {!loading && bookings.map(b => {
                const provider = (b.provider_profiles as { gamertag?: string } | null)?.gamertag ?? '—';
                const resident = (b.resident_profiles as { first_name?: string } | null)?.first_name ?? '—';
                const street = b.address?.split(',')[0] ?? '—';
                return (
                  <tr
                    key={b.id}
                    onClick={() => setSelectedId(b.id)}
                    style={{ borderBottom: '1px solid #f3f4f6', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#f9fafb')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 12, fontFamily: 'monospace', color: '#6b7280' }}>{shortId(b.id)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>
                      {new Date(b.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#111827', maxWidth: 160, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{b.zip ?? '—'}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151', whiteSpace: 'nowrap' }}>{formatService(b.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>{formatCurrency(b.price)}</td>
                    <td style={{ padding: '10px 12px' }}><StatusPill status={b.status} /></td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{provider}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#374151' }}>{resident}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>{formatTime(b.created_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#6b7280', whiteSpace: 'nowrap' }}>{b.approved_at ? formatTime(b.approved_at) : '—'}</td>
                    <td style={{ padding: '10px 12px', fontSize: 16, textAlign: 'center' }}>{b.charged_at ? '✅' : '❌'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Pagination */}
      {pages > 1 && (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 16 }}>
          <button
            onClick={() => { const np = Math.max(1, page - 1); setPage(np); void load(np); }}
            disabled={page === 1}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #e5e7eb', background: '#fff', cursor: page === 1 ? 'default' : 'pointer', fontSize: 13, color: page === 1 ? '#d1d5db' : '#374151' }}
          >
            ← Prev
          </button>
          <span style={{ fontSize: 13, color: '#6b7280' }}>Page {page} of {pages}</span>
          <button
            onClick={() => { const np = Math.min(pages, page + 1); setPage(np); void load(np); }}
            disabled={page === pages}
            style={{ padding: '6px 14px', borderRadius: 6, border: '1px solid #e5e7eb', background: '#fff', cursor: page === pages ? 'default' : 'pointer', fontSize: 13, color: page === pages ? '#d1d5db' : '#374151' }}
          >
            Next →
          </button>
        </div>
      )}

      <BookingDrawer bookingId={selectedId} onClose={() => setSelectedId(null)} />
    </div>
  );
}
