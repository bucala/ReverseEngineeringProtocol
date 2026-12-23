import type { MeshAssessment, ObjectSpec, RECadPostprocessing } from '@/types'
import { PHASES, type PhaseHours } from './estimation'

export type AiErrorKind = 'auth' | 'rateLimit' | 'network' | 'unavailable' | 'badRequest' | 'badAnswer'

export class AiEstimateError extends Error {
  constructor(public kind: AiErrorKind, detail = '') {
    super(detail || kind)
    this.name = 'AiEstimateError'
  }
}

export interface AiEstimate {
  hours: PhaseHours
  reasoning: string
}

const MODEL = 'claude-haiku-5-5'
const MAX_HOURS = 2000
const LANGUAGES: Record<string, string> = { sk: 'Slovak', en: 'English', de: 'German' }

const SCHEMA = {
  type: 'object',
  properties: {
    ...Object.fromEntries(PHASES.map((p) => [p.key, { type: 'number' }])),
    reasoning: { type: 'string' },
  },
  required: [...PHASES.map((p) => p.key), 'reasoning'],
  additionalProperties: false,
}

/** Technical parameters only: no names, companies, notes, photos or prices leave the device. */
export function describeProject(mesh: MeshAssessment, recad: RECadPostprocessing, specs: ObjectSpec[]) {
  return {
    objects: specs.map((s) => ({ material: s.material, boundingBox: s.boundingBox })),
    scanning: {
      method: mesh.scanningMethod,
      precision: mesh.precisionLevel,
      toleranceMm: mesh.toleranceMm,
      difficulty: mesh.scanningDifficulty,
      surface: mesh.surfaceFinish,
      geometry: mesh.geometryComplexity,
      deepCavities: mesh.hasDeepCavities,
      internalFeatures: mesh.hasInternalFeatures,
      thinWalls: mesh.hasThinWalls,
      ctScan: mesh.requiresCtScan,
    },
    cad: { strategy: recad.strategy, surfacingMethod: recad.surfacingMethod },
  }
}

/** The answer comes from outside, so nothing is used before it is checked. */
export function parseEstimate(json: string): AiEstimate {
  let data: Record<string, unknown>
  try {
    data = JSON.parse(json)
  } catch {
    throw new AiEstimateError('badAnswer', 'invalid JSON')
  }
  const hours = {} as PhaseHours
  for (const { key } of PHASES) {
    const value = data?.[key]
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > MAX_HOURS) {
      throw new AiEstimateError('badAnswer', `${key}: ${String(value)}`)
    }
    hours[key] = Math.round(value * 2) / 2
  }
  return { hours, reasoning: typeof data.reasoning === 'string' ? data.reasoning.slice(0, 1000) : '' }
}

export async function fetchAiEstimate(
  apiKey: string,
  language: string,
  mesh: MeshAssessment,
  recad: RECadPostprocessing,
  specs: ObjectSpec[]
): Promise<AiEstimate> {
  const { default: Anthropic } = await import('@anthropic-ai/sdk')
  // The user's own key, typed on their own device; there is no server that could hold it.
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true, timeout: 60_000, maxRetries: 1 })
  try {
    const response = await client.messages.create({
      model: MODEL,
      max_tokens: 8000,
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      system:
        'You estimate working hours for 3D scanning and reverse engineering jobs. Give total hours for each phase. ' +
        'Use 0 for phases the data gives no reason for, such as travel. ' +
        `In "reasoning", explain the main cost drivers in at most three sentences in ${LANGUAGES[language] ?? 'English'}.`,
      messages: [{ role: 'user', content: JSON.stringify(describeProject(mesh, recad, specs)) }],
    })
    if (response.stop_reason !== 'end_turn') throw new AiEstimateError('badAnswer', String(response.stop_reason))
    const text = response.content.filter((b) => b.type === 'text').at(-1)?.text
    return parseEstimate(text ?? '')
  } catch (err) {
    if (err instanceof AiEstimateError) throw err
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) throw new AiEstimateError('auth', err.message)
    if (err instanceof Anthropic.RateLimitError) throw new AiEstimateError('rateLimit', err.message)
    if (err instanceof Anthropic.APIConnectionError) throw new AiEstimateError('network', err.message)
    if (err instanceof Anthropic.APIError && (err.status ?? 500) < 500) throw new AiEstimateError('badRequest', err.message)
    throw new AiEstimateError('unavailable', err instanceof Error ? err.message : '')
  }
}
