// Where each of the server's rule failures belongs in the application steps.
import type { PermitDocumentType, RuleFailure } from '../api/types.ts'
import type { DetailStep } from './form.ts'
import { DOCUMENT_LABELS } from './labels.ts'
import { districtRuleText, stepsInConditions } from './ruleText.ts'

export type RuleStep = DetailStep | 'photos'

const STEPS_BY_CODE: Readonly<Record<string, RuleStep[]>> = {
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
  LICENCE_CLASS_CAR: ['driver'],
  LICENCE_CLASS_SUV_VAN: ['driver'],
  LICENCE_CLASS_TRAVELLER: ['driver'],
  LICENCE_CLASS_BUS: ['driver'],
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

/**
 * The steps where a failure can be fixed, best first. A code not known here goes to the steps
 * its conditions are about, if they can be read.
 */
export function stepsFor(failure: RuleFailure): RuleStep[] {
  const known = Object.hasOwn(STEPS_BY_CODE, failure.code) ? STEPS_BY_CODE[failure.code] : undefined
  return known ?? stepsInConditions(failure.conditions)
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

/** The server's message, or words for the district rule when it sends none. */
function textOf(failure: RuleFailure): string {
  const message = failure.message ?? ''
  return message.trim() === '' ? districtRuleText(failure) : message
}

/** Document messages start with the document's code, as in "RC: photo is missing." */
export function documentOf(failure: RuleFailure): PermitDocumentType | null {
  const message = failure.message ?? ''
  const prefix = message.slice(0, Math.max(0, message.indexOf(':')))
  return failure.code.startsWith('DOCUMENT_') && isDocumentType(prefix) ? prefix : null
}

/** A document message without its leading code, for use under the document's own title. */
export function messageOnCard(failure: RuleFailure): string {
  const text = textOf(failure)
  const documentType = documentOf(failure)
  if (documentType === null) return text
  const rest = text.slice(documentType.length + 1).trim()
  return rest.charAt(0).toUpperCase() + rest.slice(1)
}

/** The failure in words, with a document code replaced by the document's name. */
export function readableMessage(failure: RuleFailure): string {
  const text = textOf(failure)
  const documentType = documentOf(failure)
  return documentType === null ? text : `${DOCUMENT_LABELS[documentType]}${text.slice(documentType.length)}`
}

/** The part of the SOP a failure comes from, or null for a form problem or a rule that names none. */
export function clauseOf({ clause }: RuleFailure): string | null {
  return clause === null || clause === '' || clause === 'FORM' ? null : clause
}

/** Tells failures in one list apart. */
export const failureKey = (failure: RuleFailure): string => `${failure.code} ${readableMessage(failure)}`
