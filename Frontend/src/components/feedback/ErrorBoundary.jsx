import { Component } from 'react';
import { ErrorState } from '@/components/ui';

/** Catches render errors so one broken widget never blanks the whole app. */
export class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    // Hook point for monitoring (e.g. Sentry.captureException(error, { extra: info })).
    console.error('[ErrorBoundary]', error, info?.componentStack);
  }

  render() {
    if (this.state.error) {
      return (
        <ErrorState
          title="This page hit a problem"
          error={{ message: 'An unexpected error occurred. Reload to continue.' }}
          onRetry={() => this.setState({ error: null })}
        />
      );
    }
    return this.props.children;
  }
}
