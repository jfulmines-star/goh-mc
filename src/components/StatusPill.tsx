import type { BookingStatus } from '../types/mc';

const STATUS_CONFIG: Record<BookingStatus, { label: string; bg: string; color: string; border: string }> = {
  pending: { label: 'Pending', bg: '#fffbeb', color: '#b45309', border: '#fde68a' },
  accepted: { label: 'Accepted', bg: '#eff6ff', color: '#1d4ed8', border: '#bfdbfe' },
  in_progress: { label: 'In Progress', bg: '#f0fdf4', color: '#15803d', border: '#bbf7d0' },
  pending_approval: { label: 'Pending Approval', bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' },
  completed: { label: 'Completed', bg: '#f9fafb', color: '#374151', border: '#e5e7eb' },
  disputed: { label: 'Disputed', bg: '#fef2f2', color: '#b91c1c', border: '#fecaca' },
  cancelled: { label: 'Cancelled', bg: '#f9fafb', color: '#9ca3af', border: '#e5e7eb' },
};

interface Props {
  status: BookingStatus | string;
  size?: 'sm' | 'md';
}

export function StatusPill({ status, size = 'sm' }: Props) {
  const cfg = STATUS_CONFIG[status as BookingStatus] ?? {
    label: status,
    bg: '#f9fafb',
    color: '#6b7280',
    border: '#e5e7eb',
  };

  const px = size === 'sm' ? '7px' : '10px';
  const py = size === 'sm' ? '2px' : '4px';
  const fontSize = size === 'sm' ? 11 : 12;

  return (
    <span
      style={{
        display: 'inline-block',
        background: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        borderRadius: 999,
        padding: `${py} ${px}`,
        fontSize,
        fontWeight: 700,
        whiteSpace: 'nowrap',
      }}
    >
      {cfg.label}
    </span>
  );
}
