import { useState, useEffect } from 'react';
import { X, ExternalLink } from 'lucide-react';
import { getBooking } from '../lib/api';
import type { Booking } from '../types/mc';
import { StatusPill } from './StatusPill';
import { formatCurrency, formatTime, formatService } from '../lib/format';

interface Props {
  bookingId: string | null;
  onClose: () => void;
}

export function BookingDrawer({ bookingId, onClose }: Props) {
  const [booking, setBooking] = useState<Booking | null>(null);
  const [loading, setLoading] = useState(false);
  const [enlargedPhoto, setEnlargedPhoto] = useState<string | null>(null);

  useEffect(() => {
    if (!bookingId) { setBooking(null); return; }
    setLoading(true);
    getBooking(bookingId)
      .then(({ booking: b }) => setBooking(b))
      .catch(console.error)
      .finally(() => setLoading(false));
  }, [bookingId]);

  if (!bookingId) return null;

  return (
    <>
      {/* Overlay */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.3)',
          zIndex: 100,
        }}
      />

      {/* Drawer */}
      <div style={{
        position: 'fixed', top: 0, right: 0, bottom: 0,
        width: Math.min(520, window.innerWidth),
        background: '#fff',
        boxShadow: '-4px 0 24px rgba(0,0,0,0.12)',
        zIndex: 101,
        overflowY: 'auto',
        display: 'flex',
        flexDirection: 'column',
      }}>
        {/* Header */}
        <div style={{ padding: '20px 24px', borderBottom: '1px solid #e5e7eb', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <h3 style={{ margin: 0, fontSize: 16, fontWeight: 700, color: '#111827' }}>Booking Detail</h3>
          <button onClick={onClose} style={{ background: 'none', border: 'none', cursor: 'pointer', padding: 4 }}>
            <X size={20} color="#6b7280" />
          </button>
        </div>

        {/* Content */}
        <div style={{ padding: '24px', flex: 1 }}>
          {loading && (
            <div style={{ color: '#6b7280', fontSize: 14 }}>Loading…</div>
          )}
          {!loading && booking && (
            <DrawerContent booking={booking} onEnlargePhoto={setEnlargedPhoto} />
          )}
        </div>
      </div>

      {/* Photo lightbox */}
      {enlargedPhoto && (
        <div
          onClick={() => setEnlargedPhoto(null)}
          style={{
            position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.8)',
            zIndex: 200, display: 'flex', alignItems: 'center', justifyContent: 'center',
            cursor: 'pointer',
          }}
        >
          <img src={enlargedPhoto} alt="enlarged" style={{ maxWidth: '90vw', maxHeight: '90vh', borderRadius: 8 }} />
        </div>
      )}
    </>
  );
}

function DrawerContent({ booking, onEnlargePhoto }: { booking: Booking; onEnlargePhoto: (url: string) => void }) {
  const provider = booking.provider_profiles?.gamertag ?? 'Unmatched';
  const resident = booking.resident_profiles?.first_name ?? '—';

  function Row({ label, value }: { label: string; value: React.ReactNode }) {
    return (
      <div style={{ display: 'flex', gap: 12, marginBottom: 12, alignItems: 'flex-start' }}>
        <span style={{ fontSize: 12, color: '#9ca3af', width: 140, flexShrink: 0, paddingTop: 1 }}>{label}</span>
        <span style={{ fontSize: 13, color: '#111827', fontWeight: 500, flex: 1 }}>{value}</span>
      </div>
    );
  }

  function Section({ title, children }: { title: string; children: React.ReactNode }) {
    return (
      <div style={{ marginBottom: 24 }}>
        <p style={{ fontSize: 11, fontWeight: 700, color: '#9ca3af', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12 }}>{title}</p>
        {children}
      </div>
    );
  }

  return (
    <div>
      <Section title="Overview">
        <Row label="ID" value={<span style={{ fontFamily: 'monospace', fontSize: 12 }}>{booking.id}</span>} />
        <Row label="Status" value={<StatusPill status={booking.status} />} />
        <Row label="Address" value={booking.address} />
        <Row label="ZIP" value={booking.zip ?? '—'} />
        <Row label="Service" value={formatService(booking.service_type)} />
        <Row label="Price" value={<strong>{formatCurrency(booking.price)}</strong>} />
        <Row label="Provider" value={provider} />
        <Row label="Resident" value={resident} />
      </Section>

      <Section title="Timestamps">
        <Row label="Booked at" value={formatTime(booking.created_at)} />
        <Row label="Accepted at" value={booking.status !== 'pending' ? formatTime(booking.updated_at) : '—'} />
        <Row label="Before photo" value={formatTime(booking.before_photo_taken_at) || 'Not recorded'} />
        <Row label="After photo" value={formatTime(booking.after_photo_taken_at) || 'Not recorded'} />
        <Row label="Approved at" value={formatTime(booking.approved_at) || '—'} />
        <Row label="Charged at" value={formatTime(booking.charged_at) || '—'} />
      </Section>

      {(booking.before_photo_url || booking.after_photo_url) && (
        <Section title="Photos">
          <div style={{ display: 'flex', gap: 12 }}>
            {booking.before_photo_url && (
              <div>
                <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 6 }}>Before</p>
                <img
                  src={booking.before_photo_url}
                  alt="before"
                  onClick={() => onEnlargePhoto(booking.before_photo_url!)}
                  style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 6, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                />
              </div>
            )}
            {booking.after_photo_url && (
              <div>
                <p style={{ fontSize: 11, color: '#6b7280', marginBottom: 6 }}>After</p>
                <img
                  src={booking.after_photo_url}
                  alt="after"
                  onClick={() => onEnlargePhoto(booking.after_photo_url!)}
                  style={{ width: 120, height: 90, objectFit: 'cover', borderRadius: 6, border: '1px solid #e5e7eb', cursor: 'pointer' }}
                />
              </div>
            )}
          </div>
        </Section>
      )}

      <Section title="Location">
        <Row label="Before coords" value={
          booking.before_lat ? `${booking.before_lat}, ${booking.before_lng}` : '—'
        } />
        <Row label="After coords" value={
          booking.after_lat ? `${booking.after_lat}, ${booking.after_lng}` : '—'
        } />
        <Row label="Geo flagged" value={
          booking.after_photo_geo_flagged
            ? <span style={{ color: '#b45309' }}>⚠️ Yes — photo taken &gt;150m from address</span>
            : 'No'
        } />
      </Section>

      {booking.stripe_payment_intent_id && (
        <Section title="Payment">
          <Row label="Stripe intent" value={
            <a
              href={`https://dashboard.stripe.com/payments/${booking.stripe_payment_intent_id}`}
              target="_blank"
              rel="noreferrer"
              style={{ color: '#16a34a', display: 'flex', alignItems: 'center', gap: 4, textDecoration: 'none', fontSize: 13 }}
            >
              {booking.stripe_payment_intent_id.slice(0, 20)}… <ExternalLink size={12} />
            </a>
          } />
        </Section>
      )}

      {booking.dispute_reason && (
        <Section title="Dispute">
          <div style={{ background: '#fef2f2', border: '1px solid #fecaca', borderRadius: 8, padding: '12px 16px', fontSize: 13, color: '#b91c1c' }}>
            {booking.dispute_reason}
          </div>
        </Section>
      )}
    </div>
  );
}
