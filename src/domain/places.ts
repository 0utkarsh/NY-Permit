import type { PicnicPlace } from '../api/types.ts'

/** Kamrup Metropolitan, where the map opens when nothing is pinned yet. */
export const MAP_START = { centre: { lat: 26.14, lon: 91.74 }, zoom: 11 }

const round = (value: number) => Math.round(value * 1e5) / 1e5

export function roundPlace({ lat, lon }: PicnicPlace): PicnicPlace {
  return { lat: round(lat), lon: round(lon) }
}

export function validPlace(value: unknown): PicnicPlace | null {
  if (typeof value !== 'object' || value === null) return null
  const lat: unknown = Reflect.get(value, 'lat')
  const lon: unknown = Reflect.get(value, 'lon')
  const usable =
    typeof lat === 'number' &&
    typeof lon === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lon) &&
    Math.abs(lat) <= 90 &&
    Math.abs(lon) <= 180
  return usable ? { lat, lon } : null
}

export function samePlace(a: PicnicPlace | null, b: PicnicPlace | null): boolean {
  if (a === null || b === null) return a === b
  return a.lat === b.lat && a.lon === b.lon
}

export function osmLink({ lat, lon }: PicnicPlace): string {
  return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`
}

/** A chosen place names the field only when it is empty or still holds the last name we filled in. */
export function nextPlaceText(current: string, autoFilled: string | null, suggestion: string): string {
  return current.trim() === '' || current === autoFilled ? suggestion : current
}
