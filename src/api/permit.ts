import { ApiError, type ApiRequest } from './client.ts'
import type {
  Application,
  ApplicationListItem,
  DocumentUpload,
  Pass,
  PermitType,
  PicnicDetails,
  PicnicLimits,
  SubmitRequest,
  UndertakingOtpResult,
} from './types.ts'

export interface SignInIdentity {
  merchantShortId: string
  city: string
  mobileNumber: string
}

const MOBILE_COUNTRY_CODE = '+91'
const PERMIT_TYPE: PermitType = 'PICNIC'

function applicationPath(applicationId: string, action = ''): string {
  return `/application/${encodeURIComponent(applicationId)}${action}`
}

/** Response bodies are trusted to match the API contract. */
export function createPermitApi(transport: (request: ApiRequest) => Promise<unknown>) {
  async function call<T>(request: ApiRequest): Promise<T> {
    return (await transport(request)) as T
  }
  const identityBody = (identity: SignInIdentity) => ({
    ...identity,
    mobileCountryCode: MOBILE_COUNTRY_CODE,
  })

  return {
    requestSignInOtp: (identity: SignInIdentity) =>
      call<unknown>({ method: 'POST', path: '/auth/otp', body: identityBody(identity) }),

    verifySignInOtp: (identity: SignInIdentity, otp: string) =>
      call<{ token: string }>({
        method: 'POST',
        path: '/auth/verify',
        body: { ...identityBody(identity), otp },
      }),

    logout: () => call<unknown>({ method: 'POST', path: '/auth/logout' }),

    /** The latest return time is included only when a travel date is given. */
    getLimits: async (travelDate: string | null): Promise<PicnicLimits> => {
      const response = await call<{ picnic?: PicnicLimits | null }>({
        method: 'GET',
        path: '/limits',
        enumQuery: { permitType: PERMIT_TYPE },
        ...(travelDate === null ? {} : { query: { travelDate } }),
      })
      if (response.picnic === null || response.picnic === undefined) {
        throw new ApiError(200, null, 'The server sent no picnic limits.')
      }
      return response.picnic
    },

    listApplications: async () => {
      const response = await call<{ applications: ApplicationListItem[] }>({
        method: 'GET',
        path: '/application/list',
        enumQuery: { permitType: PERMIT_TYPE },
      })
      return response.applications
    },

    createApplication: (picnic: PicnicDetails) =>
      call<{ applicationId: string; referenceNo: string }>({
        method: 'POST',
        path: '/application',
        body: { permitType: PERMIT_TYPE, details: { picnic } },
      }),

    updateApplication: (applicationId: string, picnic: PicnicDetails) =>
      call<unknown>({
        method: 'PUT',
        path: applicationPath(applicationId),
        body: { details: { picnic } },
      }),

    getApplication: (applicationId: string) =>
      call<Application>({ method: 'GET', path: applicationPath(applicationId) }),

    uploadDocument: (applicationId: string, upload: DocumentUpload) =>
      call<unknown>({
        method: 'POST',
        path: applicationPath(applicationId, '/document'),
        body: upload,
      }),

    requestUndertakingOtps: (applicationId: string) =>
      call<UndertakingOtpResult>({
        method: 'POST',
        path: applicationPath(applicationId, '/undertakingOtp'),
      }),

    submitApplication: (applicationId: string, submission: SubmitRequest) =>
      call<unknown>({
        method: 'POST',
        path: applicationPath(applicationId, '/submit'),
        body: submission,
      }),

    withdrawApplication: (applicationId: string) =>
      call<unknown>({ method: 'POST', path: applicationPath(applicationId, '/withdraw') }),

    getPass: (applicationId: string) =>
      call<Pass>({ method: 'GET', path: applicationPath(applicationId, '/pass') }),
  }
}

export type PermitApi = ReturnType<typeof createPermitApi>
