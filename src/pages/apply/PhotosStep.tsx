import { useCallback, useState } from 'react'
import type { Application, PermitDocumentType } from '../../api/types.ts'
import { ErrorSummary } from '../../components/ErrorSummary.tsx'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { DocumentCard } from './DocumentCard.tsx'

interface PhotosStepProps {
  application: Application
  travelDate: string
  onUploaded: () => Promise<void>
  onBack: () => void
  onContinue: () => void
}

export function PhotosStep({ application, travelDate, onUploaded, onBack, onContinue }: PhotosStepProps) {
  const [busy, setBusy] = useState(false)
  const [pending, setPending] = useState<ReadonlySet<PermitDocumentType>>(new Set())
  const [showPending, setShowPending] = useState(false)

  const setCardPending = useCallback((documentType: PermitDocumentType, isPending: boolean) => {
    setPending((current) => {
      const next = new Set(current)
      if (isPending) next.add(documentType)
      else next.delete(documentType)
      return next
    })
  }, [])

  const required = application.requiredDocuments
  const waiting = showPending
    ? required
        .filter((type) => pending.has(type))
        .map((type) => ({
          field: `${type}.photo`,
          message: `${DOCUMENT_LABELS[type]}: a photo is chosen but not uploaded. Upload it or discard it.`,
        }))
    : []
  const uploadedCount = required.filter((type) =>
    application.documents.some((document) => document.documentType === type),
  ).length

  return (
    <>
      <p className="mb-2">
        Upload a clear photo of each document, as <strong>JPG or PNG</strong>. PDF files are not
        accepted yet. Large photos are made smaller on your device before upload.
      </p>
      <p className="mb-4 font-medium" aria-live="polite">
        {uploadedCount} of {required.length} photos uploaded
      </p>
      <div className="space-y-4">
        {required.map((documentType) => (
          <DocumentCard
            key={documentType}
            applicationId={application.applicationId}
            documentType={documentType}
            travelDate={travelDate}
            uploaded={application.documents.find((document) => document.documentType === documentType)}
            locked={busy}
            onBusyChange={setBusy}
            onPendingChange={setCardPending}
            onUploaded={onUploaded}
          />
        ))}
      </div>
      <ErrorSummary errors={waiting} />
      <div className="actions">
        <button
          type="button"
          className="btn btn-primary"
          disabled={busy}
          onClick={() => {
            if (required.some((type) => pending.has(type))) setShowPending(true)
            else onContinue()
          }}
        >
          Continue to review
        </button>
        <button type="button" className="btn btn-secondary" disabled={busy} onClick={onBack}>
          Back
        </button>
      </div>
    </>
  )
}
