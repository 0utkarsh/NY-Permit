import type { ReactNode } from 'react'

// Put the logo files in src/assets/logos, named as below, as SVG, PNG, WebP or JPG.
const FILES = import.meta.glob<string>('../assets/logos/*.{svg,png,webp,jpg,jpeg}', {
  eager: true,
  query: '?url',
  import: 'default',
})

const LOGOS = {
  'assam-government': 'Government of Assam',
  transport: 'Transport Department, Assam',
} as const

interface HeaderLogoProps {
  logo: keyof typeof LOGOS
  /** Shown while there is no file for this logo. */
  fallback?: ReactNode
}

export function HeaderLogo({ logo, fallback = null }: HeaderLogoProps) {
  const src = Object.entries(FILES).find(([path]) => path.includes(`/${logo}.`))?.[1]
  if (src !== undefined) {
    return <img src={src} alt={LOGOS[logo]} className="h-12 w-auto max-w-20 shrink-0 object-contain sm:h-18 sm:max-w-40" />
  }
  return fallback
}
