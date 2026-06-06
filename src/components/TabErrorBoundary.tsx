import React from 'react';

interface State { hasError: boolean; error: string }

export class TabErrorBoundary extends React.Component<
  { children: React.ReactNode; tabName: string },
  State
> {
  constructor(props: { children: React.ReactNode; tabName: string }) {
    super(props);
    this.state = { hasError: false, error: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error: error?.message ?? 'Unknown error' };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error(`[TabErrorBoundary] ${this.props.tabName} crashed:`, error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          padding: 32, display: 'flex', flexDirection: 'column', alignItems: 'center',
          justifyContent: 'center', gap: 12, minHeight: 200,
        }}>
          <span style={{ fontSize: 28 }}>⚠️</span>
          <p style={{ margin: 0, fontWeight: 700, color: '#f87171', fontSize: 14 }}>
            {this.props.tabName} failed to render
          </p>
          <p style={{ margin: 0, color: '#64748b', fontSize: 12, maxWidth: 400, textAlign: 'center' }}>
            {this.state.error}
          </p>
          <button
            onClick={() => this.setState({ hasError: false, error: '' })}
            style={{
              marginTop: 8, padding: '6px 16px', background: '#1a2f45', border: '1px solid #2a4a6a',
              borderRadius: 6, color: '#94a3b8', fontSize: 12, cursor: 'pointer',
            }}
          >
            Retry
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
