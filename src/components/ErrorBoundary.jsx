import { Component } from 'react';

/**
 * Catches render errors in its subtree so one broken component shows a message
 * instead of blanking the whole app (which is what the original quiz bug did).
 * `resetKey` — when it changes (e.g. the URL), the boundary clears its error.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }

  static getDerivedStateFromError(error) {
    return { error };
  }

  componentDidCatch(error, info) {
    if (import.meta.env?.DEV) console.error('Render error caught by ErrorBoundary:', error, info?.componentStack);
  }

  componentDidUpdate(prevProps) {
    if (this.state.error && prevProps.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  render() {
    if (!this.state.error) return this.props.children;
    return (
      <div className="error-panel" role="alert">
        <h2>Something went wrong on this page.</h2>
        <p>The rest of the site still works. Try again, or go back to the topic list.</p>
        <div className="row-gap">
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ error: null })}>Try again</button>
          <a className="btn btn-ghost" href="/dsa">Back to DSA topics</a>
        </div>
      </div>
    );
  }
}
