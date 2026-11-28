import type { Limits } from '../../components/useLimits.ts'
import { monthsAhead, noticeNeeded, returnRule, travelWindow } from '../../domain/district.ts'
import type { FormState } from '../../domain/form.ts'
import { formatDay } from '../../domain/format.ts'
import { Icon } from './Icon.tsx'
import { TripRules } from './TripRules.tsx'

const DOCUMENTS =
  "Keep JPG or PNG photos ready: registration certificate, insurance, PUC, road tax, driving licence, challan status, your masked Aadhaar (the person applying) and the driver's masked Aadhaar, where only the last 4 digits show. Some vehicles also need the fitness certificate, vehicle permit or speed limiter certificate."

interface RulesNoticeProps {
  form: FormState
  limits: Limits
}

/**
 * What to know before filling in the form. The numbers are the server's own. On a phone
 * only the main rules show, with the same full list as the wide screen behind a disclosure.
 * On a wide screen the rules sit beside the form instead, so only the photo reminder stays here.
 */
export function RulesNotice({ form, limits }: RulesNoticeProps) {
  const current = limits.limits
  const returnBy = current === null ? null : returnRule(current)
  return (
    <section
      aria-labelledby="before-you-start"
      className="mb-6 rounded-xl border border-brand-100 bg-brand-50 p-4 text-brand-900 sm:p-6"
    >
      <h2 id="before-you-start" className="card-title text-brand-900">
        Before you start
      </h2>
      <ul className="mt-3 space-y-3">
        {current !== null && returnBy !== null && (
          <>
            <li className="flex gap-3 lg:hidden">
              <Icon name="calendar" className="mt-0.5 text-brand-700" />
              <span>
                {`Apply ${noticeNeeded(current)} the trip, and up to ${monthsAhead(current)} ahead. `}
                If you apply now, you can travel from <strong>{formatDay(current.earliestTravelDate)}</strong> to{' '}
                <strong>{formatDay(travelWindow(current).latestTravelDate)}</strong>.
              </span>
            </li>
            <li className="flex gap-3 lg:hidden">
              <Icon name="clock" className="mt-0.5 text-brand-700" />
              {returnBy.bySunset ? (
                <span>
                  Leave at <strong>{current.earliestDepartureTime}</strong> or later, and be home by sunset or{' '}
                  <strong>{returnBy.time}</strong>, whichever is earlier. The time for your date shows when you choose it.
                </span>
              ) : (
                <span>
                  Leave at <strong>{current.earliestDepartureTime}</strong> or later, and be home by{' '}
                  <strong>{returnBy.time}</strong>.
                </span>
              )}
            </li>
          </>
        )}
        <li className="flex gap-3">
          <Icon name="camera" className="mt-0.5 text-brand-700" />
          <span className="lg:hidden">
            You upload photos of the vehicle and driver documents, your masked Aadhaar (the person applying) and the
            driver's masked Aadhaar, after step 4.
          </span>
          <span className="hidden lg:inline">{`${DOCUMENTS} You upload them after step 4.`}</span>
        </li>
      </ul>
      <details className="group mt-3 border-t border-brand-100 pt-2 lg:hidden">
        <summary className="link summary-plain">
          See all the rules
          <Icon
            name="chevronDown"
            size="size-4"
            className="ml-1 transition-transform group-open:rotate-180 motion-reduce:transition-none"
          />
        </summary>
        <div className="mt-1 rounded-lg bg-white p-4 text-slate-900 ring-1 ring-brand-100">
          <TripRules form={form} limits={limits} />
          <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-700">{DOCUMENTS}</p>
        </div>
      </details>
    </section>
  )
}
