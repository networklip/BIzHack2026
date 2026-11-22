/**
 * Error boundaries: one per page, one per 3D scene, one around the assistant.
 * A crashed scene falls back to its list view rather than taking the page down.
 */
import { Component } from 'react'
import { AlertTriangle, RotateCcw, Box } from 'lucide-react'
import { Button, EmptyState, Skeleton } from './ui'

export class ErrorBoundary extends Component {
  constructor(props) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error }
  }

  componentDidCatch(error, info) {
    if (import.meta.env?.DEV) console.error('[GridPulse ErrorBoundary]', error, info)
  }

  render() {
    if (!this.state.hasError) return this.props.children
    if (this.props.fallback !== undefined) return this.props.fallback
    const retry = () => this.setState({ hasError: false, error: null })
    return (
      <EmptyState
        icon={AlertTriangle}
        tone="warn"
        title={`${this.props.label || 'This view'} hit a problem`}
        message={typeof this.state.error?.message === 'string' ? this.state.error.message : 'Something went wrong while rendering.'}
        action={<Button icon={RotateCcw} onClick={retry}>Try again</Button>}
      />
    )
  }
}

/** Shown in place of a WebGL scene that failed or isn't supported. */
export function ThreeDFallback({ label = '3D view', onUseList }) {
  return (
    <EmptyState
      icon={Box}
      tone="warn"
      title={`${label} unavailable`}
      message="This device or browser couldn’t start WebGL. The same data is in the list view."
      action={onUseList && <Button onClick={onUseList}>Show list view</Button>}
    />
  )
}

export { Skeleton, EmptyState }
