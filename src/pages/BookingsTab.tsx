import { useState, useEffect, useCallback } from 'react';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { getBookings } from '../lib/api';
import type { Booking } from '../types/mc';
import { StatusPill } from '../components/StatusPill';
import { BookingDrawer } from '../components/BookingDrawer';
import { SkeletonRow } from '../components/SkeletonRow';
import { formatCurrency, formatTime, shortId, formatService } from '../lib/format';

// Filters per spec: All/Active/Completed/Pending + service All/Lawn Cuts/Landscaping
const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Completed' },
  { value: 'pending', label: 'Pending' },
  { value: 'disputed', label: 'Disputed' },
  { value: 'cancelled', label: 'Cancelled' },
];

const SERVICE_OPTIONS = [
  { value: 'all', label: 'All Services' },
  { value: 'lawn_cut', label: 'Lawn Cuts' },
  { value: 'landscaping', label: 'Landscaping' },
];

const PAGE_SIZE = 25;

type BookingPeriod = 'today' | 'month' | 'all';

export function BookingsTab() {
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [total, setTotal] = useState(0);
  const [totals, setTotals] = useState<{ count: number; gmv: number; gohtake: number } | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [period, setPeriod] = useState<BookingPeriod>('all');

  // Keyset pagination: cursor stack
  const [cursorStack, setCursorStack] = useState<string[]>([]); // stack of prev cursors
  const [currentCursor, setCurrentCursor] = useState<string | undefined>(undefined);
  const [nextCursor, setNextCursor] = useState<string | null>(null);

  const [filters, setFilters] = useState({
    status: 'all',
    service: 'all',
  });

  const load = useCallback(async (cursor?: string) => {
    setLoading(true);
    setError(null);
    try {
      const data = await getBookings({
        status: filters.status !== 'all' ? filters.status : undefined,
        service: filters.service !== 'all' ? filters.service : undefined,
        cursor,
        limit: PAGE_SIZE,
        period: period !== 'all' ? period : undefined,
      });
      setBookings(data.bookings);
      setTotal(data.total);
      setNextCursor(data.nextCursor);
      setTotals(data.totals ?? null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load bookings');
    } finally {
      setLoading(false);
    }
  }, [filters, period]);

  // Reset pagination when filters or period change
  useEffect(() => {
    setCursorStack([]);
    setCurrentCursor(undefined);
    setNextCursor(null);
    void load(undefined);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filters, period]);

  function handleNext() {
    if (!nextCursor) return;
    if (currentCursor) setCursorStack(prev => [...prev, currentCursor]);
    setCurrentCursor(nextCursor);
    void load(nextCursor);
  }

  function handlePrev() {
    if (cursorStack.length === 0) return;
    const stack = [...cursorStack];
    const prev = stack.pop();
    setCursorStack(stack);
    setCurrentCursor(prev);
    void load(prev);
  }

  const inputStyle: React.CSSProperties = {
    padding: '6px 10px',
    borderRadius: 6,
    border: '1px solid #1a2f45',
    fontSize: 13,
    background: '#0d1a2a',
    color: '#e2e8f0',
    cursor: 'pointer',
  };

  const isFirstPage = cursorStack.length === 0 && !currentCursor;
  const page = cursorStack.length + 1;

  return (
    <div style={{ padding: '24px' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800, color: '#e2e8f0' }}>Bookings</h2>
          <p style={{ margin: '2px 0 0', fontSize: 13, color: '#4a6580' }}>{total.toLocaleString()} total</p>
        </div>
      </div>

      {/* Period toggle */}
      <div style={{ display: 'flex', gap: 6, marginBottom: 12 }}>
        {(['today', 'month', 'all'] as BookingPeriod[]).map(p => {
          const labels: Record<BookingPeriod, string> = { today: 'Today', month: 'This Month', all: 'All Time' };
          return (
            <button
              key={p}
              onClick={() => setPeriod(p)}
              style={{
                background: period === p ? '#1a2f45' : 'none',
                border: '1px solid #1a2f45',
                borderRadius: 6,
                padding: '5px 14px',
                cursor: 'pointer',
                color: period === p ? '#e2e8f0' : '#4a6580',
                fontSize: 12,
                fontWeight: period === p ? 700 : 400,
              }}
            >
              {labels[p]}
            </button>
          );
        })}
      </div>

      {/* Stats bar */}
      {totals && (
        <div style={{
          display: 'flex', gap: 16, marginBottom: 14,
          background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, padding: '10px 16px',
          flexWrap: 'wrap',
        }}>
          <span style={{ fontSize: 13, color: '#94a3b8' }}>
            <span style={{ fontWeight: 700, color: '#e2e8f0' }}>{totals.count.toLocaleString()}</span>
            {' bookings'}
          </span>
          <span style={{ color: '#1a2f45' }}>|</span>
          <span style={{ fontSize: 13, color: '#94a3b8' }}>
            {'GMV: '}<span style={{ fontWeight: 700, color: '#4ade80' }}>${totals.gmv.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </span>
          <span style={{ color: '#1a2f45' }}>|</span>
          <span style={{ fontSize: 13, color: '#94a3b8' }}>
            {'GoH Take: '}<span style={{ fontWeight: 700, color: '#60a5fa' }}>${totals.gohtake.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</span>
          </span>
        </div>
      )}

      {/* Filters */}
      <div style={{ display: 'flex', gap: 12, marginBottom: 16, flexWrap: 'wrap', alignItems: 'flex-end' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Status</label>
          <select
            value={filters.status}
            onChange={e => setFilters(f => ({ ...f, status: e.target.value }))}
            style={{ ...inputStyle, minWidth: 130 }}
          >
            {STATUS_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
          <label style={{ fontSize: 11, fontWeight: 600, color: '#4a6580', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Service</label>
          <select
            value={filters.service}
            onChange={e => setFilters(f => ({ ...f, service: e.target.value }))}
            style={{ ...inputStyle, minWidth: 150 }}
          >
            {SERVICE_OPTIONS.map(o => (
              <option key={o.value} value={o.value}>{o.label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      {loading && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          {[...Array(5)].map((_, i) => <SkeletonRow key={i} />)}
        </div>
      )}

      {!loading && error && (
        <div style={{ background: '#2a1010', border: '1px solid #7f1d1d', borderRadius: 8, padding: '12px 16px', color: '#f87171', fontSize: 13 }}>
          {error}
        </div>
      )}

      {!loading && !error && bookings.length === 0 && (
        <div style={{ background: '#0d1a2a', border: '1px solid #1a2f45', borderRadius: 8, padding: '32px', textAlign: 'center', color: '#4a6580', fontSize: 13 }}>
          No bookings found
        </div>
      )}

      {!loading && !error && bookings.length > 0 && (
        <div style={{ background: '#111f30', border: '1px solid #1a2f45', borderRadius: 8, overflow: 'hidden' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse' }}>
            <thead>
              <tr style={{ background: '#0d1a2a' }}>
                {['ID', 'Created', 'Address', 'Service', 'Price', 'Status', 'Provider'].map(h => (
                  <th key={h} style={{ padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#4a6580', textAlign: 'left', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {bookings.map(b => {
                const provider = (b.provider_profiles as { gamertag?: string } | null)?.gamertag ?? 'Unmatched';
                const street = b.address?.split(',')[0] ?? '—';
                return (
                  <tr
                    key={b.id}
                    onClick={() => setSelectedId(b.id)}
                    style={{ borderTop: '1px solid #1a2f45', cursor: 'pointer' }}
                    onMouseEnter={e => (e.currentTarget.style.background = '#0d1a2a')}
                    onMouseLeave={e => (e.currentTarget.style.background = '')}
                  >
                    <td style={{ padding: '10px 12px', fontSize: 11, color: '#4a6580', fontFamily: 'monospace' }}>{shortId(b.id)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#4a6580', whiteSpace: 'nowrap' }}>{formatTime(b.created_at)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, color: '#e2e8f0', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{street}</td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: '#94a3b8' }}>{formatService(b.service_type)}</td>
                    <td style={{ padding: '10px 12px', fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>{formatCurrency(b.price)}</td>
                    <td style={{ padding: '10px 12px' }}><StatusPill status={b.status} /></td>
                    <td style={{ padding: '10px 12px', fontSize: 12, color: provider === 'Unmatched' ? '#4a6580' : '#94a3b8', fontStyle: provider === 'Unmatched' ? 'italic' : 'normal' }}>{provider}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      {/* Pagination */}
      {!loading && (bookings.length > 0 || cursorStack.length > 0) && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12, justifyContent: 'flex-end' }}>
          <span style={{ fontSize: 12, color: '#4a6580' }}>Page {page}</span>
          <button
            onClick={handlePrev}
            disabled={isFirstPage}
            style={{
              background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '5px 10px',
              cursor: isFirstPage ? 'not-allowed' : 'pointer', color: isFirstPage ? '#1a2f45' : '#94a3b8',
              display: 'flex', alignItems: 'center',
            }}
          >
            <ChevronLeft size={14} />
          </button>
          <button
            onClick={handleNext}
            disabled={!nextCursor}
            style={{
              background: 'none', border: '1px solid #1a2f45', borderRadius: 6, padding: '5px 10px',
              cursor: !nextCursor ? 'not-allowed' : 'pointer', color: !nextCursor ? '#1a2f45' : '#94a3b8',
              display: 'flex', alignItems: 'center',
            }}
          >
            <ChevronRight size={14} />
          </button>
        </div>
      )}

      <BookingDrawer
        bookingId={selectedId}
        onClose={() => setSelectedId(null)}
      />
    </div>
  );
}

// Suppress unused import lint
void Search;
