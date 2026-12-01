import type { PermitStatus } from '../api/types.ts'
import { STATUS_LABELS } from '../domain/labels.ts'

const TONES: Record<PermitStatus, string> = {
  DRAFT: 'badge-neutral',
  SUBMITTED: 'badge-info',
  APPROVED: 'badge-good',
  REJECTED: 'badge-bad',
  WITHDRAWN: 'badge-warn',
}

const ICONS: Record<PermitStatus, string> = {
  DRAFT: 'M4 13.5V16h2.5l7.4-7.4-2.5-2.5L4 13.5Zm11.7-6.8a.7.7 0 0 0 0-1l-1.4-1.4a.7.7 0 0 0-1 0l-1.1 1.1 2.5 2.5 1-1.2Z',
  SUBMITTED:
    'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm.75 4a.75.75 0 0 0-1.5 0v4c0 .2.08.39.22.53l2.5 2.5a.75.75 0 1 0 1.06-1.06l-2.28-2.28V6Z',
  APPROVED:
    'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16Zm3.36 6.2a.75.75 0 0 0-1.22-.88l-3.03 4.2-1.6-1.6a.75.75 0 1 0-1.06 1.06l2.22 2.22a.75.75 0 0 0 1.14-.09l3.55-4.91Z',
  REJECTED:
    'M10 2a8 8 0 1 0 0 16 8 8 0 0 0 0-16ZM8.03 6.97a.75.75 0 0 0-1.06 1.06L8.94 10l-1.97 1.97a.75.75 0 1 0 1.06 1.06L10 11.06l1.97 1.97a.75.75 0 0 0 1.06-1.06L11.06 10l1.97-1.97a.75.75 0 0 0-1.06-1.06L10 8.94 8.03 6.97Z',
  WITHDRAWN:
    'M7.79 5.22a.75.75 0 0 1 0 1.06L6.31 7.75h5.94a4.25 4.25 0 0 1 0 8.5H10a.75.75 0 0 1 0-1.5h2.25a2.75 2.75 0 0 0 0-5.5H6.31l1.48 1.47a.75.75 0 1 1-1.06 1.06L3.97 9.03a.75.75 0 0 1 0-1.06l2.76-2.75a.75.75 0 0 1 1.06 0Z',
}

export function StatusBadge({ status }: { status: PermitStatus }) {
  return (
    <span className={`badge ${TONES[status]}`}>
      <svg aria-hidden="true" viewBox="0 0 20 20" className="size-4" fill="currentColor">
        <path fillRule="evenodd" clipRule="evenodd" d={ICONS[status]} />
      </svg>
      {STATUS_LABELS[status]}
    </span>
  )
}
