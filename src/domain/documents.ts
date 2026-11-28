import type { PermitDocumentType } from '../api/types.ts'
import { isCalendarDate } from './validation.ts'

export interface ValidityChoice {
  validUntil: string
  lifetime: boolean
}

const WITHOUT_VALIDITY: readonly PermitDocumentType[] = ['CHALLAN_STATUS', 'APPLICANT_AADHAAR', 'DRIVER_AADHAAR']

export const AADHAAR_DOWNLOAD_URL = 'https://myaadhaar.uidai.gov.in'

export function takesValidity(documentType: PermitDocumentType): boolean {
  return !WITHOUT_VALIDITY.includes(documentType)
}

export function allowsLifetime(documentType: PermitDocumentType): boolean {
  return documentType === 'ROAD_TAX'
}

export function isMaskedAadhaar(documentType: PermitDocumentType): boolean {
  return documentType === 'APPLICANT_AADHAAR' || documentType === 'DRIVER_AADHAAR'
}

/** The validity fields sent with a photo, or null while a required date is missing or not a real date. */
export function validityFor(
  documentType: PermitDocumentType,
  choice: ValidityChoice,
): { validUntil: string | null; lifetime: boolean } | null {
  if (!takesValidity(documentType)) return { validUntil: null, lifetime: false }
  if (allowsLifetime(documentType) && choice.lifetime) return { validUntil: null, lifetime: true }
  return isCalendarDate(choice.validUntil) ? { validUntil: choice.validUntil, lifetime: false } : null
}
