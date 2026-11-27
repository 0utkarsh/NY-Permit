import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { Alert } from './Alert.tsx'
import type { Resource } from './useResource.ts'

interface ResourceViewProps<T> {
  resource: Resource<T>
  onRetry: () => void
  children: (data: T) => ReactNode
}

export function ResourceView<T>({ resource, onRetry, children }: ResourceViewProps<T>) {
  const onList = useLocation().pathname === '/'
  switch (resource.status) {
    case 'loading':
      return (
        <p role="status" className="card flex items-center justify-center gap-3 py-10 text-slate-600">
          <span aria-hidden="true" className="spinner" />
          Loading...
        </p>
      )
    case 'error':
      return (
        <div className="card">
          <h2 className="card-title">This could not be loaded</h2>
          <Alert tone="error">{resource.message}</Alert>
          <div className="flex flex-col gap-3 sm:flex-row">
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              Try again
            </button>
            {!onList && (
              <Link className="btn btn-secondary" to="/">
                My applications
              </Link>
            )}
          </div>
        </div>
      )
    case 'ready':
      return <>{children(resource.data)}</>
  }
}
