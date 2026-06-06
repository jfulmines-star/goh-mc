/**
 * src/lib/serviceColors.ts — Service type color map.
 * Extensible: new service types auto-inherit default style.
 * Never hardcode service names in components — always read from this map.
 *
 * Color identity rules (NON-NEGOTIABLE):
 * RESIDENTS = #10b981 (emerald) — NEVER use for anything else
 * PROVIDERS = #f97316 (orange) — NEVER use for anything else
 * SUCCESS/POSITIVE = #51C083 (brand green)
 * WARNING = #f59e0b (amber)
 */

export interface ServiceColorConfig {
  bg: string;
  color: string;
  label: string;
}

const SERVICE_COLORS: Record<string, ServiceColorConfig> = {
  lawn: {
    bg: 'rgba(81,192,131,0.15)',
    color: '#51C083',
    label: 'Lawn',
  },
  lawn_cut: {
    bg: 'rgba(81,192,131,0.15)',
    color: '#51C083',
    label: 'Lawn Cut',
  },
  spring_cleanup: {
    bg: 'rgba(16,185,129,0.15)',
    color: '#10b981',
    label: 'Spring Cleanup',
  },
  landscaping: {
    bg: 'rgba(74,222,128,0.15)',
    color: '#4ade80',
    label: 'Landscaping',
  },
  car_detailing: {
    bg: 'rgba(96,165,250,0.15)',
    color: '#60a5fa',
    label: 'Car Detailing',
  },
  gutters: {
    bg: 'rgba(251,191,36,0.15)',
    color: '#fbbf24',
    label: 'Gutters',
  },
  deck_staining: {
    bg: 'rgba(167,139,250,0.15)',
    color: '#a78bfa',
    label: 'Deck Staining',
  },
};

const DEFAULT_SERVICE_COLOR: ServiceColorConfig = {
  bg: 'rgba(148,163,184,0.15)',
  color: '#94a3b8',
  label: 'Service',
};

/** Get color config for a service type. Unknown types get default style (no code change needed). */
export function getServiceColor(serviceType: string | null | undefined): ServiceColorConfig {
  if (!serviceType) return DEFAULT_SERVICE_COLOR;
  return SERVICE_COLORS[serviceType.toLowerCase()] ?? { ...DEFAULT_SERVICE_COLOR, label: formatServiceLabel(serviceType) };
}

/** Format a service type slug to a readable label. */
export function formatServiceLabel(serviceType: string | null | undefined): string {
  if (!serviceType) return 'Unknown';
  if (SERVICE_COLORS[serviceType]) return SERVICE_COLORS[serviceType].label;
  // Auto-format: lawn_cut → Lawn Cut
  return serviceType
    .split('_')
    .map(w => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

export { SERVICE_COLORS };
