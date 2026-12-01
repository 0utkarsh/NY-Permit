import { Component, lazy, Suspense, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NAME_LIMIT, placeAt, searchFailure, searchPlaces, type PlaceResult } from '../../api/photon.ts'
import type { PicnicPlace } from '../../api/types.ts'
import { fieldId } from '../../components/fieldId.ts'
import { TextField } from '../../components/fields.tsx'
import { nextPlaceText, samePlace } from '../../domain/places.ts'
import { Icon } from './Icon.tsx'
import { PinnedNote } from './PinnedNote.tsx'

const PlaceMap = lazy(() => import('./PlaceMap.tsx'))

const MIN_QUERY = 3

class MapBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  override state = { failed: false }

  static getDerivedStateFromError() {
    return { failed: true }
  }

  override render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}

type Status = { about: 'search' | 'pin'; tone: 'info' | 'error'; text: string } | null

interface PanelProps {
  id: string
  name: string
  what: string
  pin: PicnicPlace | null
  onChoose: (pin: PicnicPlace, suggestion: string | null) => void
  onNamed: (pin: PicnicPlace, suggestion: string) => void
}

function found(count: number): string {
  if (count === 0) return 'No places found in Assam. Check the spelling, try a nearby town, or click the map.'
  return count === 1
    ? '1 place found. Choose it to put the pin there.'
    : `${String(count)} places found. Choose one to put the pin there.`
}

function PlacePanel({ id, name, what, pin, onChoose, onNamed }: PanelProps) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<PlaceResult[]>([])
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<Status>(null)
  const requests = useRef<{ search: AbortController | null; lookup: AbortController | null }>({
    search: null,
    lookup: null,
  })
  const searchId = `${fieldId(name)}-search`
  const mapHintId = `${fieldId(name)}-map-hint`
  const shown = status !== null && (status.about === 'search' || pin !== null) ? status : null

  useEffect(() => {
    const pending = requests.current
    return () => {
      pending.search?.abort()
      pending.lookup?.abort()
    }
  }, [])

  async function search() {
    const text = query.trim()
    requests.current.search?.abort()
    requests.current.search = null
    setBusy(false)
    if (text.length < MIN_QUERY) {
      setStatus({
        about: 'search',
        tone: 'error',
        text: `Type at least ${String(MIN_QUERY)} letters of the place name.`,
      })
      return
    }
    const controller = new AbortController()
    requests.current.search = controller
    setBusy(true)
    setStatus({ about: 'search', tone: 'info', text: 'Searching...' })
    try {
      const places = await searchPlaces(text, controller.signal)
      if (controller.signal.aborted) return
      setResults(places)
      setStatus({ about: 'search', tone: 'info', text: found(places.length) })
    } catch (error) {
      if (controller.signal.aborted) return
      setResults([])
      setStatus({ about: 'search', tone: 'error', text: searchFailure(error) })
    } finally {
      if (requests.current.search === controller) {
        requests.current.search = null
        setBusy(false)
      }
    }
  }

  function choose(result: PlaceResult) {
    requests.current.lookup?.abort()
    onChoose(result.place, result.name)
    setStatus({ about: 'pin', tone: 'info', text: `Pin placed at ${result.name}.` })
  }

  async function dropPin(place: PicnicPlace) {
    requests.current.lookup?.abort()
    const controller = new AbortController()
    requests.current.lookup = controller
    onChoose(place, null)
    setStatus({ about: 'pin', tone: 'info', text: 'Pin placed. Looking up the name of the place...' })
    try {
      const named = await placeAt(place, controller.signal)
      if (named === null) {
        setStatus({
          about: 'pin',
          tone: 'info',
          text: 'Pin placed. We could not find a name for this point, so type it in the box.',
        })
        return
      }
      onNamed(place, named.name)
      setStatus({ about: 'pin', tone: 'info', text: `Pin placed near ${named.name}.` })
    } catch {
      if (controller.signal.aborted) return
      setStatus({
        about: 'pin',
        tone: 'info',
        text: 'Pin placed, but we could not look up its name. Type the place name in the box.',
      })
    }
  }

  return (
    <fieldset id={id} className="mt-3 min-w-0 rounded-lg border border-slate-300 bg-slate-50 p-3 sm:p-4">
      <legend className="sr-only">{`Find the ${what} on a map`}</legend>
      <label className="label" htmlFor={searchId}>
        Search for a place
        <span className="sr-only">{` for the ${what}`}</span>
      </label>
      <p id={`${searchId}-hint`} className="hint">
        A village, town or picnic spot in Assam.
      </p>
      <div className="flex gap-2">
        <input
          id={searchId}
          type="search"
          className="input"
          autoComplete="off"
          enterKeyHint="search"
          maxLength={NAME_LIMIT}
          value={query}
          aria-describedby={`${searchId}-hint`}
          onChange={(event) => {
            setQuery(event.target.value)
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            void search()
          }}
        />
        <button
          type="button"
          className="btn btn-secondary shrink-0"
          onClick={() => {
            void search()
          }}
        >
          {busy && <span aria-hidden="true" className="spinner size-4" />}
          Search
          <span className="sr-only">{` for the ${what}`}</span>
        </button>
      </div>
      <div aria-live="polite" className="mt-2">
        {shown !== null && (
          <p className={shown.tone === 'error' ? 'field-error' : 'text-sm text-slate-700'}>{shown.text}</p>
        )}
      </div>
      {results.length > 0 && (
        <ul className="mt-2 grid gap-2" aria-label={`Places found for the ${what}`}>
          {results.map((result) => {
            const chosen = samePlace(pin, result.place)
            return (
              <li key={result.id}>
                <button
                  type="button"
                  className="place-result"
                  aria-current={chosen ? 'true' : undefined}
                  onClick={() => {
                    choose(result)
                  }}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-slate-900">{result.name}</span>
                    {result.detail !== '' && <span className="block text-sm text-slate-600">{result.detail}</span>}
                  </span>
                  {chosen && (
                    <span className="flex shrink-0 items-center gap-1 text-sm font-semibold text-green-800">
                      <Icon name="check" size="size-4" />
                      Pinned
                    </span>
                  )}
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <p className="mt-2 text-xs text-slate-500">Search by Photon, using OpenStreetMap data.</p>
      <p id={mapHintId} className="hint mt-4 mb-2">
        Or tap or click the map to put the pin there. You can drag the pin to move it.
      </p>
      <MapBoundary
        fallback={
          <p className="callout callout-warn mb-0">
            The map could not be loaded. You can still search, or type the place name.
          </p>
        }
      >
        <Suspense
          fallback={
            <div className="place-map grid place-items-center text-sm text-slate-600">
              <span className="flex items-center gap-2">
                <span aria-hidden="true" className="spinner size-4" />
                Loading the map...
              </span>
            </div>
          }
        >
          <PlaceMap
            pin={pin}
            label={`Map for the ${what}`}
            describedBy={mapHintId}
            onPick={(place) => {
              void dropPin(place)
            }}
          />
        </Suspense>
      </MapBoundary>
    </fieldset>
  )
}

interface PlaceFieldProps {
  name: string
  label: string
  hint?: string
  maxLength: number
  value: string
  error?: string | undefined
  pin: PicnicPlace | null
  onText: (text: string) => void
  onPin: (pin: PicnicPlace | null, text: string) => void
}

/** A typed place, which is the answer, and an optional pin on a map. */
export function PlaceField({ name, label, hint, maxLength, value, error, pin, onText, onPin }: PlaceFieldProps) {
  const [open, setOpen] = useState(false)
  const [pinnedText, setPinnedText] = useState(() => (pin === null ? null : value))
  const latest = useRef({ value, pin })
  const autoFilled = useRef<string | null>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    latest.current = { value, pin }
  })

  const id = fieldId(name)
  const panelId = `${id}-map`
  const noteId = `${id}-pin`
  const what = label.toLowerCase()
  const edited = pin !== null && pinnedText !== null && pinnedText.trim() !== '' && value.trim() !== pinnedText.trim()

  function choose(next: PicnicPlace, suggestion: string | null) {
    const current = latest.current.value
    const text =
      suggestion === null ? current : nextPlaceText(current, autoFilled.current, suggestion.slice(0, maxLength))
    if (text !== current) autoFilled.current = text
    setPinnedText(text)
    onPin(next, text)
  }

  function named(next: PicnicPlace, suggestion: string) {
    if (samePlace(latest.current.pin, next)) choose(next, suggestion)
  }

  function remove() {
    setPinnedText(null)
    onPin(null, latest.current.value)
    toggle.current?.focus()
  }

  return (
    <TextField
      name={name}
      label={label}
      hint={hint}
      error={error}
      value={value}
      maxLength={maxLength}
      onChange={onText}
      describedById={pin === null ? undefined : noteId}
    >
      <div id={noteId} aria-live="polite">
        {pin !== null && (
          <div className="mt-2 space-y-1">
            <PinnedNote place={pin} what={what} />
            {edited && (
              <p className="text-sm text-amber-900">
                You changed the name after pinning. Check that the pin is still the right place, or remove it.
              </p>
            )}
          </div>
        )}
      </div>
      <div className="mt-3 flex flex-wrap gap-3">
        <button
          ref={toggle}
          type="button"
          className="btn btn-secondary"
          aria-expanded={open}
          aria-controls={open ? panelId : undefined}
          onClick={() => {
            setOpen((shown) => !shown)
          }}
        >
          <Icon name="pin" />
          {open ? 'Close the map' : pin === null ? 'Pick on map' : 'Change pin'}
          <span className="sr-only">{` for the ${what}`}</span>
        </button>
        {pin !== null && (
          <button type="button" className="btn btn-secondary" onClick={remove}>
            Remove pin
            <span className="sr-only">{` for the ${what}`}</span>
          </button>
        )}
      </div>
      {open && <PlacePanel id={panelId} name={name} what={what} pin={pin} onChoose={choose} onNamed={named} />}
    </TextField>
  )
}
