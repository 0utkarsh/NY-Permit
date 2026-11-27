import type { PermitStatus } from '../api/types.ts'
import { STATUS_LABELS } from '../domain/labels.ts'

const TONES: Record<PermitStatus, string> = {
  DRAFT: 'border-slate-400 bg-slate-100 text-slate-800',
  SUBMITTED: 'border-sky-700 bg-sky-50 text-sky-900',
  APPROVED: 'border-green-700 bg-green-50 text-green-900',
  REJECTED: 'border-red-700 bg-red-50 text-red-900',
  WITHDRAWN: 'border-amber-700 bg-amber-50 text-amber-900',
}

export function StatusBadge({ status }: { status: PermitStatus }) {
  return (
    <span className={`inline-block rounded-full border px-3 py-0.5 text-sm font-medium ${TONES[status]}`}>
      {STATUS_LABELS[status]}
    </span>
  )
}
