/**
 * Display formatting helpers
 */

/**
 * Format currency: $1,240 (no cents unless non-zero cents)
 */
export function formatCurrency(n: number | null | undefined): string {
  if (n == null) return '—';
  const rounded = Math.abs(n) % 1 === 0;
  const formatted = rounded
    ? Math.abs(n).toLocaleString('en-US')
    : Math.abs(n).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return `${n < 0 ? '-' : ''}$${formatted}`;
}

/**
 * Format timestamp: relative if <24hrs ("2h ago"), absolute beyond ("Apr 28 9:14am ET")
 */
export function formatTime(iso: string | null | undefined): string {
  if (!iso) return '—';
  const d = new Date(iso);
  const nowMs = Date.now();
  const diffMs = nowMs - d.getTime();
  const diffMin = Math.floor(diffMs / 60000);
  const diffHr = Math.floor(diffMin / 60);

  if (diffMs < 0) {
    // Future (shouldn't happen normally)
    return d.toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }) + ' ET';
  }

  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHr < 24) {
    const remMin = diffMin % 60;
    return remMin > 0 ? `${diffHr}h ${remMin}m ago` : `${diffHr}h ago`;
  }

  // Absolute
  return d.toLocaleString('en-US', {
    timeZone: 'America/New_York',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).replace(',', '') + ' ET';
}

/**
 * Wait time string: "47 min" or "1h 12m"
 */
export function waitTime(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${mins}m`;
  return `${Math.floor(mins / 60)}h ${mins % 60}m`;
}

/**
 * Shorten booking ID to last 8 chars
 */
export function shortId(id: string): string {
  return id.slice(-8).toUpperCase();
}

/**
 * Capitalize service type display
 */
export function formatService(s: string | null | undefined): string {
  if (!s) return '—';
  return s.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}
