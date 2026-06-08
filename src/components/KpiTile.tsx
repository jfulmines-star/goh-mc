/**
 * KpiTile.tsx — KPI tile with data integrity rules.
 * 
 * Data integrity rules (MANDATORY):
 * 1. Zero-denominator guard: if denominator=0 or n<3 → show "—" not +∞%
 * 2. Small-N suppression: show fraction "6 of 7" not % until N≥20
 * 3. n=X annotation: grey (n=X) on any stat where N<25
 * 4. Provider Active(30d): accepted ≥1 job in last 30 days — NOT raw count
 * 
 * Color rules (NON-NEGOTIABLE):
 * RESIDENTS = #10b981 (emerald) — NEVER use for anything else
 * PROVIDERS = #f97316 (orange) — NEVER use for anything else
 * SUCCESS/POSITIVE = #51C083 (brand green)
 * WARNING = #f59e0b (amber)
 *
 * Tufte compliance:
 * - sparkline prop adds trend context to bare numbers
 * - No redundant encoding beyond value + delta
 */
import React from 'react';

export interface KpiTileProps {
  label: string;
  value: string | number | null;
  /** Delta vs comparison period. Null = no delta badge. "—" = suppressed. */
  delta?: string | null;
  deltaLabel?: string; // e.g. "vs last Sat"
  /** If N<25, show grey (n=X) annotation */
  sampleN?: number;
  /** If true, show alert state (red border) */
  alert?: boolean;
  /** Small subtitle below value */
  subtitle?: string;
  /** Custom icon (lucide React element) */
  icon?: React.ReactNode;
  /** Color for label icon accent (e.g. #10b981 for residents, #f97316 for providers) */
  accentColor?: string;
  /** Loading state — shows skeleton */
  loading?: boolean;
  /** Stale data badge */
  stale?: boolean;
  /** Whether cached */
  cached?: boolean;
  /** Custom CSS class */
  className?: string;
  onClick?: () => void;
  /**
   * Tufte sparkline: array of numbers representing recent trend.
   * Adds data context to bare number — prevents "giant number with no context" antipattern.
   * Example: last 7 days of daily values, oldest first.
   */
  sparkline?: number[];
  /** Color for sparkline line (defaults to accentColor or #4a6580) */
  sparklineColor?: string;
}

function DeltaBadge({ delta, label }: { delta: string; label?: string }) {
  if (delta === '—' || delta === '-' || !delta) {
    return (
      <div style={{
        display: 'inline-flex',
        flexDirection: 'column',
        alignItems: 'flex-end',
        gap: 0,
      }}>
        <span style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: 3,
          padding: '2px 6px',
          borderRadius: 999,
          fontSize: 10,
          fontWeight: 700,
          color: '#94a3b8',
          background: 'rgba(148,163,184,0.1)',
          fontVariantNumeric: 'tabular-nums',
        }}>—</span>
        {label && <span style={{ fontSize: 9, color: '#4a6580', marginTop: 2, textAlign: 'right' }}>{label}</span>}
      </div>
    );
  }

  const isPositive = delta.startsWith('+') || delta.startsWith('▲');
  const isNegative = delta.startsWith('-') || delta.startsWith('▼');

  // Normalize to arrow prefix
  const cleanVal = delta.replace(/^[+\-▲▼]/, '').trim();
  const prefix = isPositive ? '▲' : isNegative ? '▼' : '';

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-end', gap: 0 }}>
      <span style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 3,
        padding: '2px 6px',
        borderRadius: 999,
        fontSize: 10,
        fontWeight: 700,
        fontVariantNumeric: 'tabular-nums',
        color: isPositive ? '#4ade80' : isNegative ? '#f87171' : '#94a3b8',
        background: isPositive
          ? 'rgba(74,222,128,0.12)'
          : isNegative
          ? 'rgba(248,113,113,0.12)'
          : 'rgba(148,163,184,0.1)',
      }}>
        {prefix} {cleanVal}
      </span>
      {label && <span style={{ fontSize: 9, color: '#4a6580', marginTop: 2, textAlign: 'right' }}>{label}</span>}
    </div>
  );
}

function SkeletonTile() {
  return (
    <div style={{
      height: 88,
      background: '#111f30',
      border: '1px solid #1a2f45',
      borderRadius: 10,
      padding: '14px 16px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'space-between',
    }}>
      <div style={{ width: '60%', height: 8, borderRadius: 4, background: 'linear-gradient(90deg, #1a2f45 25%, #1f3a55 50%, #1a2f45 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s ease-in-out infinite' }} />
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div style={{ width: '45%', height: 28, borderRadius: 4, background: 'linear-gradient(90deg, #1a2f45 25%, #1f3a55 50%, #1a2f45 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s ease-in-out infinite' }} />
        <div style={{ width: '30%', height: 10, borderRadius: 4, background: 'linear-gradient(90deg, #1a2f45 25%, #1f3a55 50%, #1a2f45 75%)', backgroundSize: '200% 100%', animation: 'shimmer 1.4s ease-in-out infinite' }} />
      </div>
    </div>
  );
}

/**
 * Inline SVG sparkline — Tufte-compliant: no axes, no labels, no gridlines.
 * Pure trend shape; the KPI number IS the value, the spark IS the shape.
 */
function Sparkline({ values, color, width = 64, height = 24 }: { values: number[]; color: string; width?: number; height?: number }) {
  if (values.length < 2) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const range = max - min || 1;
  const stepX = width / (values.length - 1);
  const points = values.map((v, i) => {
    const x = i * stepX;
    // Invert: SVG y=0 is top; map max→2px, min→height-2px
    const y = 2 + ((max - v) / range) * (height - 4);
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  }).join(' ');
  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      style={{ display: 'block', overflow: 'visible', flexShrink: 0 }}
      aria-hidden="true"
    >
      <polyline
        points={points}
        fill="none"
        stroke={color}
        strokeWidth={1.5}
        strokeLinejoin="round"
        strokeLinecap="round"
        opacity={0.8}
      />
      {/* Terminal dot on latest value */}
      {(() => {
        const last = values[values.length - 1];
        const x = (values.length - 1) * stepX;
        const y = 2 + ((max - last) / range) * (height - 4);
        return <circle cx={x} cy={y} r={2} fill={color} opacity={0.9} />;
      })()}
    </svg>
  );
}

export function KpiTile({
  label,
  value,
  delta,
  deltaLabel,
  sampleN,
  alert = false,
  subtitle,
  icon,
  accentColor,
  loading = false,
  stale = false,
  className,
  onClick,
  sparkline,
  sparklineColor,
}: KpiTileProps) {
  const [hovered, setHovered] = React.useState(false);

  if (loading) return <SkeletonTile />;

  const showSmallN = sampleN !== undefined && sampleN < 25;

  const tileStyle: React.CSSProperties = {
    height: 88,
    background: alert ? 'rgba(239,68,68,0.06)' : hovered ? '#142436' : '#111f30',
    border: alert ? '1px solid #ef4444' : `1px solid ${hovered ? '#2a4a6a' : '#1a2f45'}`,
    borderRadius: 10,
    padding: '14px 16px',
    display: 'flex',
    flexDirection: 'column',
    justifyContent: 'space-between',
    cursor: onClick ? 'pointer' : 'default',
    transition: 'border-color 0.15s ease, background 0.15s ease',
    position: 'relative',
    overflow: 'hidden',
  };

  const displayValue = value === null || value === undefined ? '—' : String(value);

  return (
    <div
      style={tileStyle}
      className={className}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={onClick}
    >
      {/* Label row */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{
          fontSize: 10,
          fontWeight: 700,
          color: alert ? '#fca5a5' : '#94a3b8',
          textTransform: 'uppercase',
          letterSpacing: '0.08em',
        }}>
          {label}
        </span>
        {icon && (
          <span style={{ color: accentColor ?? '#4a6580', display: 'flex', alignItems: 'center' }}>
            {icon}
          </span>
        )}
        {stale && (
          <span style={{ fontSize: 9, color: '#f59e0b', background: 'rgba(245,158,11,0.1)', padding: '1px 5px', borderRadius: 4 }}>
            ⚠ Stale
          </span>
        )}
      </div>

      {/* Value row */}
      <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between' }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          <span style={{
            fontSize: 28,
            fontWeight: 800,
            color: alert ? '#f87171' : '#e2e8f0',
            lineHeight: 1,
            fontVariantNumeric: 'tabular-nums',
            letterSpacing: '-0.02em',
          }}>
            {displayValue}
          </span>
          {showSmallN && (
            <span style={{ fontSize: 10, color: '#4a6580' }}>(n={sampleN})</span>
          )}
          {subtitle && (
            <span style={{ fontSize: 10, color: '#4a6580' }}>{subtitle}</span>
          )}
        </div>

        {/* Tufte: sparkline provides trend context for bare numbers */}
        {sparkline && sparkline.length >= 2 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 4 }}>
            <Sparkline
              values={sparkline}
              color={sparklineColor ?? accentColor ?? '#4a6580'}
              width={64}
              height={22}
            />
            {delta !== undefined && delta !== null && (
              <DeltaBadge delta={delta} label={deltaLabel} />
            )}
          </div>
        ) : (
          delta !== undefined && delta !== null && (
            <DeltaBadge delta={delta} label={deltaLabel} />
          )
        )}
      </div>
    </div>
  );
}
