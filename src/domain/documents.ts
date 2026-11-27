import type { PermitDocumentType } from '../api/types.ts'

export interface ValidityChoice {
  validUntil: string
  lifetime: boolean
}

export function takesValidity(documentType: PermitDocumentType): boolean {
  return documentType !== 'CHALLAN_STATUS'
}

export function allowsLifetime(documentType: PermitDocumentType): boolean {
  return documentType === 'ROAD_TAX'
}

/** The validity fields sent with a photo, or null while a required date is still missing. */
export function validityFor(
  documentType: PermitDocumentType,
  choice: ValidityChoice,
): { validUntil: string | null; lifetime: boolean } | null {
  if (!takesValidity(documentType)) return { validUntil: null, lifetime: false }
  if (allowsLifetime(documentType) && choice.lifetime) return { validUntil: null, lifetime: true }
  return choice.validUntil === '' ? null : { validUntil: choice.validUntil, lifetime: false }
}
