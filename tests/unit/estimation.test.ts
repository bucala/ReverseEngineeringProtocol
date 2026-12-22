import { describe, expect, it } from 'vitest'
import { createDefaultProject, defaultMeshAssessment, defaultRECad, defaultTimeEstimation } from '@/store/defaults'
import { buildSchedule, computeAutoHours, computeCosts, computeSmartEstimate, getPhaseHours, isPastDeadline, sumHours, volumeMm3, type PhaseHours } from '@/utils/estimation'

const none: PhaseHours = { preparation: 0, scanning: 0, meshProcessing: 0, cad: 0, inspection: 0, reporting: 0, management: 0, travel: 0 }

describe('hours', () => {
  it('estimates CAD only when it is not filled in; an explicit 0 stays 0', () => {
    const mesh = { ...defaultMeshAssessment(), estimatedScanningHours: 10 }
    expect(computeAutoHours(mesh, defaultRECad()).cad).toBe(12)
    expect(computeAutoHours(mesh, { ...defaultRECad(), estimatedCadHours: 0 }).cad).toBe(0)
  })

  it('an empty project costs nothing', () => {
    expect(sumHours(getPhaseHours(createDefaultProject()))).toBe(0)
  })

  it('manual mode uses the entered hours', () => {
    const p = createDefaultProject()
    p.timeEstimation = { ...p.timeEstimation, mode: 'manual', cadEntry: { label: '', hours: 40, rate: 60 } }
    expect(getPhaseHours(p)).toEqual({ ...none, cad: 40 })
  })

  it('the estimate respects the unit of the bounding box', () => {
    expect(volumeMm3({ x: 1, y: 1, z: 1, unit: 'inch' })).toBeCloseTo(16387.064)
    expect(volumeMm3({ x: 1, y: null, z: 1, unit: 'm' })).toBe(1e8)
    const spec = createDefaultProject().objectSpecs[0]
    const at = (unit: 'mm' | 'm') =>
      computeSmartEstimate(defaultMeshAssessment(), defaultRECad(), [{ ...spec, boundingBox: { x: 2, y: 2, z: 2, unit } }]).scanning
    expect(at('m')).toBeGreaterThan(at('mm'))
  })
})

describe('costs', () => {
  it('applies overhead, discount and VAT in this order', () => {
    const te = { ...defaultTimeEstimation(), overhead: 10, discount: 5, vatRate: 23 }
    expect(computeCosts(te, { ...none, scanning: 20, cad: 40 })).toEqual({
      subtotal: 3700, overhead: 370, discount: 203.5, net: 3866.5, vat: 889.3, total: 4755.8,
    })
  })
})

describe('schedule', () => {
  it('skips weekends and days off', () => {
    // Thu 24 Dec 2026; 25 Dec is a day off, 26–27 a weekend
    const s = buildSchedule({ ...none, scanning: 8, cad: 16 }, '2026-12-24', ['2026-12-25'])
    expect(s.phases.map((p) => [p.start, p.end])).toEqual([['2026-12-24', '2026-12-24'], ['2026-12-28', '2026-12-29']])
    expect(s.totalDays).toBe(3)
    expect(isPastDeadline(s, '2026-12-28')).toBe(true)
    expect(isPastDeadline(s, '2026-12-29')).toBe(false)
  })

  it('short phases share a day, so days add up to the total', () => {
    const s = buildSchedule({ ...none, preparation: 2, scanning: 4, meshProcessing: 2 }, '2026-12-21')
    expect(s.totalDays).toBe(1)
    expect(s.end).toBe('2026-12-21')
  })

  it('works across a daylight-saving change and without a start date', () => {
    expect(buildSchedule({ ...none, cad: 16 }, '2026-03-27').end).toBe('2026-03-30')
    expect(buildSchedule({ ...none, cad: 16 }, null).end).toBeNull()
  })
})
