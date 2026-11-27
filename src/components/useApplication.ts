import { useCallback } from 'react'
import { useParams } from 'react-router'
import { useSession } from '../auth/sessionContext.ts'
import { useResource } from './useResource.ts'

export function useApplicationId(): string {
  return useParams().applicationId ?? ''
}

/** The application named in the address. */
export function useApplication() {
  const { api } = useSession()
  const applicationId = useApplicationId()
  const load = useCallback(() => api.getApplication(applicationId), [api, applicationId])
  return useResource(load)
}
