const BASE_PATH = '/ui/permit'
const UNREACHABLE = 'Could not reach the server. Check your connection and try again.'
const UNAVAILABLE = 'The service is not available right now. Please try again in a few minutes.'

export interface ApiRequest {
  method: 'GET' | 'POST' | 'PUT'
  path: string
  /** Fixed-value URL parameters. This platform reads them as JSON, quotes included. */
  enumQuery?: Record<string, string>
  /** Free-form URL parameters, such as dates, which are sent as they are. */
  query?: Record<string, string>
  body?: object
  token?: string
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string | null

  constructor(status: number, code: string | null, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

export function buildRequest(request: ApiRequest): { url: string; init: RequestInit } {
  const parameters: [string, string][] = [
    ...Object.entries(request.enumQuery ?? {}).map(
      ([name, value]): [string, string] => [name, JSON.stringify(value)],
    ),
    ...Object.entries(request.query ?? {}),
  ]
  const query = parameters
    .map(([name, value]) => `${encodeURIComponent(name)}=${encodeURIComponent(value)}`)
    .join('&')

  const headers: Record<string, string> = {}
  if (request.body !== undefined) headers['Content-Type'] = 'application/json'
  if (request.token !== undefined) headers['x-permit-token'] = request.token

  const init: RequestInit = { method: request.method, headers, cache: 'no-store' }
  if (request.body !== undefined) init.body = JSON.stringify(request.body)

  return { url: `${BASE_PATH}${request.path}${query === '' ? '' : `?${query}`}`, init }
}

function textField(value: unknown, name: string): string | null {
  if (typeof value !== 'object' || value === null) return null
  const field: unknown = Reflect.get(value, name)
  return typeof field === 'string' && field !== '' ? field : null
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    return undefined
  }
}

export function errorFromResponse(status: number, text: string): ApiError {
  const body = parseJson(text)
  const code = textField(body, 'errorCode')
  const message = textField(body, 'errorMessage')
  if (status === 401) return new ApiError(status, code, 'Your session has ended. Sign in again.')
  if (message !== null) return new ApiError(status, code, message)
  if (status >= 500) return new ApiError(status, code, UNAVAILABLE)
  const reference = code ?? `HTTP ${String(status)}`
  return new ApiError(status, code, `The server did not accept the request (${reference}).`)
}

export async function send(request: ApiRequest, fetchImpl: typeof fetch = fetch): Promise<unknown> {
  const { url, init } = buildRequest(request)
  let status: number
  let ok: boolean
  let text: string
  try {
    const response = await fetchImpl(url, init)
    status = response.status
    ok = response.ok
    text = await response.text()
  } catch {
    throw new ApiError(0, null, UNREACHABLE)
  }
  if (!ok) throw errorFromResponse(status, text)
  const body = parseJson(text)
  if (body === undefined) throw new ApiError(status, null, UNAVAILABLE)
  return body
}

export function messageOf(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Please try again.'
}
