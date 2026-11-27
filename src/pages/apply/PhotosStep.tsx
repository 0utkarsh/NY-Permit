import { useCallback, useState } from 'react'
import type { Application, PermitDocumentType, RuleFailure } from '../../api/types.ts'
import { ActionBar } from '../../components/ActionBar.tsx'
import { ErrorSummary } from '../../components/ErrorSummary.tsx'
import { SavedProblems } from '../../components/SavedProblems.tsx'
import { validityProblem } from '../../domain/checks.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { documentOf, isMissingPhoto, type RuleStep } from '../../domain/serverRules.ts'
import { DocumentCard } from './DocumentCard.tsx'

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
      ? [{ field: `${type}.validUntil`, message: `${label}: upload a photo of one that is valid on the travel date.` }]
      : []
  })
  const uploadedCount = required.filter((type) => documentFor(type) !== undefined).length

  return (
    <>
      <SavedProblems
        title="The server found problems with your saved details"
        note="Fix these first: your application cannot be submitted while they remain."
        failures={elsewhere}
        onEdit={onEdit}
      />
      <div className="card">
        <p>
          Upload a clear photo of each document, as <strong>JPG or PNG</strong>. PDF files are not
          accepted yet. Large photos are made smaller on your device before upload.
        </p>
        <p className="mt-3 mb-1 font-semibold" aria-live="polite">
          {uploadedCount} of {required.length} photos uploaded
        </p>
        <progress className="meter" max={required.length} value={uploadedCount} aria-label="Photos uploaded" />
      </div>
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
          Back
        </button>
        <button
          type="button"
          className="btn btn-primary action-main"
          disabled={busy}
          onClick={() => {
            if (blocking.length > 0) setAttempt((count) => count + 1)
            else onContinue()
          }}
        >
          Continue to review
        </button>
      </ActionBar>
    </>
  )
}
