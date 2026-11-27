// Redraws a chosen photo on a canvas before upload. This applies the camera's orientation,
// shrinks large pictures and leaves behind metadata such as the GPS position.
import {
  encodeWithinLimit,
  encodingPlan,
  fitWithin,
  rejectionFor,
  SIGNATURE_BYTES,
  sniffFileKind,
  type Encoding,
  type PhotoType,
  type Size,
} from './decide.ts'

export interface PreparedPhoto {
  blob: Blob
  contentType: PhotoType
  size: Size
}

/** A problem with the chosen file, worded for the person who chose it. */
export class PhotoError extends Error {}

const UNREADABLE = 'This photo could not be read. It may be damaged. Choose another one.'

function encodeCanvas(bitmap: ImageBitmap, size: Size, encoding: Encoding): Promise<Blob> {
  const canvas = document.createElement('canvas')
  canvas.width = size.width
  canvas.height = size.height
  const context = canvas.getContext('2d')
  if (context === null) throw new PhotoError('This browser cannot prepare photos.')
  // JPEG has no transparency; without this, see-through areas would turn black.
  context.fillStyle = '#ffffff'
  context.fillRect(0, 0, size.width, size.height)
  context.imageSmoothingQuality = 'high'
  context.drawImage(bitmap, 0, 0, size.width, size.height)
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob === null) reject(new PhotoError(UNREADABLE))
        else resolve(blob)
      },
      encoding.type,
      encoding.quality,
    )
  })
}

export async function preparePhoto(file: File): Promise<PreparedPhoto> {
  const header = new Uint8Array(await file.slice(0, SIGNATURE_BYTES).arrayBuffer())
  const kind = sniffFileKind(header)
  if (kind !== 'image/jpeg' && kind !== 'image/png') throw new PhotoError(rejectionFor(kind))

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new PhotoError(UNREADABLE)
  }
  try {
    const sizeFor = (encoding: Encoding) => fitWithin(bitmap, encoding.maxSide)
    const chosen = await encodeWithinLimit(encodingPlan(kind), (encoding) =>
      encodeCanvas(bitmap, sizeFor(encoding), encoding),
    )
    if (chosen === null) {
      throw new PhotoError('This photo stays over 5 MB even after shrinking. Choose another one.')
    }
    return {
      blob: chosen.result,
      contentType: chosen.encoding.type,
      size: sizeFor(chosen.encoding),
    }
  } finally {
    bitmap.close()
  }
}

/** The photo as bare base64, without the "data:...;base64," prefix. */
export function toBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => {
      const url = typeof reader.result === 'string' ? reader.result : ''
      resolve(url.slice(url.indexOf(',') + 1))
    }
    reader.onerror = () => {
      reject(new PhotoError(UNREADABLE))
    }
    reader.readAsDataURL(blob)
  })
}
