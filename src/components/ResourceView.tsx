import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { Alert } from './Alert.tsx'
import type { Resource } from './useResource.ts'

interface ResourceViewProps<T> {
  resource: Resource<T>
  onRetry: () => void
  children: (data: T) => ReactNode
}

export function ResourceView<T>({ resource, onRetry, children }: ResourceViewProps<T>) {
  switch (resource.status) {
    case 'loading':
      return (
        <p role="status" className="py-8 text-slate-600">
          Loading...
        </p>
      )
    case 'error':
      return (
        <>
          <Alert tone="error">{resource.message}</Alert>
          <div className="actions">
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              Try again
            </button>
            <Link className="btn btn-secondary" to="/">
              My applications
            </Link>
          </div>
        </>
      )
    case 'ready':
      return <>{children(resource.data)}</>
  }
}
