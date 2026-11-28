import { useEffect, useRef, useState } from 'react'
import { messageOf } from '../../api/client.ts'
import type { DocumentInfo, PermitDocumentType, RuleFailure } from '../../api/types.ts'
import { useSession } from '../../auth/sessionContext.ts'
import { Alert } from '../../components/Alert.tsx'
import { fieldId, focusField } from '../../components/fieldId.ts'
import { CheckboxField, TextField } from '../../components/fields.tsx'
import { validityProblem } from '../../domain/checks.ts'
import { AADHAAR_DOWNLOAD_URL, allowsLifetime, isMaskedAadhaar, takesValidity, validityFor } from '../../domain/documents.ts'
import { formatBytes, formatDay, formatInstant } from '../../domain/format.ts'
import { DOCUMENT_LABELS } from '../../domain/labels.ts'
import { messageOnCard } from '../../domain/serverRules.ts'
import { isCalendarDate } from '../../domain/validation.ts'
import { PhotoError, preparePhoto, toBase64, type PreparedPhoto } from '../../photos/prepare.ts'
import { Icon, type IconName } from './Icon.tsx'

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

interface CardState {
  tile: string
  icon: IconName
  text: string
  tone: string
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
  const [sending, setSending] = useState(false)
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
    setSending(true)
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
      setSending(false)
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
  const state: CardState = needsAttention
    ? { tile: 'bg-red-50 text-red-700 ring-red-200', icon: 'alert', text: 'Needs a new photo or date', tone: 'badge-bad' }
    : sending
      ? { tile: 'bg-brand-50 text-brand-700 ring-brand-200', icon: 'upload', text: 'Uploading...', tone: 'badge-info' }
      : chosen !== null
        ? {
            tile: 'bg-amber-50 text-amber-800 ring-amber-200',
            icon: 'clock',
            text: uploaded === undefined ? 'Not uploaded yet' : 'Replacement not uploaded yet',
            tone: 'badge-warn',
          }
        : uploaded !== undefined
          ? { tile: 'bg-green-50 text-green-700 ring-green-200', icon: 'check', text: 'Uploaded', tone: 'badge-good' }
          : { tile: 'bg-slate-100 text-slate-500 ring-slate-200', icon: 'document', text: 'Still to upload', tone: 'badge-neutral' }
  const fileError = problem?.field === fileField ? problem.message : undefined
  const dateError = expiry ?? (problem?.field === dateField ? problem.message : undefined)

  const fileHint = `${fieldId(fileField)}-hint`
  const aadhaarHint = isMaskedAadhaar(documentType) ? `${fieldId(fileField)}-aadhaar` : null

  return (
    <section className={`card ${needsAttention ? 'card-bad' : ''}`} aria-labelledby={`${documentType}-title`}>
      <div className="flex items-start gap-3 sm:gap-4">
        <span aria-hidden="true" className={`icon-tile ${state.tile}`}>
          <Icon name={state.icon} />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-col items-start gap-x-3 gap-y-1.5 sm:flex-row sm:justify-between">
            <h2
              ref={heading}
              id={`${documentType}-title`}
              tabIndex={-1}
              className="card-title"
              aria-describedby={`${documentType}-status`}
            >
              {label}
            </h2>
            <span id={`${documentType}-status`} className={`badge shrink-0 ${state.tone}`}>
              {state.text}
            </span>
          </div>
          {details !== null && <p className="hint mt-1">{details}</p>}
          {failures.map((failure) => (
            <p key={`${failure.code} ${messageOnCard(failure)}`} className="field-error">
              We found a problem: {messageOnCard(failure)}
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
        </div>
      </div>

      {/* Kept in the page while folded, so nothing chosen or typed is lost. */}
      <div className="mt-4 border-t border-slate-100 pt-4" hidden={!open}>
        <div className="field">
          {aadhaarHint !== null && (
            <p id={aadhaarHint} className="hint">
              Upload the masked Aadhaar, where only the last 4 digits show. Download it from{' '}
              <a href={AADHAAR_DOWNLOAD_URL} target="_blank" rel="noopener noreferrer">
                myaadhaar.uidai.gov.in (opens in new tab)
              </a>{' '}
              or DigiLocker.
            </p>
          )}
          <p id={fileHint} className="hint">
            Take a photo or pick one from your gallery.
          </p>
          <label
            htmlFor={fieldId(fileField)}
            className={`drop-zone ${chosen === null ? '' : 'min-h-14 flex-row py-3'} ${
              fileError === undefined ? '' : 'drop-zone-error'
            }`}
          >
            <Icon name="camera" size="size-7" className="text-brand-700" />
            <span className="font-semibold text-brand-800 underline underline-offset-4">
              {uploaded === undefined
                ? chosen === null
                  ? 'Choose a photo'
                  : 'Choose a different photo'
                : 'Choose a replacement photo'}
              <span className="sr-only"> for {label}</span>
            </span>
            <input
              ref={fileInput}
              id={fieldId(fileField)}
              type="file"
              accept="image/jpeg,image/png"
              className="sr-only"
              disabled={locked}
              aria-invalid={fileError !== undefined}
              aria-describedby={[aadhaarHint, fileHint, fileError === undefined ? null : `${fieldId(fileField)}-error`]
                .filter((id) => id !== null)
                .join(' ')}
              onChange={(event) => void pick(event.target.files?.[0])}
            />
          </label>
          {fileError !== undefined && (
            <p id={`${fieldId(fileField)}-error`} className="field-error" role="alert">
              {fileError}
            </p>
          )}
        </div>

        {preparing && (
          <p role="status" className="mb-3 flex items-center gap-2 text-sm text-slate-600">
            <span aria-hidden="true" className="spinner size-4" />
            Preparing the photo...
          </p>
        )}
        {chosen !== null && (
          <figure className="mb-4 overflow-hidden rounded-xl border border-slate-200">
            <div className="grid place-items-center bg-slate-100 p-2">
              <img src={chosen.previewUrl} alt={`Preview for ${label}`} className="max-h-72 w-auto max-w-full rounded" />
            </div>
            <figcaption className="flex flex-col gap-1 border-t border-slate-200 bg-white px-4 py-3 text-sm text-slate-600 sm:flex-row sm:items-start sm:justify-between sm:gap-4">
              <span>
                <span className="block font-semibold text-slate-900">Check the photo before you upload it</span>
                Right way up, and the text can be read. {chosen.size.width} x {chosen.size.height} pixels,{' '}
                {formatBytes(chosen.blob.size)}. Not uploaded yet.
              </span>
              <button type="button" className="link shrink-0" disabled={locked} onClick={discard}>
                Discard this photo<span className="sr-only"> for {label}</span>
              </button>
            </figcaption>
          </figure>
        )}

        {showDate && (
          <div className="sm:[&_.input]:max-w-xs">
            <TextField
              name={dateField}
              type="date"
              label={documentType === 'DRIVING_LICENCE' ? 'Licence valid until' : 'Document valid until'}
              hint={`It must still be valid on the travel date, ${formatDay(travelDate)}.`}
              value={validUntil}
              error={dateError}
              onChange={(value) => {
                setValidUntil(value)
                if (problem?.field === dateField && isCalendarDate(value)) setProblem(null)
              }}
            />
          </div>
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
          {sending ? (
            <span aria-hidden="true" className="spinner spinner-inverse size-4" />
          ) : (
            <Icon name="upload" />
          )}
          {sending ? 'Uploading...' : uploaded === undefined ? 'Upload photo' : 'Upload replacement'}
          <span className="sr-only"> for {label}</span>
        </button>
        <p role="status" className="sr-only">
          {sending ? `Uploading the photo for ${label}...` : ''}
        </p>
      </div>
    </section>
  )
}
