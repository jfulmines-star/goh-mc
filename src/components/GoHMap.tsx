import { useEffect } from 'react'
import { MapContainer, TileLayer, CircleMarker, Marker, Popup, useMap } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

export type MapStyle = 'dark' | 'light'

interface Pin {
  lat: number
  lng: number
  name: string
  displayName?: string   // "First L." format
  address?: string
  role: 'resident' | 'provider' | 'active_job'
  ts?: number
  demo?: boolean
  color?: string
}

function timeAgo(ts: number): string {
  const mins = Math.floor((Date.now() - ts) / 60000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  return `${Math.floor(mins / 60)}h ago`
}

// Forces the map container to invalidate when style/size changes
function MapInvalidator({ dep }: { dep: string }) {
  const map = useMap()
  useEffect(() => { setTimeout(() => map.invalidateSize(), 100) }, [dep, map])
  return null
}

const TILES: Record<MapStyle, { url: string; attribution: string }> = {
  dark: {
    url: 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com">CARTO</a>',
  },
  light: {
    url: 'https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png',
    attribution: '&copy; <a href="https://carto.com">CARTO</a> &copy; <a href="https://www.openstreetmap.org/copyright">OSM</a>',
  },
}

export interface ServiceArea {
  providerId: string;
  polygon: Array<{ lat: number; lng: number }>;
  serviceTypes: string[];
}

export function GoHMap({
  pins,
  demoPins = [],
  showDemo = true,
  mapStyle = 'dark',
  onReady,
  height = '400px',
  serviceAreas = [],
  scrollWheelZoom = true,
  showLegend = true,
}: {
  pins: Pin[]
  demoPins?: Pin[]
  showDemo?: boolean
  mapStyle?: MapStyle
  onReady?: () => void
  height?: string
  /** Service area polygons. Empty array = no polygons rendered. */
  serviceAreas?: ServiceArea[]
  /** Disable scroll-to-zoom when map is embedded in a scrollable page */
  scrollWheelZoom?: boolean
  /** Hide the map legend overlay (default: show) */
  showLegend?: boolean
}) {
  useEffect(() => {
    // Signal to parent that map has mounted and is ready
    onReady?.()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    delete (L.Icon.Default.prototype as any)._getIconUrl
    L.Icon.Default.mergeOptions({
      iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
      iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
      shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
    })
  }, [])

  const center: [number, number] = [42.955, -78.72]
  const tile = TILES[mapStyle]
  const isDark = mapStyle === 'dark'

  return (
    <div className="relative w-full h-full">
      <MapContainer center={center} zoom={12}
        scrollWheelZoom={scrollWheelZoom}
        style={{ height: '100%', width: '100%', borderRadius: '0.75rem' }}
        className="z-0">
        <MapInvalidator dep={mapStyle} />
        <TileLayer attribution={tile.attribution} url={tile.url} />

        {/* Demo pins — colorful, only when showDemo=true */}
        {showDemo && demoPins.map((pin, i) => {
          const c = pin.color ?? (pin.role === 'provider' ? '#fb923c' : '#60a5fa')
          return (
          <CircleMarker key={`demo-${i}`} center={[pin.lat, pin.lng]} radius={8}
            pathOptions={{ color: c, fillColor: c, fillOpacity: 0.7, weight: 1.5 }}>
            <Popup>
              <div style={{ background: '#111', color: '#fff', padding: '8px 10px', borderRadius: 8, minWidth: 150, fontSize: 13 }}>
                <p style={{ fontWeight: 700, marginBottom: 2 }}>{pin.name}</p>
                <p style={{ color: '#9ca3af', fontSize: 11, marginBottom: 2, textTransform: 'capitalize' }}>{pin.role} · Ransom Oaks</p>
                <p style={{ color: '#6b7280', fontSize: 10, fontStyle: 'italic' }}>Demo data · show &amp; tell</p>
              </div>
            </Popup>
          </CircleMarker>
        )})}

        {/* Real pins — residents (emerald), providers (orange), active jobs (pulse) */}
        {pins.map((pin, i) => {
          const isProvider = pin.role === 'provider'
          const isActiveJob = pin.role === 'active_job'

          if (isActiveJob) {
            // Active jobs use DivIcon with CSS pulse — SVG circle animation is unreliable
            const pulseIcon = L.divIcon({
              className: '',
              html: '<div class="job-pulse-marker"></div>',
              iconSize: [14, 14],
              iconAnchor: [7, 7],
            })
            return (
              <Marker key={`job-${i}`} position={[pin.lat, pin.lng]} icon={pulseIcon}>
                <Popup>
                  <div style={{ background: '#131f35', color: '#e2e8f0', padding: '10px 14px', borderRadius: 8, minWidth: 170, fontSize: 13, border: '1px solid #1a2f45' }}>
                    <p style={{ fontWeight: 700, marginBottom: 2 }}>{pin.displayName ?? pin.name}</p>
                    {pin.address && <p style={{ color: '#94a3b8', fontSize: 11, marginBottom: 3, lineHeight: '1.4' }}>{pin.address}</p>}
                    <p style={{ color: '#4a6580', fontSize: 10 }}>active job</p>
                  </div>
                </Popup>
              </Marker>
            )
          }

          const fill = pin.color ?? (isProvider ? '#f97316' : '#10b981')
          const border = isProvider ? '#fb923c' : '#34d399'
          const label = isProvider ? 'Real Registered Provider' : 'Real Registered Resident'
          const bg = isProvider ? '#1a0f06' : '#0a1a14'
          const borderColor = isProvider ? '#f9741640' : '#34d39940'
          return (
            <CircleMarker key={`real-${i}`} center={[pin.lat, pin.lng]} radius={pin.role === 'resident' ? 8 : 10}
              pathOptions={{ color: '#0a1220', fillColor: fill, fillOpacity: pin.role === 'resident' ? 0.85 : 0.9, weight: 1.5 }}>
              <Popup>
                <div style={{ background: '#131f35', color: '#e2e8f0', padding: '10px 14px', borderRadius: 8, minWidth: 170, fontSize: 13, border: '1px solid #1a2f45' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
                    <div style={{ width: 8, height: 8, borderRadius: '50%', background: border }} />
                    <p style={{ fontWeight: 700, color: border, fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.05em', margin: 0 }}>{label}</p>
                  </div>
                  <p style={{ fontWeight: 700, marginBottom: 2, color: '#e2e8f0' }}>{pin.displayName ?? pin.name}</p>
                  {pin.address && <p style={{ color: '#94a3b8', fontSize: 11, marginBottom: 3, lineHeight: '1.4' }}>{pin.address}</p>}
                  {pin.ts && <p style={{ color: '#4a6580', fontSize: 10 }}>
                    {isProvider ? 'Provider' : 'Resident'} · joined {timeAgo(pin.ts)}
                  </p>}
                </div>
              </Popup>
            </CircleMarker>
          )
        })}
      </MapContainer>

      {/* Legend — hidden when showLegend=false (e.g. DashboardV2 full-bleed map) */}
      {showLegend && <div style={{
        position: 'absolute', bottom: 16, left: 16, zIndex: 1000,
        background: isDark ? 'rgba(10,10,10,0.85)' : 'rgba(255,255,255,0.92)',
        border: isDark ? '1px solid #1f2937' : '1px solid #e5e7eb',
        borderRadius: 10, padding: '10px 14px', backdropFilter: 'blur(8px)',
      }}>
        <p style={{ color: isDark ? '#6b7280' : '#9ca3af', fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 8 }}>Map Legend</p>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#10b981', border: '2px solid #34d399', flexShrink: 0 }} />
            <div>
              <p style={{ color: '#34d399', fontSize: 12, fontWeight: 700 }}>RRR · Real Residents</p>
              <p style={{ color: isDark ? '#4b5563' : '#9ca3af', fontSize: 10 }}>{pins.filter(p => p.role === 'resident').length} actual signup{pins.filter(p => p.role === 'resident').length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ width: 12, height: 12, borderRadius: '50%', background: '#f97316', border: '2px solid #fb923c', flexShrink: 0 }} />
            <div>
              <p style={{ color: '#fb923c', fontSize: 12, fontWeight: 700 }}>Real Providers</p>
              <p style={{ color: isDark ? '#4b5563' : '#9ca3af', fontSize: 10 }}>{pins.filter(p => p.role === 'provider').length} actual signup{pins.filter(p => p.role === 'provider').length !== 1 ? 's' : ''}</p>
            </div>
          </div>
          {showDemo && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <div style={{ width: 10, height: 10, borderRadius: '50%', background: '#4b5563', border: '1.5px solid #6b7280', flexShrink: 0 }} />
              <div>
                <p style={{ color: isDark ? '#6b7280' : '#9ca3af', fontSize: 12, fontWeight: 600 }}>Demo · Ransom Oaks</p>
                <p style={{ color: isDark ? '#374151' : '#d1d5db', fontSize: 10 }}>Show &amp; tell layer</p>
              </div>
            </div>
          )}
        </div>
      </div>}
    </div>
  )
}
