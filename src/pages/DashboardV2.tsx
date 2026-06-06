/**
 * DashboardV2.tsx — GoH Mission Control v2 map-first layout.
 *
 * Z-index stack (DO NOT CHANGE):
 *   Map wrapper:  z-index 1,   isolation: isolate  (confines Leaflet's internal z-indexes)
 *   Left panel:   z-index 10  (above map, backdrop-filter creates stacking context)
 *   Backdrop:     z-index 199 (portalled to body)
 *   Drawers:      z-index 200 (portalled to body, above everything)
 */
import { useState, Suspense } from 'react';
import { GoHMap } from '../components/GoHMap';
import { LeftPanel } from '../components/LeftPanel';
import { DrawerShell } from '../components/DrawerShell';
import { TabErrorBoundary } from '../components/TabErrorBoundary';
import { BookingsTab } from './BookingsTab';
import { RevenueTab } from './RevenueTab';
import { GrowthTab } from './GrowthTab';
import { PhotosTab } from './PhotosTab';
import { AlertsTab } from './AlertsTab';
import { useQuery } from '@tanstack/react-query';
import { request } from '../lib/api';

type DrawerKey = 'bookings' | 'revenue' | 'growth' | 'photos' | 'alerts';

interface MapPin {
  lat: number;
  lng: number;
  name: string;
  displayName?: string;
  address?: string;
  role: 'resident' | 'provider' | 'active_job';
  ts?: number;
}

interface RawPinsData {
  residents: Array<{ lat: number; lng: number; name?: string | null; displayName?: string | null; address?: string | null; created_at?: string | null }>;
  providers: Array<{ lat: number; lng: number; name?: string | null; displayName?: string | null; address?: string | null; created_at?: string | null }>;
  activeJobs?: Array<{ lat: number; lng: number; address?: string | null }>;
}
interface MapPinsResponse {
  data?: RawPinsData;
  // legacy shape fallback
  pins?: MapPin[];
  cached?: boolean;
}

const DRAWER_TITLES: Record<DrawerKey, string> = {
  bookings: 'Bookings',
  revenue: 'Revenue',
  growth: 'Growth',
  photos: 'Photos',
  alerts: 'Alerts',
};

function DrawerContent({ drawerKey }: { drawerKey: DrawerKey }) {
  const map: Record<DrawerKey, React.ReactNode> = {
    bookings: (
      <TabErrorBoundary tabName="Bookings">
        <BookingsTab />
      </TabErrorBoundary>
    ),
    revenue: (
      <TabErrorBoundary tabName="Revenue">
        <RevenueTab />
      </TabErrorBoundary>
    ),
    growth: (
      <TabErrorBoundary tabName="Growth">
        <GrowthTab />
      </TabErrorBoundary>
    ),
    photos: (
      <TabErrorBoundary tabName="Photos">
        <PhotosTab serviceFilter="all" />
      </TabErrorBoundary>
    ),
    alerts: (
      <TabErrorBoundary tabName="Alerts">
        <AlertsTab />
      </TabErrorBoundary>
    ),
  };
  return <>{map[drawerKey]}</>;
}

export function DashboardV2() {
  const [activeDrawer, setActiveDrawer] = useState<DrawerKey | null>(null);

  const openDrawer = (key: DrawerKey) => {
    setActiveDrawer(prev => prev === key ? null : key);
  };

  const closeDrawer = () => setActiveDrawer(null);

  // Fetch map pins
  const { data: pinsData } = useQuery({
    queryKey: ['map-pins'],
    queryFn: () => request<MapPinsResponse>('/map-pins'),
    refetchInterval: 30_000,
    staleTime: 15_000,
  });

  // API returns { data: { residents, providers, activeJobs } }
  const raw = pinsData?.data;
  const pins: MapPin[] = [
    ...(raw?.residents ?? []).map(r => ({
      lat: r.lat, lng: r.lng,
      name: r.name ?? 'Resident',
      displayName: r.displayName ?? undefined,
      address: r.address ?? undefined,
      role: 'resident' as const,
      ts: r.created_at ? new Date(r.created_at).getTime() : undefined,
    })),
    ...(raw?.providers ?? []).map(p => ({
      lat: p.lat, lng: p.lng,
      name: p.name ?? 'Provider',
      displayName: p.displayName ?? undefined,
      address: p.address ?? undefined,
      role: 'provider' as const,
      ts: p.created_at ? new Date(p.created_at).getTime() : undefined,
    })),
    ...(raw?.activeJobs ?? []).map(j => ({
      lat: j.lat, lng: j.lng,
      name: 'Active Job',
      address: j.address ?? undefined,
      role: 'active_job' as const,
    })),
  ];

  return (
    <div style={{
      position: 'fixed',
      inset: 0,
      background: '#0a1220',
      fontFamily: "'Inter', system-ui, sans-serif",
    }}>
      {/* ── Map (right side, fills remaining space) ─────────────── */}
      {/* isolation: isolate confines all Leaflet internal z-indexes (400/600/700/1000)
          inside this stacking context so they never bleed above z-index 1 externally */}
      <div style={{
        position: 'fixed',
        left: 300,
        top: 0,
        right: 0,
        bottom: 0,
        zIndex: 1,
        isolation: 'isolate',
        background: '#0a1220', // prevent flash before map tiles load
      }}>
        <Suspense
          fallback={
            <div style={{
              position: 'absolute',
              inset: 0,
              background: '#0a1220',
            }} />
          }
        >
          <GoHMap
            pins={pins}
            mapStyle="dark"
            height="100%"
            scrollWheelZoom
            showDemo={false}
            showLegend={false}
          />
        </Suspense>
      </div>

      {/* ── Left Panel ───────────────────────────────────────────── */}
      {/* backdrop-filter creates a stacking context — drawers are portalled, not children */}
      <LeftPanel
        activeDrawer={activeDrawer}
        onDrawerOpen={openDrawer}
      />

      {/* ── Drawers (portalled to document.body via DrawerShell) ─── */}
      {(['bookings', 'revenue', 'growth', 'photos', 'alerts'] as DrawerKey[]).map(key => (
        <DrawerShell
          key={key}
          isOpen={activeDrawer === key}
          title={DRAWER_TITLES[key]}
          onClose={closeDrawer}
        >
          {activeDrawer === key && <DrawerContent drawerKey={key} />}
        </DrawerShell>
      ))}
    </div>
  );
}
