// The decisions about a chosen photo, kept free of browser APIs so they can be tested.

export const MAX_BYTES = 5 * 1024 * 1024
export const MAX_SIDE = 2000
/** Below this size and quality, small print on documents stops being dependable. */
const FALLBACK_SIDE = 1600

export type PhotoType = 'image/jpeg' | 'image/png'
export type FileKind = PhotoType | 'pdf' | 'heic' | 'other'

/** Enough leading bytes for every signature checked below. */
export const SIGNATURE_BYTES = 12

function startsWith(bytes: Uint8Array, signature: number[], offset = 0): boolean {
  return signature.every((byte, index) => bytes[offset + index] === byte)
}

const ascii = (text: string) => Array.from(text, (character) => character.charCodeAt(0))

/** Goes by the file's own first bytes, not its name or the type the device reports. */
export function sniffFileKind(bytes: Uint8Array): FileKind {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg'
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png'
  if (startsWith(bytes, ascii('%PDF'))) return 'pdf'
  const isHeif =
    startsWith(bytes, ascii('ftyp'), 4) &&
    ['heic', 'heix', 'hevc', 'mif1', 'msf1'].some((brand) => startsWith(bytes, ascii(brand), 8))
  return isHeif ? 'heic' : 'other'
}

export function rejectionFor(kind: Exclude<FileKind, PhotoType>): string {
  switch (kind) {
    case 'pdf':
      return 'PDF files are not accepted yet. Take a photo or screenshot of the document and choose that JPG or PNG.'
    case 'heic':
      return 'HEIC photos are not accepted. Set your camera to save JPG ("Most compatible"), or choose a JPG or PNG copy.'
    case 'other':
      return 'This file is not a JPG or PNG photo. Choose a JPG or PNG.'
  }
}

export interface Size {
  width: number
  height: number
}

/** Shrinks to fit within a longest side, keeping proportions. Never enlarges. */
export function fitWithin(size: Size, maxSide: number): Size {
  const scale = Math.min(1, maxSide / Math.max(size.width, size.height))
  return {
    width: Math.max(1, Math.round(size.width * scale)),
    height: Math.max(1, Math.round(size.height * scale)),
  }
}

export interface Encoding {
  type: PhotoType
  maxSide: number
  quality?: number
}

/**
 * What to try, best first. A PNG (often a screenshot, where sharp text matters) stays a
 * PNG when it fits. JPEG quality is lowered before the picture is made any smaller.
 */
export function encodingPlan(source: PhotoType): Encoding[] {
  const lossless: Encoding[] = source === 'image/png' ? [{ type: 'image/png', maxSide: MAX_SIDE }] : []
  return [
    ...lossless,
    { type: 'image/jpeg', maxSide: MAX_SIDE, quality: 0.9 },
    { type: 'image/jpeg', maxSide: MAX_SIDE, quality: 0.8 },
    { type: 'image/jpeg', maxSide: FALLBACK_SIDE, quality: 0.8 },
  ]
}

/** The first encoding in the plan whose result is within the upload limit. */
export async function encodeWithinLimit<T extends { size: number }>(
  plan: Encoding[],
  encode: (encoding: Encoding) => Promise<T>,
): Promise<{ encoding: Encoding; result: T } | null> {
  for (const encoding of plan) {
    const result = await encode(encoding)
    if (result.size <= MAX_BYTES) return { encoding, result }
  }
  return null
}
