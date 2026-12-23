import type { BoundingBox, MeshAssessment, ObjectSpec, Project, RECadPostprocessing, TimeEntry, TimeEstimation } from '@/types'

/**
 * The only place where hours, prices and dates are calculated.
 * The editor, the Gantt chart and the printed protocol all read from here.
 */

export const PHASES = [
  { key: 'preparation', entry: 'preparationEntry', color: '#9e9e9e' },
  { key: 'scanning', entry: 'scanningEntry', color: '#1976d2' },
  { key: 'meshProcessing', entry: 'meshProcessingEntry', color: '#ed6c02' },
  { key: 'cad', entry: 'cadEntry', color: '#2e7d32' },
  { key: 'inspection', entry: 'inspectionEntry', color: '#7b1fa2' },
  { key: 'reporting', entry: 'reportingEntry', color: '#00838f' },
  { key: 'management', entry: 'managementEntry', color: '#c62828' },
  { key: 'travel', entry: 'travelEntry', color: '#78909c' },
] as const

export type PhaseKey = (typeof PHASES)[number]['key']
export type PhaseHours = Record<PhaseKey, number>

export const HOURS_PER_DAY = 8

const round1 = (n: number) => Math.round(n * 10) / 10

// ─── Hours ────────────────────────────────────────────────────────────────────

const AUTO_COMPLEXITY = { simple: 0.8, moderate: 1.0, complex: 1.3, freeform: 1.6 } as const

/** Hours derived from the scanning and CAD hours entered in steps 3 and 4. */
export function computeAutoHours(mesh: MeshAssessment, recad: RECadPostprocessing): PhaseHours {
  const scan = mesh.estimatedScanningHours ?? 0
  const cadEntered = recad.estimatedCadHours
  const mult = AUTO_COMPLEXITY[mesh.geometryComplexity] ?? 1
  const base = scan + (cadEntered ?? 0)
  return {
    preparation: round1(scan * 0.2),
    scanning: scan,
    meshProcessing: round1(scan * 0.6 * mult),
    // An explicit 0 means "no CAD work"; only an empty field is estimated.
    cad: cadEntered ?? round1(scan * 1.2 * mult),
    inspection: recad.drawingRequired ? 4 : 0,
    reporting: base > 0 ? round1(Math.max(2, base * 0.1)) : 0,
    management: round1(base * 0.1),
    travel: 0,
  }
}

export function getPhaseHours(project: Pick<Project, 'timeEstimation' | 'meshAssessment' | 'reCadPostprocessing'>): PhaseHours {
  const te = project.timeEstimation
  if (te.mode === 'auto') return computeAutoHours(project.meshAssessment, project.reCadPostprocessing)
  return Object.fromEntries(PHASES.map((p) => [p.key, (te[p.entry] as TimeEntry).hours])) as PhaseHours
}

export function sumHours(hours: PhaseHours): number {
  return round1(PHASES.reduce((sum, p) => sum + hours[p.key], 0))
}

// ─── Costs ────────────────────────────────────────────────────────────────────

export interface Costs {
  subtotal: number
  overhead: number
  discount: number
  /** Total without VAT */
  net: number
  vat: number
  total: number
}

export function computeCosts(te: TimeEstimation, hours: PhaseHours): Costs {
  const cents = (n: number) => Math.round(n * 100) / 100
  const subtotal = cents(PHASES.reduce((sum, p) => sum + hours[p.key] * (te[p.entry] as TimeEntry).rate, 0))
  const overhead = cents(subtotal * (te.overhead / 100))
  const discount = cents((subtotal + overhead) * (te.discount / 100))
  const net = cents(subtotal + overhead - discount)
  const vat = cents(net * (te.vatRate / 100))
  return { subtotal, overhead, discount, net, vat, total: cents(net + vat) }
}

export function formatMoney(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language, { style: 'currency', currency }).format(amount)
}

// ─── Schedule ─────────────────────────────────────────────────────────────────

export interface ScheduledPhase {
  key: PhaseKey
  color: string
  hours: number
  /** Position on the working-time axis, in working days */
  startDay: number
  days: number
  /** ISO dates (YYYY-MM-DD), null without a start date */
  start: string | null
  end: string | null
}

export interface Schedule {
  phases: ScheduledPhase[]
  totalHours: number
  totalDays: number
  end: string | null
}

const DAY_MS = 86_400_000

/** Calendar date of the n-th working day (0-based) counted from `start`. */
function makeWorkdayLookup(start: string, daysOff: string[]): (n: number) => string {
  const off = new Set(daysOff)
  const days: string[] = []
  let cursor = Date.parse(`${start}T00:00:00Z`)
  return (n) => {
    while (days.length <= n) {
      const iso = new Date(cursor).toISOString().slice(0, 10)
      const weekday = new Date(cursor).getUTCDay()
      if (weekday !== 0 && weekday !== 6 && !off.has(iso)) days.push(iso)
      cursor += DAY_MS
    }
    return days[n]
  }
}

/** Phases follow each other, 8 working hours a day, weekends and days off skipped. */
export function buildSchedule(hours: PhaseHours, startDate: string | null, daysOff: string[] = []): Schedule {
  const valid = startDate && !Number.isNaN(Date.parse(`${startDate}T00:00:00Z`))
  const dateOf = valid ? makeWorkdayLookup(startDate, daysOff) : null
  let elapsed = 0
  const phases = PHASES.filter((p) => hours[p.key] > 0).map((p): ScheduledPhase => {
    const from = elapsed
    elapsed = round1(elapsed + hours[p.key])
    const first = Math.floor(from / HOURS_PER_DAY)
    const last = Math.max(first, Math.ceil(elapsed / HOURS_PER_DAY) - 1)
    return {
      key: p.key,
      color: p.color,
      hours: hours[p.key],
      startDay: from / HOURS_PER_DAY,
      days: hours[p.key] / HOURS_PER_DAY,
      start: dateOf?.(first) ?? null,
      end: dateOf?.(last) ?? null,
    }
  })
  return {
    phases,
    totalHours: elapsed,
    totalDays: Math.ceil(elapsed / HOURS_PER_DAY),
    end: phases[phases.length - 1]?.end ?? null,
  }
}

/** True when the plan ends after the agreed delivery date. */
export function isPastDeadline(schedule: Schedule, deadline: string | null): boolean {
  return !!schedule.end && !!deadline && schedule.end > deadline.slice(0, 10)
}

export function formatIsoDate(iso: string | null | undefined, language: string): string {
  if (!iso) return ''
  const time = Date.parse(iso.length === 10 ? `${iso}T00:00:00Z` : iso)
  if (Number.isNaN(time)) return iso
  return new Date(time).toLocaleDateString(language, {
    day: '2-digit', month: '2-digit', year: 'numeric', timeZone: iso.length === 10 ? 'UTC' : undefined,
  })
}

// ─── Rule-based estimate ──────────────────────────────────────────────────────

const UNIT_TO_MM: Record<BoundingBox['unit'], number> = { mm: 1, cm: 10, m: 1000, inch: 25.4 }

/** Volume in mm³; missing dimensions count as 100 mm. */
export function volumeMm3({ x, y, z, unit }: BoundingBox): number {
  const mm = (v: number | null) => (v ? v * UNIT_TO_MM[unit] : 100)
  return mm(x) * mm(y) * mm(z)
}

export function computeSmartEstimate(mesh: MeshAssessment, recad: RECadPostprocessing, objectSpecs: ObjectSpec[]): PhaseHours {
  const methodHours = { structured_light: 4, laser_line: 3, ct_scan: 8, photogrammetry: 6, cmm: 5, handheld: 2 }
  const complexity = { simple: 0.7, moderate: 1.0, complex: 1.5, freeform: 2.0 }
  const precision = { standard: 1.0, high_precision: 1.4, metrology: 2.0 }

  const volume = objectSpecs.reduce((sum, s) => sum + volumeMm3(s.boundingBox), 0)
  let scan = methodHours[mesh.scanningMethod] ?? 4
  if (volume > 0) scan *= Math.max(0.5, Math.min(3, volume / 1_000_000))
  scan *= (complexity[mesh.geometryComplexity] ?? 1) * (precision[mesh.precisionLevel] ?? 1)
  if (mesh.surfacePrepRequired) scan += 1
  if (mesh.requiresCtScan) scan += 3
  if (mesh.hasUndercutFeatures) scan += 1
  if (mesh.hasInternalFeatures) scan += 1.5
  if (mesh.hasDeepCavities) scan += 1

  let cad = scan * 1.2
  if (recad.strategy === 'design_intent') cad *= 1.4
  if (recad.featureBasedModeling) cad *= 1.2
  if (recad.drawingRequired) cad += 6

  return {
    preparation: round1(scan * 0.25),
    scanning: round1(scan),
    meshProcessing: round1(scan * 0.5),
    cad: round1(cad),
    inspection: recad.drawingRequired ? 4 : 0,
    reporting: round1(Math.max(2, (scan + cad) * 0.1)),
    management: round1((scan + cad) * 0.1),
    travel: 0,
  }
}
