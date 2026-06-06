/**
 * MapTab.tsx — Full-screen map with resident/provider pins + active job pins.
 * Uses existing GoHMap component, extended with polygon support and activity coloring.
 * 
 * Color rules (NON-NEGOTIABLE):
 * RESIDENTS = #10b981 (emerald) — CircleMarker, radius 5
 * PROVIDERS = #f97316 (orange) — CircleMarker, radius 6
 * ACTIVE JOBS = #51C083 (brand green) — CircleMarker, radius 8, pulse animation
 */
import { useState } from 'react';
import { useQuery, keepPreviousData } from '@tanstack/react-query';
import { request } from '../lib/api';
import { GoHMap } from '../components/GoHMap';

interface MapPinsData {
  data?: {
    residents: Array<{ id: string; name?: string | null; first_name?: string | null; displayName?: string | null; lat: number; lng: number; address?: string | null; created_at: string }>;
    providers: Array<{ id: string; name?: string | null; first_name?: string | null; displayName?: string | null; lat: number; lng: number; address?: string | null; created_at: string; status?: string }>;
    activeJobs: Array<{ id: string; provider_id: string; address: string; city: string; state: string; zip: string; service_type: string; status: string; lat?: number; lng?: number }>;
    capped: { residents: boolean; providers: boolean };
    cached_at: string;
  };
  cached: boolean;
  cacheAgeSeconds: number | null;
}

export function MapTab() {
  const [showServiceAreas, setShowServiceAreas] = useState(false);

  const { data: envelope, isLoading } = useQuery({
    queryKey: ['map-pins'],
    queryFn: () => request<MapPinsData>('/map-pins'),
    refetchInterval: 60 * 1000,
    placeholderData: keepPreviousData,
    staleTime: 30 * 1000,
    retry: 2,
  });

  const pinsData = (envelope as MapPinsData)?.data ?? envelope as MapPinsData['data'] | undefined;

  const residents = pinsData?.residents ?? [];
  const providers = pinsData?.providers ?? [];
  const activeJobs = pinsData?.activeJobs ?? [];

  // Build pins for GoHMap
  // RESIDENTS = #10b981 (emerald) — identity color
  // PROVIDERS = #f97316 (orange) — identity color
  // ACTIVE JOBS rendered as providers with #51C083 color override (brand green)
  const allPins = [
    ...residents.map(r => ({
      lat: r.lat, lng: r.lng,
      name: r.name ?? r.first_name ?? 'Resident',
      displayName: r.displayName ?? undefined,
      address: r.address ?? undefined,
      role: 'resident' as const,
    })),
    ...providers.map(p => ({
      lat: p.lat, lng: p.lng,
      name: p.name ?? p.first_name ?? 'Provider',
      displayName: p.displayName ?? undefined,
      address: p.address ?? undefined,
      role: 'provider' as const,
    })),
    // Active jobs shown as provider pins with brand green color override
    ...activeJobs.filter(j => j.lat && j.lng).map(j => ({
      lat: j.lat!, lng: j.lng!,
      name: j.service_type ?? 'Active Job',
      role: 'provider' as const,
      color: '#51C083', // SUCCESS = #51C083 — overrides provider orange for active jobs
    })),
  ];

  const stale = (envelope as { cached?: boolean; cacheAgeSeconds?: number | null })?.cached && 
    ((envelope as { cacheAgeSeconds?: number | null })?.cacheAgeSeconds ?? 0) > 120;

  // MapTab fills the full flex parent (<main> in App.tsx which is flex:1 with minHeight:0).
  // Using height:100% fills available space without triggering overflow on <main>.
  // Stats bar is 36px, map takes the remainder.

  return (
    <div style={{ position: 'relative', width: '100%', height: '100%', display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
      {/* Stats bar */}
      <div style={{
        background: '#0d1a2a', borderBottom: '1px solid #1a2f45',
        padding: '8px 16px', display: 'flex', gap: 24, alignItems: 'center',
        height: 36, fontSize: 11, flexShrink: 0,
      }}>
        {/* RESIDENTS = #10b981 */}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: '#10b981' }} />
          {residents.length} Residents
          {pinsData?.capped?.residents && <span style={{ color: '#4a6580' }}>(capped at 500)</span>}
        </span>
        {/* PROVIDERS = #f97316 */}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: '#f97316' }} />
          {providers.length} Providers
        </span>
        {/* ACTIVE JOBS = #51C083 */}
        <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#94a3b8' }}>
          <span style={{ width: 8, height: 8, borderRadius: 999, background: '#51C083', animation: activeJobs.length > 0 ? 'job-pulse 2s ease-in-out infinite' : 'none' }} />
          {activeJobs.length} Active Jobs
        </span>

        {stale && <span style={{ fontSize: 9, color: '#f59e0b', marginLeft: 'auto' }}>⚠ Stale data</span>}

        {/* Service Areas toggle (hidden until data exists) */}
        <label style={{ marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6, cursor: 'pointer', color: '#4a6580', fontSize: 11 }}>
          <input
            type="checkbox"
            checked={showServiceAreas}
            onChange={e => setShowServiceAreas(e.target.checked)}
            style={{ accentColor: '#51C083' }}
          />
          Show service areas
        </label>
      </div>

      {/* Map — flex:1 fills remaining height after the 36px stats bar */}
      {isLoading ? (
        <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#0a1220', color: '#4a6580', fontSize: 13 }}>
          Loading map...
        </div>
      ) : (
        <div style={{ flex: 1, minHeight: 0 }}>
          <GoHMap
            pins={allPins}
            height="100%"
            scrollWheelZoom={true}
            serviceAreas={showServiceAreas ? [] : []}
          />
        </div>
      )}
    </div>
  );
}
