import {
  Browser,
  divIcon,
  map as createMap,
  marker as createMarker,
  tileLayer,
  type LatLng,
  type LeafletMouseEvent,
  type Map as LeafletMap,
  type Marker,
} from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useEffectEvent, useRef, useState } from 'react'
import type { PicnicPlace } from '../../api/types.ts'
import { MAP_START, roundPlace, samePlace } from '../../domain/places.ts'

const TILES = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
const NEW_TAB = 'target="_blank" rel="noopener noreferrer"'
const ATTRIBUTION = `&copy; <a href="https://www.openstreetmap.org/copyright" ${NEW_TAB}>OpenStreetMap contributors</a>`
const PIN_ZOOM = 15

const PIN = divIcon({
  className: 'map-pin',
  html: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="36" height="36" aria-hidden="true"><path d="M12 22s-7.5-6.6-7.5-12.25a7.5 7.5 0 0 1 15 0C19.5 15.4 12 22 12 22Z" fill="#184d89" stroke="#ffffff" stroke-width="1.5"/><circle cx="12" cy="9.75" r="2.75" fill="#ffffff"/></svg>',
  iconSize: [36, 36],
  iconAnchor: [18, 33],
})

const placeOf = (point: LatLng) => {
  const wrapped = point.wrap()
  return roundPlace({ lat: wrapped.lat, lon: wrapped.lng })
}

interface PlaceMapProps {
  pin: PicnicPlace | null
  label: string
  describedBy: string
  onPick: (place: PicnicPlace) => void
}

export default function PlaceMap({ pin, label, describedBy, onPick }: PlaceMapProps) {
  const container = useRef<HTMLDivElement>(null)
  const view = useRef<{ map: LeafletMap; marker: Marker } | null>(null)
  const pickedHere = useRef<PicnicPlace | null>(null)
  const [tilesFailed, setTilesFailed] = useState(false)

  const pick = useEffectEvent((place: PicnicPlace) => {
    pickedHere.current = place
    onPick(place)
  })

  useEffect(() => {
    const element = container.current
    if (element === null) return
    const map = createMap(element, {
      center: [MAP_START.centre.lat, MAP_START.centre.lon],
      zoom: MAP_START.zoom,
      scrollWheelZoom: false,
      dragging: !Browser.mobile,
    })
    map.attributionControl.setPrefix(`<a href="https://leafletjs.com" ${NEW_TAB}>Leaflet</a>`)
    tileLayer(TILES, { maxZoom: 19, attribution: ATTRIBUTION, referrerPolicy: 'strict-origin' })
      .on('tileerror', () => {
        setTilesFailed(true)
      })
      .on('load', () => {
        setTilesFailed(false)
      })
      .addTo(map)
    const marker = createMarker([MAP_START.centre.lat, MAP_START.centre.lon], {
      icon: PIN,
      draggable: true,
      keyboard: false,
    })
    marker.on('dragend', () => {
      pick(placeOf(marker.getLatLng()))
    })
    map.on('click', (event: LeafletMouseEvent) => {
      pick(placeOf(event.latlng))
    })
    const resized = new ResizeObserver(() => {
      map.invalidateSize()
    })
    resized.observe(element)
    view.current = { map, marker }
    return () => {
      resized.disconnect()
      map.remove()
      view.current = null
    }
  }, [])

  useEffect(() => {
    const current = view.current
    if (current === null) return
    const { map, marker } = current
    if (pin === null) {
      marker.remove()
      return
    }
    marker.setLatLng([pin.lat, pin.lon])
    if (!map.hasLayer(marker)) marker.addTo(map)
    if (!samePlace(pin, pickedHere.current)) map.setView([pin.lat, pin.lon], Math.max(map.getZoom(), PIN_ZOOM))
  }, [pin])

  return (
    <>
      <div
        ref={container}
        role="region"
        aria-label={label}
        aria-describedby={describedBy}
        className="place-map"
      />
      <div aria-live="polite">
        {tilesFailed && (
          <p className="hint mt-2">
            Some of the map did not load. You can still search for the place, or type its name.
          </p>
        )}
      </div>
    </>
  )
}
