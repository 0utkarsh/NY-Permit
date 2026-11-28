import { roundPlace } from '../domain/places.ts'
import type { PicnicPlace } from './types.ts'

const PHOTON = 'https://photon.komoot.io'
const ASSAM_BBOX = '89.6,24.1,96.1,28.0'
const BIAS = { lat: '26.14', lon: '91.74' }
export const NAME_LIMIT = 200

const UNREACHABLE =
  'The map search could not be reached. Check your connection, or type the place name yourself.'
const BUSY = 'The map search is busy. Wait a minute and try again, or type the place name yourself.'
const FAILED = 'The map search is not working right now. You can still type the place name.'

export interface PlaceResult {
  id: string
  /** Short enough for the text field, such as "Ganeshguri, Guwahati". */
  name: string
  /** The wider area, to tell places with the same name apart. */
  detail: string
  place: PicnicPlace
}

export class PlaceSearchError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'PlaceSearchError'
  }
}

export function searchUrl(query: string): string {
  const parameters = new URLSearchParams({
    q: query.trim(),
    limit: '5',
    lang: 'en',
    lat: BIAS.lat,
    lon: BIAS.lon,
    bbox: ASSAM_BBOX,
  })
  return `${PHOTON}/api/?${parameters.toString()}`
}

export function reverseUrl({ lat, lon }: PicnicPlace): string {
  const parameters = new URLSearchParams({ lat: String(lat), lon: String(lon), lang: 'en', limit: '1' })
  return `${PHOTON}/reverse?${parameters.toString()}`
}

const PRIMARY = ['name', 'street', 'locality', 'district', 'city', 'county', 'state']
const AREA = ['city', 'county']
const CONTEXT = ['district', 'locality', 'city', 'county', 'state']

function textOf(value: object, key: string): string | null {
  const field: unknown = Reflect.get(value, key)
  return typeof field === 'string' && field.trim() !== '' ? field.trim() : null
}

const sameName = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()

function unused(values: (string | null)[], taken: string[]): string[] {
  const kept: string[] = []
  for (const value of values) {
    if (value !== null && ![...taken, ...kept].some((item) => sameName(item, value))) kept.push(value)
  }
  return kept
}

export function describePlace(properties: unknown): { name: string; detail: string } | null {
  if (typeof properties !== 'object' || properties === null) return null
  const get = (key: string) => textOf(properties, key)
  const [primary] = unused(PRIMARY.map(get), [])
  if (primary === undefined) return null
  const [area] = unused(AREA.map(get), [primary])
  const named = area === undefined ? [primary] : [primary, area]
  return {
    name: named.join(', ').slice(0, NAME_LIMIT),
    detail: unused(CONTEXT.map(get), named).join(', '),
  }
}

function pointOf(geometry: unknown): PicnicPlace | null {
  if (typeof geometry !== 'object' || geometry === null) return null
  const coordinates: unknown = Reflect.get(geometry, 'coordinates')
  if (!Array.isArray(coordinates)) return null
  const lon: unknown = coordinates[0]
  const lat: unknown = coordinates[1]
  if (typeof lat !== 'number' || typeof lon !== 'number') return null
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null
  return roundPlace({ lat, lon })
}

/** Photon answers in GeoJSON. Anything without a point and a name is left out, and so are repeats. */
export function placesFromPhoton(body: unknown): PlaceResult[] {
  if (typeof body !== 'object' || body === null) return []
  const features: unknown = Reflect.get(body, 'features')
  if (!Array.isArray(features)) return []
  const list: unknown[] = features
  const results: PlaceResult[] = []
  for (const feature of list) {
    if (typeof feature !== 'object' || feature === null) continue
    const place = pointOf(Reflect.get(feature, 'geometry'))
    const label = describePlace(Reflect.get(feature, 'properties'))
    if (place === null || label === null) continue
    if (results.some((result) => result.name === label.name && result.detail === label.detail)) continue
    results.push({ id: `${String(results.length)}:${String(place.lat)},${String(place.lon)}`, ...label, place })
  }
  return results
}

const TIMEOUT_MS = 8000

async function ask(url: string, signal: AbortSignal, fetchImpl: typeof fetch): Promise<unknown> {
  let response: Response
  try {
    response = await fetchImpl(url, {
      signal: AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    })
  } catch (error) {
    if (signal.aborted) throw error
    throw new PlaceSearchError(UNREACHABLE)
  }
  if (response.status === 429) throw new PlaceSearchError(BUSY)
  if (!response.ok) throw new PlaceSearchError(FAILED)
  try {
    const body: unknown = await response.json()
    return body
  } catch (error) {
    if (signal.aborted) throw error
    throw new PlaceSearchError(FAILED)
  }
}

export async function searchPlaces(
  query: string,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<PlaceResult[]> {
  return placesFromPhoton(await ask(searchUrl(query), signal, fetchImpl))
}

export async function placeAt(
  place: PicnicPlace,
  signal: AbortSignal,
  fetchImpl: typeof fetch = fetch,
): Promise<PlaceResult | null> {
  return placesFromPhoton(await ask(reverseUrl(place), signal, fetchImpl))[0] ?? null
}

export function searchFailure(error: unknown): string {
  return error instanceof PlaceSearchError ? error.message : FAILED
}
