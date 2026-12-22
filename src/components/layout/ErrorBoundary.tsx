import { Component, type ReactNode } from 'react';
import { ErrorState } from '@/components/ui/states';

/** Last resort for a crash while rendering. Reloading is the safest way back. */
export class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  override state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  override render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="mx-auto max-w-md p-6 pt-24">
        <ErrorState
          error={new Error('Something went wrong on this page. Your saved data is safe.')}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }
}
