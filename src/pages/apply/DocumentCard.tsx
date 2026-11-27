import { useEffect, useRef, useState } from 'react'
import { messageOf } from '../../api/client.ts'
import type { DocumentInfo, PermitDocumentType, RuleFailure } from '../../api/types.ts'
import { useSession } from '../../auth/sessionContext.ts'
import { Alert } from '../../components/Alert.tsx'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { CheckboxField, TextField } from '../../components/fields.tsx'
import { validityProblem } from '../../domain/checks.ts'
import { allowsLifetime, takesValidity, validityFor } from '../../domain/documents.ts'
import { formatBytes, formatDay, formatInstant } from '../../domain/format.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { messageOnCard } from '../../domain/serverRules.ts'
import { PhotoError, preparePhoto, toBase64, type PreparedPhoto } from '../../photos/prepare.ts'

interface DocumentCardProps {
  applicationId: string
  documentType: PermitDocumentType
  travelDate: string
  uploaded: DocumentInfo | undefined
  /** What the server says is wrong with the uploaded photo. */
  failures: RuleFailure[]
  /** True when the uploaded photo has to be replaced before moving on. */
  needsAttention: boolean
  /** True while any card is uploading: the server takes one change at a time. */
  locked: boolean
  onBusyChange: (busy: boolean) => void
  /** Tells the step whether a chosen photo is still waiting to be uploaded. */
  onPendingChange: (documentType: PermitDocumentType, pending: boolean) => void
  onUploaded: () => Promise<void>
}

interface Chosen extends PreparedPhoto {
  previewUrl: string
}

interface Problem {
  field: string
  message: string
}

export function DocumentCard(props: DocumentCardProps) {
  const { applicationId, documentType, travelDate, uploaded, failures, needsAttention, locked } = props
  const { onBusyChange, onPendingChange, onUploaded } = props
  const { api } = useSession()
  const [chosen, setChosen] = useState<Chosen | null>(null)
  const [preparing, setPreparing] = useState(false)
  const [validUntil, setValidUntil] = useState(uploaded?.validUntil ?? '')
  const [lifetime, setLifetime] = useState(uploaded?.lifetime ?? false)
  const [problem, setProblem] = useState<Problem | null>(null)
  const [replacing, setReplacing] = useState(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const fileInput = useRef<HTMLInputElement>(null)
  const latestPick = useRef(0)

  const label = DOCUMENT_LABELS[documentType]
  const fileField = `${documentType}.photo`
  const dateField = `${documentType}.validUntil`
  const previewUrl = chosen?.previewUrl
  const showDate = takesValidity(documentType) && !lifetime
  const expiry = showDate ? validityProblem(validUntil, travelDate) : null
  // An uploaded photo that is in order stays folded away until it is to be replaced.
  const open = uploaded === undefined || replacing || needsAttention || chosen !== null

  useEffect(
    () => () => {
      if (previewUrl !== undefined) URL.revokeObjectURL(previewUrl)
    },
    [previewUrl],
  )

  /** Empties the file input, so the same file can be chosen again. */
  function clearFileInput() {
    if (fileInput.current !== null) fileInput.current.value = ''
  }

  async function pick(file: File | undefined) {
    const pickNumber = ++latestPick.current
    setProblem(null)
    setChosen(null)
    onPendingChange(documentType, false)
    if (file === undefined) return
    setPreparing(true)
    try {
      const photo = await preparePhoto(file)
      if (pickNumber !== latestPick.current) return
      setChosen({ ...photo, previewUrl: URL.createObjectURL(photo.blob) })
      onPendingChange(documentType, true)
    } catch (error) {
      if (pickNumber !== latestPick.current) return
      setProblem({
        field: fileField,
        message: error instanceof PhotoError ? error.message : 'This photo could not be prepared.',
      })
      clearFileInput()
    } finally {
      if (pickNumber === latestPick.current) setPreparing(false)
    }
  }

  async function upload() {
    setProblem(null)
    if (chosen === null) {
      setProblem({ field: fileField, message: 'Choose a photo first.' })
      focusField(fileField)
      return
    }
    const validity = validityFor(documentType, { validUntil, lifetime })
    if (validity === null) {
      setProblem({ field: dateField, message: 'Enter the date this document is valid until.' })
      focusField(dateField)
      return
    }
    if (validity.validUntil !== null && validityProblem(validity.validUntil, travelDate) !== null) {
      focusField(dateField)
      return
    }
    onBusyChange(true)
    try {
      await api.uploadDocument(applicationId, {
        documentType,
        imageBase64: await toBase64(chosen.blob),
        contentType: chosen.contentType,
        ...validity,
      })
      await onUploaded()
      setChosen(null)
      clearFileInput()
      onPendingChange(documentType, false)
      setReplacing(false)
      // The button that was used may be gone, so focus returns to this document.
      heading.current?.focus()
    } catch (error) {
      setProblem({
        field: 'upload',
        message: error instanceof PhotoError ? error.message : messageOf(error),
      })
    } finally {
      onBusyChange(false)
    }
  }

  function discard() {
    latestPick.current += 1
    setChosen(null)
    setProblem(null)
    clearFileInput()
    onPendingChange(documentType, false)
    focusField(fileField)
  }

  const details =
    uploaded === undefined
      ? null
      : [
          `Uploaded ${formatInstant(uploaded.uploadedAt)}`,
          uploaded.lifetime ? 'valid for the lifetime of the vehicle' : null,
          uploaded.validUntil === null || uploaded.validUntil === undefined
            ? null
            : `valid until ${formatDay(uploaded.validUntil)}`,
        ]
          .filter((part) => part !== null)
          .join(', ')
  const badge =
    uploaded === undefined
      ? { text: 'Still to upload', tone: 'badge-neutral' }
      : needsAttention
        ? { text: 'Needs a new photo or date', tone: 'badge-bad' }
        : { text: 'Uploaded', tone: 'badge-good' }
  const fileError = problem?.field === fileField ? problem.message : undefined
  const dateError = expiry ?? (problem?.field === dateField ? problem.message : undefined)

  return (
    <section className={`card ${needsAttention ? 'card-bad' : ''}`} aria-labelledby={`${documentType}-title`}>
      <h2 ref={heading} id={`${documentType}-title`} tabIndex={-1} className="card-title">
        {label}
      </h2>
      <span className={`badge mt-1 ${badge.tone}`}>{badge.text}</span>
      {details !== null && <p className="hint mt-1">{details}</p>}
      {failures.map((failure) => (
        <p key={failure.message} className="field-error">
          Server check: {messageOnCard(failure)}
        </p>
      ))}

      {!open && (
        <button
          type="button"
          className="link"
          disabled={locked}
          onClick={() => {
            setReplacing(true)
          }}
        >
          Replace photo<span className="sr-only"> for {label}</span>
        </button>
      )}

      {/* Kept in the page while folded, so nothing chosen or typed is lost. */}
      <div className="mt-3" hidden={!open}>
        <div className="field">
          <label className="label" htmlFor={fieldId(fileField)}>
            {uploaded === undefined ? 'Choose photo' : 'Choose a replacement photo'}
            <span className="sr-only"> for {label}</span>
          </label>
          <input
            ref={fileInput}
            id={fieldId(fileField)}
            type="file"
            accept="image/jpeg,image/png"
            className="file-input"
            disabled={locked}
            aria-invalid={fileError !== undefined}
            aria-describedby={fileError === undefined ? undefined : `${fieldId(fileField)}-error`}
            onChange={(event) => void pick(event.target.files?.[0])}
          />
          {fileError !== undefined && (
            <p id={`${fieldId(fileField)}-error`} className="field-error" role="alert">
              {fileError}
            </p>
          )}
        </div>

        {preparing && <p role="status">Preparing the photo...</p>}
        {chosen !== null && (
          <figure className="mb-3">
            <img src={chosen.previewUrl} alt={`Preview for ${label}`} className="max-h-72 max-w-full border border-slate-300" />
            <figcaption className="hint mt-1">
              {chosen.size.width} x {chosen.size.height} pixels, {formatBytes(chosen.blob.size)}.
              Check that it is the right way up and the text can be read. Not uploaded yet.
            </figcaption>
            <button type="button" className="link" disabled={locked} onClick={discard}>
              Discard this photo<span className="sr-only"> for {label}</span>
            </button>
          </figure>
        )}

        {showDate && (
          <TextField
            name={dateField}
            type="date"
            label={documentType === 'DRIVING_LICENCE' ? 'Licence valid until' : 'Document valid until'}
            hint={`It must still be valid on the travel date, ${formatDay(travelDate)}.`}
            value={validUntil}
            error={dateError}
            onChange={setValidUntil}
          />
        )}
        {allowsLifetime(documentType) && (
          <CheckboxField
            name={`${documentType}.lifetime`}
            label="Road tax is paid for the lifetime of the vehicle"
            checked={lifetime}
            onChange={setLifetime}
          />
        )}
        {uploaded !== undefined && takesValidity(documentType) && chosen === null && (
          <p className="hint mb-3">To change the validity, choose the photo again and upload it.</p>
        )}

        {problem?.field === 'upload' && <Alert tone="error">{problem.message}</Alert>}
        <button
          type="button"
          className={`btn w-full sm:w-auto ${chosen === null ? 'btn-secondary' : 'btn-primary'}`}
          disabled={locked || preparing}
          onClick={() => void upload()}
        >
          {uploaded === undefined ? 'Upload photo' : 'Upload replacement'}
          <span className="sr-only"> for {label}</span>
        </button>
      </div>
    </section>
  )
}
