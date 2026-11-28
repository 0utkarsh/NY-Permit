import { useCallback, useState } from 'react'
import type { Application, PermitDocumentType, RuleFailure } from '../../api/types.ts'
import { ActionBar } from '../../components/ActionBar.tsx'
import { ErrorSummary } from '../../components/ErrorSummary.tsx'
import { SavedProblems } from '../../components/SavedProblems.tsx'
import { replacementMessage, validityProblem } from '../../domain/checks.ts'
import { formatDay } from '../../domain/format.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { documentOf, isMissingPhoto, type RuleStep } from '../../domain/serverRules.ts'
import { DocumentCard } from './DocumentCard.tsx'
import { Icon } from './Icon.tsx'

interface PhotosStepProps {
  application: Application
  travelDate: string
  onUploaded: () => Promise<void>
  onEdit: (step: RuleStep) => void
  onBusyChange: (busy: boolean) => void
  busy: boolean
  onBack: () => void
  onContinue: () => void
}

export function PhotosStep(props: PhotosStepProps) {
  const { application, travelDate, onUploaded, onEdit, busy, onBusyChange, onBack, onContinue } = props
  const [pending, setPending] = useState<ReadonlySet<PermitDocumentType>>(new Set())
  const [attempt, setAttempt] = useState(0)

  const setCardPending = useCallback((documentType: PermitDocumentType, isPending: boolean) => {
    setPending((current) => {
      const next = new Set(current)
      if (isPending) next.add(documentType)
      else next.delete(documentType)
      return next
    })
  }, [])

  const required = application.requiredDocuments
  const documentFor = (type: PermitDocumentType) =>
    application.documents.find((document) => document.documentType === type)

  // A photo that is not there yet is shown on its own card, not as a problem.
  const failuresOn = (type: PermitDocumentType): RuleFailure[] =>
    application.ruleFailures.filter(
      (failure) => !isMissingPhoto(failure) && documentOf(failure) === type,
    )
  const needsAttention = (type: PermitDocumentType) => {
    const document = documentFor(type)
    if (document === undefined) return false
    const ranOut = !document.lifetime && validityProblem(document.validUntil ?? '', travelDate) !== null
    return ranOut || failuresOn(type).length > 0
  }
  const elsewhere = application.ruleFailures.filter(
    (failure) => !isMissingPhoto(failure) && documentOf(failure) === null,
  )

  const blocking = required.flatMap((type) => {
    const label = DOCUMENT_LABELS[type]
    if (pending.has(type)) {
      return [{ field: `${type}.photo`, message: `${label}: a photo is chosen but not uploaded. Upload it or discard it.` }]
    }
    return needsAttention(type)
      ? [{ field: `${type}.validUntil`, message: replacementMessage(label, documentFor(type)?.validUntil, travelDate) }]
      : []
  })
  const uploadedCount = required.filter((type) => documentFor(type) !== undefined).length
  const total = required.length
  const all = total > 0 && uploadedCount === total

  return (
    <>
      <SavedProblems
        title="We found problems with your saved details"
        note="Fix these first: your application cannot be submitted while they remain."
        failures={elsewhere}
        onEdit={onEdit}
      />
      <section className="card" aria-label="Photo upload progress">
        <div className="flex items-start gap-3">
          <span aria-hidden="true" className="icon-tile icon-tile-brand">
            <Icon name="camera" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-lg font-semibold text-slate-900" aria-live="polite">
              {all
                ? `All ${String(total)} photos uploaded`
                : `${String(uploadedCount)} of ${String(total)} photos uploaded`}
            </p>
            <progress className="meter mt-2" max={total} value={uploadedCount} aria-label="Photos uploaded" />
          </div>
        </div>
        <ul className="mt-4 list-disc space-y-1.5 pl-5 text-sm text-slate-700 marker:text-slate-400">
          <li>JPG or PNG. PDF files are not accepted yet.</li>
          <li>The whole document, flat and in good light, so all the text can be read.</li>
          <li>Each document must still be valid on {formatDay(travelDate)}.</li>
          <li>Large photos are made smaller on your device before upload.</li>
        </ul>
      </section>
      <div className="mt-4 space-y-4">
        {required.map((documentType) => (
          <DocumentCard
            key={documentType}
            applicationId={application.applicationId}
            documentType={documentType}
            travelDate={travelDate}
            uploaded={documentFor(documentType)}
            failures={failuresOn(documentType)}
            needsAttention={needsAttention(documentType)}
            locked={busy}
            onBusyChange={onBusyChange}
            onPendingChange={setCardPending}
            onUploaded={onUploaded}
          />
        ))}
      </div>
      <ErrorSummary errors={attempt > 0 ? blocking : []} attempt={attempt} />
      <ActionBar>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onBack}>
          <Icon name="chevronLeft" />
          Back
        </button>
        <button
          type="button"
          className={`btn action-main ${pending.size > 0 ? 'btn-primary-outline' : 'btn-primary'}`}
          disabled={busy}
          onClick={() => {
            if (blocking.length > 0) setAttempt((count) => count + 1)
            else onContinue()
          }}
        >
          Continue to review
          <Icon name="chevronRight" />
        </button>
      </ActionBar>
    </>
  )
}
