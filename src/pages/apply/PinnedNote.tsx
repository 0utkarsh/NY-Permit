import type { PicnicPlace } from '../../api/types.ts'
import { osmLink } from '../../domain/places.ts'
import { Icon } from './Icon.tsx'

export function PinnedNote({ place, what, className = '' }: { place: PicnicPlace; what: string; className?: string }) {
  return (
    <span className={`flex items-start gap-1.5 text-sm font-normal text-slate-700 ${className}`}>
      <Icon name="pin" size="size-4" className="mt-0.5 text-brand-700" />
      <span>
        Pinned on map.{' '}
        <a href={osmLink(place)} target="_blank" rel="noopener noreferrer">
          See the {what} on OpenStreetMap (opens in new tab)
        </a>
      </span>
    </span>
  )
}
