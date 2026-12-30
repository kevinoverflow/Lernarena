import { Component } from 'react';

/* Fängt Renderfehler einer Ansicht ab, statt die ganze App zu leeren. */
export default class ErrorBoundary extends Component {
  constructor(props) { super(props); this.state = { error: null }; }
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { window.__errs && window.__errs.push('boundary: ' + error.message); }
  render() {
    if (this.state.error) {
      return (
        <div className="panel" style={{ borderColor: '#ff5b23' }}>
          <b>Diese Ansicht ist abgestürzt.</b>
          <div className="small" style={{ marginTop: 6 }}>{String(this.state.error && this.state.error.message || this.state.error)}</div>
          <div className="row"><button className="btn small primary" onClick={() => this.setState({ error: null })}>Nochmal versuchen</button></div>
        </div>
      );
    }
    return this.props.children;
  }
}
