// Where each of the server's rule failures belongs in the application steps.
import type { PermitDocumentType, RuleFailure } from '../api/types.ts'
import type { DetailStep } from './form.ts'
import { findingWords } from './findings.ts'
import { DOCUMENT_LABELS } from './labels.ts'

export type RuleStep = DetailStep | 'photos'

const STEPS_BY_CODE: Partial<Record<string, RuleStep[]>> = {
  LEAD_TIME: ['trip'],
  TOO_FAR_AHEAD: ['trip'],
  DEPARTURE_PASSED: ['trip'],
  EARLY_DEPARTURE: ['trip'],
  LATE_RETURN: ['trip'],
  RETURN_TOO_SOON: ['trip'],
  EXCLUDED_VEHICLE: ['vehicle'],
  UNPAID_CHALLAN: ['vehicle'],
  CHALLAN_COUNT: ['vehicle'],
  LICENCE_CLASS: ['driver'],
  LICENCE_NOT_COVERED: ['driver'],
  LICENCE_SUSPENDED: ['driver'],
  DRIVER_CONVICTION: ['driver'],
  DRIVER_UNFIT: ['driver'],
  ROUTE_UNFAMILIAR: ['driver'],
  OVER_CAPACITY: ['passengers'],
  TOO_MANY_PASSENGERS: ['passengers'],
  // Another booking of the vehicle or the driver on that date: any of the three can fix it.
  DUPLICATE: ['vehicle', 'driver', 'trip'],
  DOCUMENT_MISSING: ['photos'],
  DOCUMENT_EXPIRED: ['photos'],
}

/** The steps where a failure can be fixed, best first. Empty for a code not known here. */
export function stepsFor(failure: RuleFailure): RuleStep[] {
  return STEPS_BY_CODE[failure.code] ?? (failure.code.startsWith('LICENCE_CLASS') ? ['driver'] : [])
}

export function failuresFor(step: RuleStep, failures: RuleFailure[]): RuleFailure[] {
  return failures.filter((failure) => stepsFor(failure).includes(step))
}

/** The failures that only this step can fix. The rest belong to no single section. */
export function failuresOnlyFor(step: RuleStep, failures: RuleFailure[]): RuleFailure[] {
  return failuresFor(step, failures).filter((failure) => stepsFor(failure).length === 1)
}

/** A missing photo is simply work still to do; everything else is a problem to fix. */
export function isMissingPhoto(failure: RuleFailure): boolean {
  return failure.code === 'DOCUMENT_MISSING'
}

function isDocumentType(value: string): value is PermitDocumentType {
  return Object.hasOwn(DOCUMENT_LABELS, value)
}

/** Document messages start with the document's code, as in "RC: photo is missing." */
export function documentOf(failure: RuleFailure): PermitDocumentType | null {
  const { message } = failure
  if (!failure.code.startsWith('DOCUMENT_') || typeof message !== 'string') return null
  const prefix = message.slice(0, message.indexOf(':'))
  return isDocumentType(prefix) ? prefix : null
}

/** A document message without its leading code, for use under the document's own title. */
export function messageOnCard(failure: RuleFailure): string {
  const documentType = documentOf(failure)
  if (documentType === null) return findingWords(failure)
  const rest = findingWords(failure).slice(documentType.length + 1).trim()
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** The finding in words, with a document code replaced by the document's name. */
export function readableMessage(failure: RuleFailure): string {
  const documentType = documentOf(failure)
  const words = findingWords(failure)
  return documentType === null ? words : `${DOCUMENT_LABELS[documentType]}${words.slice(documentType.length)}`
}

/** The SOP clause to show after a finding, if it has one. */
export function clauseOf(failure: RuleFailure): string | null {
  const clause = failure.clause?.trim()
  return clause === undefined || clause === '' || clause === 'FORM' ? null : clause
}
