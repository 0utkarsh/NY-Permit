import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  describePlace,
  placeAt,
  placesFromPhoton,
  PlaceSearchError,
  reverseUrl,
  searchFailure,
  searchPlaces,
  searchUrl,
} from '../src/api/photon.ts'
import { nextPlaceText, osmLink, roundPlace, samePlace, validPlace } from '../src/domain/places.ts'

function feature(properties: object, coordinates: unknown = [91.7863, 26.1495]) {
  return { type: 'Feature', geometry: { type: 'Point', coordinates }, properties }
}

const ANSWER = {
  type: 'FeatureCollection',
  features: [
    feature({ name: 'Ganeshguri', city: 'Guwahati', county: 'Kamrup Metropolitan', state: 'Assam' }),
    feature({ name: 'Chandubi Lake', county: 'Kamrup', state: 'Assam' }, [91.4247123, 25.8833456]),
    feature({ name: 'Chandubi Lake', county: 'Kamrup', state: 'Assam' }, [91.43, 25.88]),
    feature({ street: 'GS Road', district: 'Christian Basti', city: 'Guwahati', state: 'Assam' }),
    feature({ country: '' }),
    feature({ name: 'Nowhere' }, ['a', 'b']),
    feature({ name: 'Too far' }, [200, 26]),
    'not a feature',
  ],
}

function fakeFetch(respond: (url: string, init: RequestInit) => Promise<Response>) {
  const calls: { url: string; init: RequestInit }[] = []
  const fetchImpl = ((input: string | URL | Request, init: RequestInit = {}) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
    calls.push({ url, init })
    return respond(url, init)
  }) as typeof fetch
  return { fetchImpl, calls }
}

const answer = (body: unknown, status = 200) =>
  Promise.resolve(new Response(typeof body === 'string' ? body : JSON.stringify(body), { status }))

test('a search asks Photon for five places in Assam, near Kamrup Metropolitan', () => {
  const url = new URL(searchUrl('  Chandubi lake '))
  assert.equal(url.origin, 'https://photon.komoot.io')
  assert.equal(url.pathname, '/api/')
  assert.equal(url.searchParams.get('q'), 'Chandubi lake')
  assert.equal(url.searchParams.get('limit'), '5')
  assert.equal(url.searchParams.get('lat'), '26.14')
  assert.equal(url.searchParams.get('lon'), '91.74')
  assert.equal(url.searchParams.get('bbox'), '89.6,24.1,96.1,28.0')
})

test('a reverse lookup asks for the one place at a point', () => {
  const url = new URL(reverseUrl({ lat: 26.1495, lon: 91.7863 }))
  assert.equal(url.pathname, '/reverse')
  assert.equal(url.searchParams.get('lat'), '26.1495')
  assert.equal(url.searchParams.get('lon'), '91.7863')
  assert.equal(url.searchParams.get('limit'), '1')
})

test('Photon places become short names with their wider area, without repeats or unusable entries', () => {
  const places = placesFromPhoton(ANSWER)
  assert.deepEqual(
    places.map(({ name, detail, place }) => ({ name, detail, place })),
    [
      { name: 'Ganeshguri, Guwahati', detail: 'Kamrup Metropolitan, Assam', place: { lat: 26.1495, lon: 91.7863 } },
      { name: 'Chandubi Lake, Kamrup', detail: 'Assam', place: { lat: 25.88335, lon: 91.42471 } },
      { name: 'GS Road, Guwahati', detail: 'Christian Basti, Assam', place: { lat: 26.1495, lon: 91.7863 } },
    ],
  )
  assert.equal(new Set(places.map((place) => place.id)).size, places.length)
})

test('a place named like its own area is not named twice', () => {
  assert.deepEqual(describePlace({ name: 'Guwahati', city: 'guwahati', county: 'Kamrup Metropolitan', state: 'Assam' }), {
    name: 'Guwahati, Kamrup Metropolitan',
    detail: 'Assam',
  })
  assert.deepEqual(describePlace({ name: ' Assam ', state: 'Assam' }), { name: 'Assam', detail: '' })
  assert.equal(describePlace({ name: '  ', housenumber: '12' }), null)
  assert.equal(describePlace(null), null)
})

test('a very long name is cut to what the field holds', () => {
  const described = describePlace({ name: 'x'.repeat(300), city: 'Guwahati' })
  assert.equal(described?.name.length, 200)
})

test('an answer that is not a list of places gives no places', () => {
  assert.deepEqual(placesFromPhoton(null), [])
  assert.deepEqual(placesFromPhoton({ features: 'none' }), [])
  assert.deepEqual(placesFromPhoton('oops'), [])
})

test('a search sends no cookies or referrer, and cancelling the caller cancels the request', async () => {
  const { fetchImpl, calls } = fakeFetch(() => answer(ANSWER))
  const controller = new AbortController()
  const places = await searchPlaces('Ganeshguri', controller.signal, fetchImpl)
  assert.equal(places.length, 3)
  const [call] = calls
  assert.ok(call)
  assert.equal(new URL(call.url).searchParams.get('q'), 'Ganeshguri')
  assert.equal(call.init.signal?.aborted, false)
  controller.abort()
  assert.equal(call.init.signal.aborted, true)
  assert.equal(call.init.credentials, 'omit')
  assert.equal(call.init.referrerPolicy, 'no-referrer')
})

test('Photon failures become plain messages', async () => {
  const signal = new AbortController().signal
  const cases: [() => Promise<Response>, RegExp][] = [
    [() => answer({}, 429), /busy/],
    [() => answer({}, 500), /not working/],
    [() => answer('<html>', 200), /not working/],
    [() => Promise.reject(new TypeError('Failed to fetch')), /could not be reached/],
  ]
  for (const [respond, message] of cases) {
    const { fetchImpl } = fakeFetch(respond)
    await assert.rejects(searchPlaces('Ganeshguri', signal, fetchImpl), (error: unknown) => {
      assert.ok(error instanceof PlaceSearchError)
      assert.match(error.message, message)
      assert.match(error.message, /type the place name/)
      return true
    })
  }
  assert.match(searchFailure(new Error('other')), /not working/)
})

test('a cancelled search is passed on as it is, not shown as a failure', async () => {
  const controller = new AbortController()
  const { fetchImpl } = fakeFetch(() => {
    controller.abort()
    return Promise.reject(new DOMException('Aborted', 'AbortError'))
  })
  await assert.rejects(searchPlaces('Ganeshguri', controller.signal, fetchImpl), (error: unknown) => {
    assert.ok(!(error instanceof PlaceSearchError))
    return true
  })
})

test('a reverse lookup gives the first place, or nothing', async () => {
  const signal = new AbortController().signal
  const point = { lat: 26.1495, lon: 91.7863 }
  const named = await placeAt(point, signal, fakeFetch(() => answer(ANSWER)).fetchImpl)
  assert.equal(named?.name, 'Ganeshguri, Guwahati')
  const empty = await placeAt(point, signal, fakeFetch(() => answer({ features: [] })).fetchImpl)
  assert.equal(empty, null)
})

test('a chosen place fills the field only when it is empty or still holds our last name', () => {
  assert.equal(nextPlaceText('', null, 'Chandubi Lake, Kamrup'), 'Chandubi Lake, Kamrup')
  assert.equal(nextPlaceText('   ', null, 'Chandubi Lake, Kamrup'), 'Chandubi Lake, Kamrup')
  assert.equal(nextPlaceText('Ganeshguri, Guwahati', 'Ganeshguri, Guwahati', 'GS Road, Guwahati'), 'GS Road, Guwahati')
  assert.equal(nextPlaceText('Our school gate', 'Ganeshguri, Guwahati', 'GS Road, Guwahati'), 'Our school gate')
  assert.equal(nextPlaceText('Our school gate', null, 'GS Road, Guwahati'), 'Our school gate')
})

test('points are kept to about a metre, checked, compared and linked', () => {
  assert.deepEqual(roundPlace({ lat: 26.123456789, lon: 91.987654321 }), { lat: 26.12346, lon: 91.98765 })
  assert.deepEqual(validPlace({ lat: 26.1, lon: 91.7 }), { lat: 26.1, lon: 91.7 })
  assert.equal(validPlace({ lat: Number.NaN, lon: 91.7 }), null)
  assert.equal(validPlace({ lat: 95, lon: 91.7 }), null)
  assert.equal(validPlace({ lat: '26.1', lon: 91.7 }), null)
  assert.equal(validPlace(undefined), null)
  assert.ok(samePlace({ lat: 1, lon: 2 }, { lat: 1, lon: 2 }))
  assert.ok(!samePlace({ lat: 1, lon: 2 }, null))
  assert.ok(samePlace(null, null))
  assert.equal(
    osmLink({ lat: 26.1495, lon: 91.7863 }),
    'https://www.openstreetmap.org/?mlat=26.1495&mlon=91.7863#map=17/26.1495/91.7863',
  )
})
