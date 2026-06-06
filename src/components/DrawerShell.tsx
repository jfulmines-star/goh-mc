/**
 * DrawerShell.tsx — Portalled drawer wrapper for GoH Mission Control v2.
 *
 * CRITICAL: Drawers MUST be portalled to document.body because the LeftPanel
 * uses backdrop-filter: blur(), which creates a stacking context that would
 * trap any fixed-positioned children, breaking z-index > 10.
 *
 * Portal target: document.body
 * Drawer: position fixed, left:300px, top:0, bottom:0, width:480px, z-index:200
 * Backdrop: position fixed, left:300px, top:0, right:0, bottom:0, z-index:199
 */
import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';

interface DrawerShellProps {
  isOpen: boolean;
  title: string;
  onClose: () => void;
  children: React.ReactNode;
}

export function DrawerShell({ isOpen, title, onClose, children }: DrawerShellProps) {
  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isOpen, onClose]);

  const content = (
    <>
      {/* Backdrop — click to close */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          left: 300,
          top: 0,
          right: 0,
          bottom: 0,
          background: 'rgba(0,0,0,0.3)',
          zIndex: 199,
          opacity: isOpen ? 1 : 0,
          pointerEvents: isOpen ? 'auto' : 'none',
          transition: 'opacity 200ms ease',
        }}
      />

      {/* Drawer panel */}
      <div
        style={{
          position: 'fixed',
          left: 300,
          top: 0,
          bottom: 0,
          width: 480,
          background: '#0d1a2a',
          borderRight: '1px solid #1a2f45',
          zIndex: 200,
          display: 'flex',
          flexDirection: 'column',
          transform: isOpen ? 'translateX(0)' : 'translateX(-100%)',
          transition: 'transform 200ms ease',
          overflow: 'hidden',
        }}
      >
        {/* Drawer header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: '14px 20px',
          borderBottom: '1px solid #1a2f45',
          flexShrink: 0,
        }}>
          <span style={{
            fontSize: 13,
            fontWeight: 700,
            color: '#e2e8f0',
            textTransform: 'uppercase',
            letterSpacing: '0.08em',
          }}>
            {title}
          </span>
          <button
            onClick={onClose}
            style={{
              background: 'none',
              border: 'none',
              cursor: 'pointer',
              color: '#4a6580',
              padding: 4,
              borderRadius: 4,
              display: 'flex',
              alignItems: 'center',
              transition: 'color 0.1s',
            }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#e2e8f0'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#4a6580'; }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Drawer content — scrollable */}
        <div style={{
          flex: 1,
          overflow: 'auto',
          background: '#0d1a2a',
        }}>
          {children}
        </div>
      </div>
    </>
  );

  // Always portal to document.body — escape backdrop-filter stacking context
  // Only render when open or animating (avoid phantom close-button bleed)
  if (typeof document === 'undefined') return null;
  if (!isOpen) return null;
  return createPortal(content, document.body);
}
