import assert from 'node:assert/strict'
import { test } from 'node:test'
import { ApiError, buildRequest, errorFromResponse, send, type ApiRequest } from '../src/api/client.ts'
import { createPermitApi } from '../src/api/permit.ts'
import { isMaskedAadhaar, takesValidity, validityFor } from '../src/domain/documents.ts'

function recorder(response: unknown = {}) {
  const requests: ApiRequest[] = []
  const api = createPermitApi((request) => {
    requests.push(request)
    return Promise.resolve(response)
  })
  return { api, requests }
}

function sentBody(init: RequestInit): unknown {
  assert.ok(typeof init.body === 'string')
  return JSON.parse(init.body)
}

test('the permit type goes in the URL as JSON, quotes included', async () => {
  const { api, requests } = recorder({ applications: [] })
  await api.listApplications()
  const [request] = requests
  assert.ok(request)
  assert.equal(buildRequest(request).url, '/ui/permit/application/list?permitType=%22PICNIC%22')
})

test('limits are asked for with the quoted permit type and a plain date', async () => {
  const { api, requests } = recorder({ picnic: { maxDriveMinutes: 90 } })
  await api.getLimits(null)
  await api.getLimits('2027-01-10')
  assert.deepEqual(requests.map((request) => buildRequest(request).url), [
    '/ui/permit/limits?permitType=%22PICNIC%22',
    '/ui/permit/limits?permitType=%22PICNIC%22&travelDate=2027-01-10',
  ])
})

test('an answer without picnic limits is an error, not an empty set of limits', async () => {
  const { api } = recorder({})
  await assert.rejects(api.getLimits(null), ApiError)
})

test('inside a JSON body the permit type is a plain string', async () => {
  const { api, requests } = recorder()
  await api.uploadDocument('abc', {
    documentType: 'RC',
    imageBase64: 'iVBORw0KGgo=',
    contentType: 'image/png',
    validUntil: '2027-01-31',
    lifetime: false,
  })
  await api.requestSignInOtp({ merchantShortId: 'M', city: 'C', mobileNumber: 'n' })
  const [upload, signIn] = requests.map(buildRequest)
  assert.ok(upload && signIn)
  assert.equal(upload.url, '/ui/permit/application/abc/document')
  assert.equal(upload.init.method, 'POST')
  assert.deepEqual(sentBody(upload.init), {
    documentType: 'RC',
    imageBase64: 'iVBORw0KGgo=',
    contentType: 'image/png',
    validUntil: '2027-01-31',
    lifetime: false,
  })
  assert.deepEqual(sentBody(signIn.init), {
    merchantShortId: 'M',
    city: 'C',
    mobileNumber: 'n',
    mobileCountryCode: '+91',
  })
})

test('the token travels in x-permit-token, and bodiless calls send no content type', () => {
  const { url, init } = buildRequest({ method: 'POST', path: '/application/a/withdraw', token: 't0k' })
  assert.equal(url, '/ui/permit/application/a/withdraw')
  assert.deepEqual(init.headers, { 'x-permit-token': 't0k' })
  assert.equal(init.body, undefined)
  assert.equal(init.cache, 'no-store')
})

test('an application id cannot change the path it is placed in', async () => {
  const { api, requests } = recorder()
  await api.getPass('../list?x=1')
  assert.equal(requests[0]?.path, '/application/..%2Flist%3Fx%3D1/pass')
})

test("the server's own message is kept for rule and validation errors", () => {
  const error = errorFromResponse(
    400,
    JSON.stringify({ errorCode: 'INVALID_REQUEST', errorMessage: 'Incorrect OTP.', errorPayload: null }),
  )
  assert.equal(error.message, 'Incorrect OTP.')
  assert.equal(error.code, 'INVALID_REQUEST')
})

test('errors without a readable message get one a person can act on', () => {
  assert.match(errorFromResponse(401, '{"errorCode":"INVALID_TOKEN","errorMessage":"expired"}').message, /Sign in again/)
  assert.match(errorFromResponse(502, '<html>bad gateway</html>').message, /not available/)
  assert.match(errorFromResponse(400, 'Error in $: parse failed').message, /HTTP 400/)
})

test('a network failure and a non-JSON success are both reported as errors', async () => {
  const offline: typeof fetch = () => Promise.reject(new TypeError('fetch failed'))
  await assert.rejects(send({ method: 'GET', path: '/x' }, offline), (error: unknown) => {
    return error instanceof ApiError && error.status === 0
  })
  const htmlPage: typeof fetch = () => Promise.resolve(new Response('<!doctype html>', { status: 200 }))
  await assert.rejects(send({ method: 'GET', path: '/x' }, htmlPage), ApiError)
})

test('validity sent with a photo follows the document type', () => {
  const empty = { validUntil: '', lifetime: false }
  assert.equal(validityFor('RC', empty), null)
  assert.deepEqual(validityFor('CHALLAN_STATUS', { validUntil: '2027-01-01', lifetime: true }), {
    validUntil: null,
    lifetime: false,
  })
  assert.deepEqual(validityFor('ROAD_TAX', { validUntil: '2027-01-01', lifetime: true }), {
    validUntil: null,
    lifetime: true,
  })
  assert.equal(validityFor('INSURANCE', { validUntil: '', lifetime: true }), null)
  assert.deepEqual(validityFor('INSURANCE', { validUntil: '2027-01-01', lifetime: true }), {
    validUntil: '2027-01-01',
    lifetime: false,
  })
})

test('the masked Aadhaar photos, like the challan status, have no valid-until date', () => {
  for (const documentType of ['APPLICANT_AADHAAR', 'DRIVER_AADHAAR'] as const) {
    assert.equal(takesValidity(documentType), false)
    assert.equal(isMaskedAadhaar(documentType), true)
    assert.deepEqual(validityFor(documentType, { validUntil: '', lifetime: false }), { validUntil: null, lifetime: false })
  }
  assert.equal(takesValidity('CHALLAN_STATUS'), false)
  assert.equal(isMaskedAadhaar('CHALLAN_STATUS'), false)
  assert.equal(takesValidity('DRIVING_LICENCE'), true)
})
