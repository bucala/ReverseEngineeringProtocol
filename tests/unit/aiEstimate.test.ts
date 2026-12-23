import { afterEach, describe, expect, it, vi } from 'vitest'
import { createDefaultProject } from '@/store/defaults'
import { fetchAiEstimate, parseEstimate } from '@/utils/aiEstimate'

const hours = { preparation: 1, scanning: 4.3, meshProcessing: 2, cad: 10, inspection: 0, reporting: 1, management: 1, travel: 0 }

function stubApi(status: number, body: unknown) {
  const spy = vi.fn(async (_url: unknown, _init?: RequestInit) =>
    new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'x-should-retry': 'false' } }))
  vi.stubGlobal('fetch', spy)
  return spy
}
const answer = (patch: object) => ({
  id: 'msg', type: 'message', role: 'assistant', model: 'm', stop_reason: 'end_turn', usage: {},
  content: [{ type: 'thinking', thinking: '', signature: '' }, { type: 'text', text: JSON.stringify({ ...hours, reasoning: 'Dôvod' }) }],
  ...patch,
})
function ask() {
  const p = createDefaultProject()
  p.objectSpecs[0].name = 'Tajný dielec'
  return fetchAiEstimate('key', 'sk', p.meshAssessment, p.reCadPostprocessing, p.objectSpecs)
}
afterEach(() => vi.unstubAllGlobals())

describe('parseEstimate', () => {
  it('rounds to half hours', () => expect(parseEstimate(JSON.stringify(hours)).hours.scanning).toBe(4.5))
  it.each([['{"scanning": 4'], [JSON.stringify({ ...hours, cad: -5 })], [JSON.stringify({ ...hours, cad: '10' })], [JSON.stringify({ scanning: 1 })], ['null']])(
    'rejects %s', (json) => expect(() => parseEstimate(json)).toThrow(expect.objectContaining({ kind: 'badAnswer' })))
})

describe('fetchAiEstimate', () => {
  it('sends the browser header and no names', async () => {
    const spy = stubApi(200, answer({}))
    await expect(ask()).resolves.toMatchObject({ hours: { cad: 10 }, reasoning: 'Dôvod' })
    const init = spy.mock.calls[0][1]!
    expect(new Headers(init.headers).get('anthropic-dangerous-direct-browser-access')).toBe('true')
    expect(String(init.body)).not.toContain('Tajný')
  })
  it.each([[401, 'auth'], [403, 'auth'], [429, 'rateLimit'], [400, 'badRequest'], [529, 'unavailable']])('HTTP %i → %s', async (status, kind) => {
    stubApi(status, { type: 'error', error: { type: 'x', message: 'm' } })
    await expect(ask()).rejects.toMatchObject({ kind })
  })
  it('a refusal is not used as an estimate', async () => {
    stubApi(200, answer({ stop_reason: 'refusal' }))
    await expect(ask()).rejects.toMatchObject({ kind: 'badAnswer' })
  })
})
