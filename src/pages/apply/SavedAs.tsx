import { fieldId } from '../../components/fieldId.ts'

export const savedAsId = (name: string) => `${fieldId(name)}-saved`

/** What will be saved for a number typed with spaces, dashes or small letters. */
export function SavedAs({ name, saved }: { name: string; saved: string | null }) {
  return (
    <div id={savedAsId(name)} aria-live="polite">
      {saved !== null && (
        <p className="hint mt-1.5">
          Saved as <strong className="font-semibold text-slate-900">{saved}</strong>
        </p>
      )}
    </div>
  )
}
