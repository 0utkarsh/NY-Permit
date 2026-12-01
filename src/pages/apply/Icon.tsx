const PATHS = {
  user: 'M15.75 7.5a3.75 3.75 0 1 1-7.5 0 3.75 3.75 0 0 1 7.5 0ZM4.5 20.1a7.5 7.5 0 0 1 15 0',
  users:
    'M9 7.5a3 3 0 1 1-6 0 3 3 0 0 1 6 0ZM1.5 19.5a4.5 4.5 0 0 1 9 0M18.75 8.25a2.6 2.6 0 1 1-5.25 0 2.6 2.6 0 0 1 5.25 0ZM13.5 16a4.5 4.5 0 0 1 9 3.5',
  calendar: 'M8 3v3M16 3v3M4 9h16M5 5h14a1 1 0 0 1 1 1v13a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1Z',
  clock: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5V12l3 2',
  pin: 'M12 21s-6.75-6.1-6.75-11.25a6.75 6.75 0 0 1 13.5 0C18.75 14.9 12 21 12 21ZM12 12.25a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  bus: 'M4 16V7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v9M3 16h18v2a1 1 0 0 1-1 1h-1M3 16v2a1 1 0 0 0 1 1h1M4 11h16M9 5v6M15 5v6M9 19a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0ZM18 19a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0Z',
  idCard:
    'M3.75 5.25h16.5a1.5 1.5 0 0 1 1.5 1.5v10.5a1.5 1.5 0 0 1-1.5 1.5H3.75a1.5 1.5 0 0 1-1.5-1.5V6.75a1.5 1.5 0 0 1 1.5-1.5ZM8.25 12a2 2 0 1 0 0-4 2 2 0 0 0 0 4ZM5 16.5a3.5 3.5 0 0 1 6.5 0M14.25 9.75h4.5M14.25 13.5h3',
  shield: 'M12 3 4.5 6v5.25c0 4.6 3.2 8.4 7.5 9.75 4.3-1.35 7.5-5.15 7.5-9.75V6L12 3ZM9 12l2 2 4-4',
  receipt: 'M6 3h12v18l-3-2-3 2-3-2-3 2V3ZM9 8h6M9 12h6M9 16h3',
  wheel:
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 14.25a2.25 2.25 0 1 0 0-4.5 2.25 2.25 0 0 0 0 4.5ZM3.2 10.5h6.6M14.2 10.5h6.6M12 14.25V21',
  clipboard:
    'M9 4.5h6M9 4.5a1.5 1.5 0 0 0-1.5 1.5H6a1.5 1.5 0 0 0-1.5 1.5v12A1.5 1.5 0 0 0 6 21h12a1.5 1.5 0 0 0 1.5-1.5v-12A1.5 1.5 0 0 0 18 6h-1.5A1.5 1.5 0 0 0 15 4.5M8.5 13.5l2.25 2.25L15.5 11',
  camera:
    'M3.75 8.25a1.5 1.5 0 0 1 1.5-1.5h2.1l1.4-2.1h6.5l1.4 2.1h2.1a1.5 1.5 0 0 1 1.5 1.5v9.75a1.5 1.5 0 0 1-1.5 1.5H5.25a1.5 1.5 0 0 1-1.5-1.5V8.25ZM12 16.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z',
  document: 'M7 3h7l5 5v12a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1ZM14 3v5h5M9 13h6M9 17h4',
  phone: 'M9 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM11 18h2',
  printer:
    'M7 9V4h10v5M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2M7 14h10v6H7Z',
  upload: 'M12 15.75V4.5M7.5 9 12 4.5 16.5 9M4.5 15.75v2.25a1.5 1.5 0 0 0 1.5 1.5h12a1.5 1.5 0 0 0 1.5-1.5v-2.25',
  check: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM8.25 12.25l2.5 2.5 5-5.25',
  alert: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 7.5v5M12 16.25v.01',
  cross: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM9.5 9.5l5 5M14.5 9.5l-5 5',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 11v5.25M12 7.75v.01',
  chevronLeft: 'M15 18l-6-6 6-6',
  chevronRight: 'M9 6l6 6-6 6',
  chevronDown: 'M6 9l6 6 6-6',
  plus: 'M12 5v14M5 12h14',
  trash: 'M4.5 6.75h15M9.75 6.75V4.5h4.5v2.25M6.75 6.75l.75 12.75h9l.75-12.75M10.5 10.5v6M13.5 10.5v6',
} as const

export type IconName = keyof typeof PATHS

type IconSize = 'size-4' | 'size-5' | 'size-7'

interface IconProps {
  name: IconName
  /** Kept apart from the other classes, so that an icon always has a size. */
  size?: IconSize
  className?: string
}

/** An outline icon in the same style as the service mark. It is always decorative. */
export function Icon({ name, size = 'size-5', className = '' }: IconProps) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={`shrink-0 ${size} ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={PATHS[name]} />
    </svg>
  )
}
