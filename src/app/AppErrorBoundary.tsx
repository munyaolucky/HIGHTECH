import React from 'react';
import { AlertTriangle, Home, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  State
> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected rendering error occurred.',
    };
  }

  componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[UI ErrorBoundary]', error, info.componentStack);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    if (typeof window !== 'undefined') {
      window.location.reload();
    }
  };

  private handleGoHome = () => {
    this.setState({ hasError: false, message: '' });
    if (typeof window !== 'undefined') {
      window.location.assign('/');
    }
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="min-h-screen bg-[var(--ht-bg)] text-[var(--ht-text)] flex items-center justify-center p-6"
        >
          <section className="w-full max-w-lg rounded-2xl border border-[var(--ht-border)] bg-[var(--ht-surface)] p-7 text-center shadow-[var(--ht-shadow-md)] space-y-4">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--ht-danger-soft)] text-[var(--ht-danger)]">
              <AlertTriangle size={28} aria-hidden="true" />
            </div>
            <h1 className="text-xl font-bold text-[var(--ht-text)] tracking-tight">
              Something went wrong in the workspace
            </h1>
            <p className="text-sm text-[var(--ht-text-muted)] leading-relaxed">
              {this.state.message}
            </p>
            <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReload}
                className="ht-button ht-button--primary"
              >
                <RotateCcw size={16} aria-hidden="true" />
                <span>Reload Workspace</span>
              </button>
              <button
                type="button"
                onClick={this.handleGoHome}
                className="ht-button ht-button--secondary"
              >
                <Home size={16} aria-hidden="true" />
                <span>College Home</span>
              </button>
            </div>
          </section>
        </div>
      );
    }

    return this.props.children;
  }
}

export default AppErrorBoundary;
