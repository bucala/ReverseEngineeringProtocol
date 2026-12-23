import type { ScanMeasurement, ScanReport } from '@/types'

export type MeasurementStatus = 'ok' | 'nok' | null

/** Hides floating point noise such as 10.1 - 10 = 0.0999999999999996. */
const round = (n: number) => Math.round(n * 1e6) / 1e6

export function evaluateMeasurement(m: ScanMeasurement): { deviation: number | null; status: MeasurementStatus } {
  if (m.nominal === null || m.measured === null) return { deviation: null, status: null }
  const deviation = round(m.measured - m.nominal)
  if (m.upper === null || m.lower === null) return { deviation, status: null }
  return { deviation, status: deviation <= m.upper && deviation >= m.lower ? 'ok' : 'nok' }
}

export function summarizeMeasurements(measurements: ScanMeasurement[]) {
  const all = measurements.map(evaluateMeasurement)
  const count = (s: MeasurementStatus) => all.filter((r) => r.status === s).length
  return { total: all.length, ok: count('ok'), nok: count('nok'), open: count(null) }
}

/** Translation keys of things that make the report incomplete or contradictory. */
export function scanReportIssues(r: ScanReport): string[] {
  const issues: string[] = []
  if (!r.scannedAt) issues.push('dateMissing')
  if (!r.operator.trim()) issues.push('operatorMissing')
  if (!r.scannerModel.trim()) issues.push('scannerMissing')
  if (!r.calibrationCertificate.trim() || !r.calibrationValidUntil) issues.push('calibrationMissing')
  else if (r.scannedAt && r.calibrationValidUntil < r.scannedAt) issues.push('calibrationExpired')

  const { nok, open } = summarizeMeasurements(r.measurements)
  if (open > 0) issues.push('measurementsOpen')
  const limits = r.measurements
    .filter((m) => m.unit === 'mm' && m.upper !== null && m.lower !== null)
    .map((m) => (m.upper! - m.lower!) / 2)
  if (r.accuracyMm !== null && limits.length > 0 && r.accuracyMm > Math.min(...limits)) issues.push('accuracyTooLow')

  if (r.conclusion === 'pending') issues.push('conclusionMissing')
  if (r.conclusion === 'accepted' && nok > 0) issues.push('acceptedWithNok')
  if (r.conclusion === 'accepted_with_reservations' && !r.reservations.trim()) issues.push('reservationsMissing')
  return issues
}

/**
 * Reads rows copied from a spreadsheet or a CSV file:
 * name, nominal, measured, upper and lower deviation. Rows without numbers (headers) are skipped.
 */
export function parseMeasurements(text: string): Omit<ScanMeasurement, 'id'>[] {
  const delimiter = text.includes('\t') ? '\t' : text.includes(';') ? ';' : ','
  const toNumber = (cell: string | undefined): number | null => {
    const clean = (cell ?? '').replace(/[\s+]/g, '').replace('−', '-')
    const value = delimiter === ',' ? clean : clean.replace(',', '.')
    return value !== '' && Number.isFinite(Number(value)) ? Number(value) : null
  }
  return text.split(/\r?\n/).flatMap((line) => {
    const cells = line.split(delimiter).map((c) => c.trim().replace(/^"(.*)"$/, '$1'))
    const [nominal, measured, upper, lower] = [1, 2, 3, 4].map((i) => toNumber(cells[i]))
    if (nominal === null && measured === null) return []
    return [{
      name: cells[0],
      unit: 'mm' as const,
      nominal,
      measured,
      upper,
      // A single tolerance column means a symmetric ± tolerance.
      lower: lower ?? (upper === null ? null : -Math.abs(upper)),
    }]
  })
}

/** Up to `max` decimals in the notation of the language; signed for deviations. */
export function formatNumber(n: number | null, language: string, { min = 0, max = 4, signed = false } = {}): string {
  if (n === null) return ''
  return new Intl.NumberFormat(language, {
    minimumFractionDigits: min, maximumFractionDigits: max, signDisplay: signed ? 'exceptZero' : 'auto',
  }).format(n)
}
