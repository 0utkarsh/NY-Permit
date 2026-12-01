import { PageHeading } from './PageHeading.tsx'

interface PassConfirmationProps {
  referenceNo: string
  /** The trip the pass is for, such as its spot and day. */
  summary: string
}

/** The approved pass's page heading, in a confirmation panel. Not printed. */
export function PassConfirmation({ referenceNo, summary }: PassConfirmationProps) {
  return (
    <div className="mb-6 flex items-start gap-4 rounded-xl border border-green-200 bg-green-50 px-5 pt-5 sm:px-6 sm:pt-6 print:hidden">
      <span
        aria-hidden="true"
        className="mt-1 grid size-10 shrink-0 place-items-center rounded-full bg-green-700 text-white sm:size-12"
      >
        <svg viewBox="0 0 20 20" className="size-6 sm:size-7" fill="currentColor">
          <path
            fillRule="evenodd"
            d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 1 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
            clipRule="evenodd"
          />
        </svg>
      </span>
      <PageHeading
        title="Your permit is approved"
        description={
          <>
            Reference number <strong className="inline-block font-semibold text-slate-900">{referenceNo}</strong>
            <span className="mt-1 block text-base">{summary}</span>
          </>
        }
      />
    </div>
  )
}
