/**
 * ServiceFilter.tsx — Global service type dropdown.
 * Options derived from DB (never hardcoded). New services auto-inherit default style.
 * 
 * Rule: service_type is a first-class filterable dimension.
 */
import React from 'react';
import { ChevronDown } from 'lucide-react';
import { getServiceColor } from '../lib/serviceColors';

interface ServiceFilterProps {
  /** Current selected service. "all" = no filter. */
  value: string;
  onChange: (value: string) => void;
  /** Available service types from DB. */
  serviceTypes: string[];
  loading?: boolean;
}

export function ServiceFilter({ value, onChange, serviceTypes, loading = false }: ServiceFilterProps) {
  const [open, setOpen] = React.useState(false);
  const ref = React.useRef<HTMLDivElement>(null);
  const isFiltered = value !== 'all';

  // Close on outside click
  React.useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClick);
    return () => document.removeEventListener('mousedown', handleClick);
  }, []);

  const selectedColor = isFiltered ? getServiceColor(value) : null;
  const selectedLabel = isFiltered
    ? getServiceColor(value).label
    : 'All Services';

  const buttonStyle: React.CSSProperties = {
    background: '#111f30',
    border: `1px solid ${isFiltered ? '#51C083' : '#1a2f45'}`,
    borderRadius: 6,
    color: isFiltered ? '#e2e8f0' : '#94a3b8',
    fontSize: 12,
    padding: '4px 10px',
    cursor: loading ? 'not-allowed' : 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 6,
    transition: 'all 0.1s ease',
    whiteSpace: 'nowrap',
    opacity: loading ? 0.6 : 1,
  };

  const dropdownStyle: React.CSSProperties = {
    position: 'absolute',
    top: '100%',
    right: 0,
    marginTop: 4,
    background: '#0d1a2a',
    border: '1px solid #1a2f45',
    borderRadius: 8,
    minWidth: 160,
    zIndex: 200,
    boxShadow: '0 4px 16px rgba(0,0,0,0.8)',
    overflow: 'hidden',
  };

  const optionStyle = (active: boolean): React.CSSProperties => ({
    padding: '8px 12px',
    fontSize: 12,
    color: active ? '#e2e8f0' : '#94a3b8',
    background: active ? 'rgba(81,192,131,0.08)' : 'transparent',
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    gap: 8,
    transition: 'background 0.1s ease',
  });

  return (
    <div ref={ref} style={{ position: 'relative' }}>
      <button
        style={buttonStyle}
        onClick={() => !loading && setOpen(prev => !prev)}
        disabled={loading}
      >
        {isFiltered && selectedColor && (
          <span style={{
            width: 6,
            height: 6,
            borderRadius: 999,
            background: selectedColor.color,
            flexShrink: 0,
          }} />
        )}
        {selectedLabel}
        <ChevronDown size={11} style={{ opacity: 0.6, transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 0.15s ease' }} />
      </button>

      {open && (
        <div style={dropdownStyle}>
          {/* All Services option */}
          <div
            style={optionStyle(value === 'all')}
            onClick={() => { onChange('all'); setOpen(false); }}
            onMouseEnter={e => { if (value !== 'all') (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.04)'; }}
            onMouseLeave={e => { if (value !== 'all') (e.currentTarget as HTMLDivElement).style.background = 'transparent'; }}
          >
            <span style={{ width: 6, height: 6, borderRadius: 999, background: '#4a6580', flexShrink: 0 }} />
            All Services
            {value === 'all' && <span style={{ marginLeft: 'auto', color: '#51C083', fontSize: 10 }}>✓</span>}
          </div>

          {/* Divider */}
          <div style={{ height: 1, background: '#1a2f45', margin: '0' }} />

          {/* Service types from DB */}
          {serviceTypes.map(svc => {
            const colors = getServiceColor(svc);
            return (
              <div
                key={svc}
                style={optionStyle(value === svc)}
                onClick={() => { onChange(svc); setOpen(false); }}
                onMouseEnter={e => { if (value !== svc) (e.currentTarget as HTMLDivElement).style.background = 'rgba(255,255,255,0.04)'; }}
                onMouseLeave={e => { if (value !== svc) (e.currentTarget as HTMLDivElement).style.background = value === svc ? 'rgba(81,192,131,0.08)' : 'transparent'; }}
              >
                <span style={{ width: 6, height: 6, borderRadius: 999, background: colors.color, flexShrink: 0 }} />
                {colors.label}
                {value === svc && <span style={{ marginLeft: 'auto', color: '#51C083', fontSize: 10 }}>✓</span>}
              </div>
            );
          })}

          {serviceTypes.length === 0 && (
            <div style={{ padding: '8px 12px', fontSize: 11, color: '#4a6580', fontStyle: 'italic' }}>
              No service types yet
            </div>
          )}
        </div>
      )}
    </div>
  );
}
