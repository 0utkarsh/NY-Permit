// People have a first and a last name, kept apart in the form and in the API. They are put
// together only to be shown, and to compare the group leader with the passengers.
import { normaliseText } from './validation.ts'

export interface PersonName {
  firstName: string
  lastName: string
}

export const emptyName = (): PersonName => ({ firstName: '', lastName: '' })

/** A last name can be missing only on an application from before it was required. */
export const nameFromSaved = (firstName: string, lastName: string | null | undefined): PersonName => ({
  firstName,
  lastName: lastName ?? '',
})

/** The two parts as they are saved. */
export function toSavedName({ firstName, lastName }: PersonName): PersonName {
  return { firstName: normaliseText(firstName), lastName: normaliseText(lastName) }
}

/** Both parts in one line, to show. */
export function displayName(firstName: string, lastName: string | null | undefined): string {
  return normaliseText(`${firstName} ${lastName ?? ''}`)
}

export const fullName = ({ firstName, lastName }: PersonName): string => displayName(firstName, lastName)
