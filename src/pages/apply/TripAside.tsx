import { useId } from 'react'
import type { Limits } from '../../components/useLimits.ts'
import type { FormState } from '../../domain/form.ts'
import { DraftBadge, draftDetail, type DraftState } from './DraftBadge.tsx'
import { Icon } from './Icon.tsx'
import type { WizardStep } from './steps.ts'
import { TripFacts, type PhotoProgress } from './TripFacts.tsx'
import { isBlank } from './tripHints.ts'
import { TripRules } from './TripRules.tsx'

interface TripAsideProps {
  form: FormState
  limits: Limits
  step: WizardStep
  draft: DraftState
  referenceNo: string | null
  photos: PhotoProgress | null
  lastDate: string | null
}

/**
 * The rules this trip has to meet and the trip so far, beside the form on a wide screen. It
 * is shown on every step, so the layout does not jump, and is hidden where there is no room.
 * The rules come first and are open on the first step only. They scroll away with the page,
 * never inside a box of their own, and the trip so far then stays in view where the screen
 * is tall enough for it.
 */
export function TripAside({ form, limits, step, draft, referenceNo, photos, lastDate }: TripAsideProps) {
  const titleId = useId()
  return (
    <aside aria-labelledby={titleId} className="hidden flex-col gap-4 self-stretch lg:flex print:hidden">
      <details
        open={step === 'trip'}
        className="group rounded-xl border border-slate-200 bg-white px-5 py-2 shadow-card"
      >
        <summary className="summary-plain flex min-h-11 items-center justify-between gap-2 font-semibold text-slate-900">
          Rules for this trip
          <Icon
            name="chevronDown"
            className="text-slate-500 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <div className="pt-1 pb-3">
          <TripRules form={form} limits={limits} lastDate={lastDate} />
        </div>
      </details>
      <div className="rounded-xl border border-slate-200 bg-white shadow-card [@media(min-height:45rem)]:sticky [@media(min-height:45rem)]:top-32">
        <div className="border-b border-slate-200 px-5 py-4">
          <div className="flex items-center justify-between gap-3">
            <h2 id={titleId} className="text-base font-semibold text-slate-900">
              Your trip
            </h2>
            <DraftBadge state={draft} />
          </div>
          <p className="mt-1 text-sm text-slate-600">{draftDetail(draft, referenceNo)}</p>
        </div>
        <div className="px-5 py-4">
          {isBlank(form) && photos === null ? (
            <p className="text-sm text-slate-600">Your answers appear here as you fill in the form.</p>
          ) : (
            <TripFacts form={form} limits={limits.limits} step={step} photos={photos} />
          )}
        </div>
      </div>
    </aside>
  )
}
