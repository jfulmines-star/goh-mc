/**
 * KitNoticeCard.tsx — "What Kit Is Noticing" morning briefing card.
 * 3-level fallback: Redis → mc_notices → static string.
 * Never blank, never error state.
 * 
 * Design: 3px green left border (#51C083), #131f35 bg, italic text.
 */
import React, { useState, useEffect, useCallback } from 'react';
import { RefreshCw, Cpu } from 'lucide-react';
import { request } from '../lib/api';

interface NoticeData {
  notice: string;
  generated_at: string;
  model: string;
  source: 'redis' | 'db' | 'static' | 'fallback' | 'generated';
  cached: boolean;
  cacheAgeSeconds: number | null;
}

function formatTimestamp(isoString: string): string {
  try {
    const d = new Date(isoString);
    return `Refreshed ${d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true })}`;
  } catch {
    return 'Refreshed recently';
  }
}

export function KitNoticeCard() {
  const [notice, setNotice] = useState<NoticeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [regenerating, setRegenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchNotice = useCallback(async () => {
    try {
      const data = await request<NoticeData>('/kit-notice');
      setNotice(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load notice');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchNotice();
  }, [fetchNotice]);

  const handleRegenerate = async () => {
    setRegenerating(true);
    try {
      const data = await request<NoticeData>('/kit-notice/regenerate', { method: 'POST' });
      setNotice(data);
      setError(null);
    } catch (err) {
      // Don't show error — just keep old notice
      console.error('[KitNoticeCard] Regenerate failed:', err);
    } finally {
      setRegenerating(false);
    }
  };

  const containerStyle: React.CSSProperties = {
    margin: '12px 24px 0 24px',
    padding: '14px 16px 12px 20px',
    background: '#131f35',
    borderRadius: 10,
    border: '1px solid #1a2f45',
    borderLeft: '3px solid #51C083',
    display: 'flex',
    alignItems: 'flex-start',
    gap: 12,
  };

  const iconContainerStyle: React.CSSProperties = {
    width: 28,
    height: 28,
    flexShrink: 0,
    borderRadius: 999,
    background: 'rgba(81,192,131,0.12)',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  };

  if (loading) {
    return (
      <div style={containerStyle}>
        <div style={iconContainerStyle}>
          <Cpu size={14} color="#51C083" />
        </div>
        <div style={{ flex: 1 }}>
          {/* Skeleton lines */}
          {[70, 90, 55].map((w, i) => (
            <div key={i} style={{
              width: `${w}%`,
              height: i === 2 ? 8 : 12,
              borderRadius: 4,
              background: 'linear-gradient(90deg, #1a2f45 25%, #1f3a55 50%, #1a2f45 75%)',
              backgroundSize: '200% 100%',
              animation: 'shimmer 1.4s ease-in-out infinite',
              marginBottom: i < 2 ? 8 : 0,
            }} />
          ))}
          <div style={{ marginTop: 8, fontSize: 10, color: '#4a6580' }}>Loading...</div>
        </div>
      </div>
    );
  }

  if (error && !notice) {
    return (
      <div style={containerStyle}>
        <div style={iconContainerStyle}>
          <Cpu size={14} color="#51C083" />
        </div>
        <div style={{ flex: 1 }}>
          <p style={{ fontSize: 13, fontStyle: 'italic', color: '#94a3b8', lineHeight: 1.6, margin: 0 }}>
            GoH Mission Control is running. Check the Pulse tab for current activity.
          </p>
        </div>
      </div>
    );
  }

  const noticeText = notice?.notice ?? 'GoH Mission Control is running.';
  const timestamp = notice?.generated_at ? formatTimestamp(notice.generated_at) : 'Refreshed recently';

  return (
    <div style={containerStyle}>
      <div style={iconContainerStyle}>
        <Cpu size={14} color="#51C083" />
      </div>

      <div style={{ flex: 1 }}>
        {/* Notice text */}
        {regenerating ? (
          <div>
            {[70, 90, 55].map((w, i) => (
              <div key={i} style={{
                width: `${w}%`,
                height: i === 2 ? 8 : 12,
                borderRadius: 4,
                background: 'linear-gradient(90deg, #1a2f45 25%, #1f3a55 50%, #1a2f45 75%)',
                backgroundSize: '200% 100%',
                animation: 'shimmer 1.4s ease-in-out infinite',
                marginBottom: i < 2 ? 8 : 0,
              }} />
            ))}
          </div>
        ) : (
          <p style={{
            fontSize: 13,
            fontStyle: 'italic',
            fontWeight: 400,
            color: '#e2e8f0',
            lineHeight: 1.6,
            margin: 0,
          }}>
            {noticeText}
          </p>
        )}

        {/* Bottom row: timestamp + refresh */}
        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginTop: 8,
        }}>
          <span style={{ fontSize: 10, color: '#4a6580', fontStyle: 'normal' }}>
            {regenerating ? 'Refreshing...' : timestamp}
          </span>
          <button
            onClick={handleRegenerate}
            disabled={regenerating}
            style={{
              background: 'none',
              border: 'none',
              color: regenerating ? '#94a3b8' : '#4a6580',
              cursor: regenerating ? 'not-allowed' : 'pointer',
              fontSize: 10,
              display: 'flex',
              alignItems: 'center',
              gap: 4,
              padding: 0,
              transition: 'color 0.1s ease',
            }}
            onMouseEnter={e => { if (!regenerating) (e.currentTarget as HTMLButtonElement).style.color = '#94a3b8'; }}
            onMouseLeave={e => { if (!regenerating) (e.currentTarget as HTMLButtonElement).style.color = '#4a6580'; }}
          >
            <RefreshCw
              size={10}
              style={{ animation: regenerating ? 'spin 0.8s linear infinite' : 'none' }}
            />
            Refresh
          </button>
        </div>
      </div>
    </div>
  );
}
