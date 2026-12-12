import React from 'react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected application error occurred.',
    };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#060911] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-white/10 bg-[#0D1526] rounded-xl p-8 space-y-4">
            <h2 className="font-display text-xl font-semibold text-white">
              Session Interrupted
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              We encountered an unexpected error while syncing your learning session. Please reload to continue safely.
            </p>
            <div className="text-xs font-mono text-slate-400 bg-[#060911] border border-white/5 rounded-lg p-3 break-all">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium bg-emerald-600 hover:bg-emerald-500 text-white rounded-lg transition-colors"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
