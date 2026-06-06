/**
 * PhotosTab.tsx — Before/after photo repository.
 * Feature/Hide actions write audit rows. Service type filterable.
 * 
 * Color rules (NON-NEGOTIABLE):
 * BEFORE label = #f97316 (provider orange — before = "before provider")
 * AFTER label = #51C083 (brand green — after = success/done)
 */
import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Star, EyeOff } from 'lucide-react';
import { getPhotos, featurePhoto, hidePhoto } from '../lib/api';
import { ServiceFilter } from '../components/ServiceFilter';
import { formatServiceLabel } from '../lib/serviceColors';

interface Photo {
  bookingId: string;
  address: string;
  city: string;
  state: string;
  serviceType: string;
  chargedAt: string;
  yardSize: string;
  price: number;
  beforeUrl: string | null;
  afterUrl: string | null;
  featured: boolean;
  hidden: boolean;
}

interface PhotosTabProps {
  serviceFilter?: string;
}

function PhotoPair({ photo, onFeature, onHide }: {
  photo: Photo;
  onFeature: (bookingId: string, featured: boolean) => void;
  onHide: (bookingId: string, hidden: boolean) => void;
}) {
  const [featureHovered, setFeatureHovered] = useState(false);
  const [hideHovered, setHideHovered] = useState(false);

  const formatDate = (isoStr: string) => {
    try {
      return new Date(isoStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    } catch { return isoStr; }
  };

  return (
    <div style={{
      background: '#111f30',
      border: `1px solid ${photo.featured ? '#f59e0b' : '#1a2f45'}`,
      borderRadius: 10,
      overflow: 'hidden',
      position: 'relative',
      transition: 'border-color 0.15s ease',
    }}>
      {/* Featured badge */}
      {photo.featured && (
        <div style={{
          position: 'absolute', top: 0, right: 0, zIndex: 10,
          background: '#f59e0b', color: '#0a1220',
          fontSize: 9, fontWeight: 800, textTransform: 'uppercase',
          padding: '3px 8px', borderRadius: '0 10px 0 6px',
        }}>
          ★ FEATURED
        </div>
      )}

      {/* Card header */}
      <div style={{
        padding: '10px 14px', display: 'flex', justifyContent: 'space-between',
        alignItems: 'center', borderBottom: '1px solid #1a2f45',
      }}>
        <div>
          <div style={{ fontSize: 13, fontWeight: 600, color: '#e2e8f0' }}>
            {photo.address ?? 'Unknown Address'}
          </div>
          <div style={{ fontSize: 11, color: '#94a3b8', marginTop: 2 }}>
            {formatServiceLabel(photo.serviceType)} · {formatDate(photo.chargedAt)}
          </div>
        </div>
        <div style={{ display: 'flex', gap: 6 }}>
          {/* Feature button */}
          <button
            onClick={() => onFeature(photo.bookingId, !photo.featured)}
            onMouseEnter={() => setFeatureHovered(true)}
            onMouseLeave={() => setFeatureHovered(false)}
            style={{
              background: photo.featured ? 'rgba(245,158,11,0.08)' : 'transparent',
              border: `1px solid ${photo.featured || featureHovered ? '#f59e0b' : '#1a2f45'}`,
              borderRadius: 6, padding: '4px 10px', fontSize: 11,
              color: photo.featured || featureHovered ? '#f59e0b' : '#94a3b8',
              cursor: 'pointer', transition: 'all 0.1s ease',
              display: 'flex', alignItems: 'center', gap: 4,
            }}
          >
            <Star size={11} />
            {photo.featured ? 'Unfeature' : 'Feature'}
          </button>

          {/* Hide button */}
          <button
            onClick={() => onHide(photo.bookingId, !photo.hidden)}
            onMouseEnter={() => setHideHovered(true)}
            onMouseLeave={() => setHideHovered(false)}
            style={{
              background: 'transparent',
              border: `1px solid ${hideHovered ? '#ef4444' : '#1a2f45'}`,
              borderRadius: 6, padding: '4px 10px', fontSize: 11,
              color: hideHovered ? '#f87171' : '#4a6580',
              cursor: 'pointer', transition: 'all 0.1s ease',
              display: 'flex', alignItems: 'center', gap: 4,
            }}
          >
            <EyeOff size={11} />
            {photo.hidden ? 'Unhide' : 'Hide'}
          </button>
        </div>
      </div>

      {/* Photo pair */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr' }}>
        {/* Before */}
        <div style={{ position: 'relative' }}>
          {photo.beforeUrl ? (
            <img
              src={photo.beforeUrl}
              alt="Before"
              style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
              loading="lazy"
            />
          ) : (
            <div style={{
              background: '#0d1a2a', display: 'flex', alignItems: 'center',
              justifyContent: 'center', aspectRatio: '4/3',
            }}>
              <span style={{ fontSize: 11, color: '#2a4a6a' }}>No photo</span>
            </div>
          )}
          {/* BEFORE label — provider orange (before = before provider arrived) */}
          <div style={{
            position: 'absolute', bottom: 8, left: 8,
            background: 'rgba(13,26,42,0.85)', padding: '3px 8px', borderRadius: 4,
            fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em',
            color: '#f97316', // PROVIDERS = #f97316 — before state
          }}>BEFORE</div>
        </div>

        {/* After */}
        <div style={{ position: 'relative', borderLeft: '1px solid #1a2f45' }}>
          {photo.afterUrl ? (
            <img
              src={photo.afterUrl}
              alt="After"
              style={{ width: '100%', aspectRatio: '4/3', objectFit: 'cover', display: 'block' }}
              loading="lazy"
            />
          ) : (
            <div style={{
              background: '#0d1a2a', display: 'flex', alignItems: 'center',
              justifyContent: 'center', aspectRatio: '4/3',
            }}>
              <span style={{ fontSize: 11, color: '#2a4a6a' }}>No photo</span>
            </div>
          )}
          {/* AFTER label — brand green (SUCCESS/POSITIVE = #51C083) */}
          <div style={{
            position: 'absolute', bottom: 8, left: 8,
            background: 'rgba(13,26,42,0.85)', padding: '3px 8px', borderRadius: 4,
            fontSize: 10, fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.06em',
            color: '#51C083', // SUCCESS = #51C083 — completed state
          }}>AFTER</div>
        </div>
      </div>
    </div>
  );
}

export function PhotosTab({ serviceFilter: globalServiceFilter = 'all' }: PhotosTabProps) {
  const [page, setPage] = useState(1);
  const [serviceFilter, setServiceFilter] = useState(globalServiceFilter);
  const [featuredOnly, setFeaturedOnly] = useState(false);
  const queryClient = useQueryClient();

  // Sync with global service filter
  useEffect(() => {
    setServiceFilter(globalServiceFilter);
    setPage(1);
  }, [globalServiceFilter]);

  const { data: envelope, isLoading } = useQuery({
    queryKey: ['photos', page, serviceFilter, featuredOnly],
    queryFn: () => getPhotos({ page, service: serviceFilter, featured: featuredOnly }),
    staleTime: 5 * 60 * 1000,
    retry: 2,
  });

  const photosData = (envelope as { data?: { photos: Photo[]; pagination: { hasMore: boolean }; availableServiceTypes: string[] } } | undefined)?.data;
  const photos: Photo[] = photosData?.photos ?? [];
  const availableServiceTypes: string[] = photosData?.availableServiceTypes ?? [];

  const featureMutation = useMutation({
    mutationFn: ({ bookingId, featured }: { bookingId: string; featured: boolean }) =>
      featurePhoto(bookingId, featured),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['photos'] }),
  });

  const hideMutation = useMutation({
    mutationFn: ({ bookingId, hidden }: { bookingId: string; hidden: boolean }) =>
      hidePhoto(bookingId, hidden),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['photos'] }),
  });

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: '100%', overflow: 'hidden' }}>
      {/* Filter bar */}
      <div style={{
        padding: '16px 24px 12px 24px',
        display: 'flex', gap: 8, alignItems: 'center',
        borderBottom: '1px solid #1a2f45', background: '#0a1220',
        flexShrink: 0,
      }}>
        <ServiceFilter
          value={serviceFilter}
          onChange={v => { setServiceFilter(v); setPage(1); }}
          serviceTypes={availableServiceTypes}
        />

        {/* Featured toggle */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button
            onClick={() => { setFeaturedOnly(prev => !prev); setPage(1); }}
            style={{
              display: 'flex', alignItems: 'center', gap: 6,
              background: 'transparent', border: 'none', cursor: 'pointer',
              color: featuredOnly ? '#f59e0b' : '#4a6580', fontSize: 12,
              padding: '4px 8px',
            }}
          >
            {/* Toggle switch */}
            <div style={{
              width: 32, height: 18, borderRadius: 9,
              background: featuredOnly ? '#51C083' : '#1a2f45',
              position: 'relative', transition: 'background 0.15s ease',
              flexShrink: 0,
            }}>
              <div style={{
                position: 'absolute', top: 2,
                left: featuredOnly ? 16 : 2,
                width: 14, height: 14, borderRadius: 999,
                background: '#e2e8f0',
                transition: 'left 0.15s ease',
              }} />
            </div>
            Featured only
          </button>
        </div>

        {envelope && (
          <span style={{ marginLeft: 'auto', fontSize: 11, color: '#4a6580' }}>
            {photosData?.pagination?.hasMore ? `${photos.length}+ photos` : `${photos.length} photos`}
            {(envelope as { cached?: boolean })?.cached && <span style={{ marginLeft: 6, color: '#f59e0b', fontSize: 9 }}>⚠ cached</span>}
          </span>
        )}
      </div>

      {/* Photo grid */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '20px 24px' }}>
        {isLoading ? (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} style={{
                height: 280, background: '#111f30', border: '1px solid #1a2f45',
                borderRadius: 10, animation: 'shimmer 1.4s ease-in-out infinite',
              }} />
            ))}
          </div>
        ) : photos.length === 0 ? (
          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: 300, gap: 12 }}>
            <div style={{ fontSize: 13, color: '#4a6580' }}>No photos yet</div>
            <div style={{ fontSize: 11, color: '#2a4a6a', textAlign: 'center', maxWidth: 280 }}>
              Before/after photos appear here once providers complete jobs.
            </div>
          </div>
        ) : (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: 20 }}>
            {photos.map(photo => (
              <PhotoPair
                key={photo.bookingId}
                photo={photo}
                onFeature={(bookingId, featured) => featureMutation.mutate({ bookingId, featured })}
                onHide={(bookingId, hidden) => hideMutation.mutate({ bookingId, hidden })}
              />
            ))}
          </div>
        )}

        {/* Pagination */}
        {photosData?.pagination?.hasMore && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 24 }}>
            <button
              onClick={() => setPage(prev => prev + 1)}
              style={{
                background: '#111f30', border: '1px solid #1a2f45', borderRadius: 6,
                color: '#94a3b8', fontSize: 13, padding: '8px 24px', cursor: 'pointer',
              }}
            >
              Load more
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
