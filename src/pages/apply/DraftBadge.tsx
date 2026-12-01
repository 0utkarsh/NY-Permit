import { Icon, type IconName } from './Icon.tsx'
import { STEP_TITLES, WIZARD_STEPS } from './steps.ts'

/** Whether what is on screen is stored on the server yet. "resaved" is a rejected application with nothing unsaved. */
export type DraftState = 'new' | 'unsaved' | 'saving' | 'saved' | 'resaved'

const BADGES: Record<DraftState, { text: string; tone: string; icon: IconName | null }> = {
  new: { text: 'Not saved yet', tone: 'badge-neutral', icon: 'info' },
  unsaved: { text: 'Unsaved changes', tone: 'badge-warn', icon: 'alert' },
  saving: { text: 'Saving...', tone: 'badge-info', icon: null },
  saved: { text: 'Draft saved', tone: 'badge-good', icon: 'check' },
  resaved: { text: 'No unsaved changes', tone: 'badge-good', icon: 'check' },
}

/** The step that saves the draft, as the applicant sees it named. */
export const SAVE_STEP = `step ${String(WIZARD_STEPS.indexOf('passengers') + 1)}, ${STEP_TITLES.passengers}`

/** Deliberately not a live region: the save itself is announced by the page that follows. */
export function DraftBadge({ state, className = '' }: { state: DraftState; className?: string }) {
  const { text, tone, icon } = BADGES[state]
  return (
    <span className={`badge ${tone} ${className}`}>
      {icon === null ? <span aria-hidden="true" className="spinner size-3.5" /> : <Icon name={icon} size="size-4" />}
      {text}
    </span>
  )
}

export function draftDetail(state: DraftState, referenceNo: string | null): string {
  switch (state) {
    case 'new':
      return `Saved as a draft when you finish ${SAVE_STEP}. Until then, closing or reloading this page loses what you typed.`
    case 'unsaved':
      return `Your changes are saved when you finish ${SAVE_STEP}.`
    case 'saving':
      return 'Saving your answers...'
    case 'saved':
      return `Reference ${referenceNo ?? ''}. Not submitted yet.`
    case 'resaved':
      return `Reference ${referenceNo ?? ''}. Not submitted again yet.`
  }
}
