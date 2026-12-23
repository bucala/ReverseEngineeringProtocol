import { beforeEach, describe, expect, it } from 'vitest'
import { normalizeProject } from '@/store/normalize'
import { useProjectStore } from '@/store/projectStore'
import { defaultMeasurement, defaultScanReport } from '@/store/scanReport'
import { evaluateMeasurement, parseMeasurements, scanReportIssues } from '@/utils/measurements'

const store = () => useProjectStore.getState()
const get = (id: string) => store().getProjectById(id)!
const A = { image: 'data:image/png;base64,A', name: 'Anna' }
const m = (nominal: number | null, measured: number | null, upper: number | null = 0.1, lower: number | null = -0.1) =>
  ({ ...defaultMeasurement(), nominal, measured, upper, lower })

describe('measurements', () => {
  it('a value exactly on the limit passes despite floating point error', () => {
    expect(evaluateMeasurement(m(10, 10.1))).toEqual({ deviation: 0.1, status: 'ok' })
    expect(evaluateMeasurement(m(10, 9.899)).status).toBe('nok')
  })

  it('one-sided tolerance, zero and missing values', () => {
    expect(evaluateMeasurement(m(20, 19.99, 0.05, 0)).status).toBe('nok')
    expect(evaluateMeasurement(m(0, 0)).status).toBe('ok')
    expect(evaluateMeasurement(m(10, null))).toEqual({ deviation: null, status: null })
    expect(evaluateMeasurement(m(10, 11, null)).status).toBeNull()
  })

  it('reads rows from Excel and CSV', () => {
    const excel = 'Názov\tMenovitý\tNameraný\tHorná\tDolná\nØ A\t20\t20,03\t+0,05\t−0,02\n\nDĺžka\t1 200,5\t1200,4\t0,2'
    expect(parseMeasurements(excel)).toEqual([
      { name: 'Ø A', unit: 'mm', nominal: 20, measured: 20.03, upper: 0.05, lower: -0.02 },
      { name: 'Dĺžka', unit: 'mm', nominal: 1200.5, measured: 1200.4, upper: 0.2, lower: -0.2 },
    ])
    expect(parseMeasurements('"Hole",5,5.01,0.1,-0.1')[0]).toMatchObject({ name: 'Hole', measured: 5.01 })
    expect(parseMeasurements('Hrúbka;5;5,2')[0]).toMatchObject({ measured: 5.2, upper: null, lower: null })
  })
})

describe('report check', () => {
  const complete = {
    ...defaultScanReport(), scannedAt: '2026-05-10', operator: 'Eva', scannerModel: 'X', calibrationCertificate: 'K1',
    calibrationValidUntil: '2026-05-10', conclusion: 'accepted' as const, measurements: [m(10, 10)],
  }

  it('finds contradictions', () => {
    expect(scanReportIssues(complete)).toEqual([])
    expect(scanReportIssues({ ...complete, calibrationValidUntil: '2026-05-09' })).toEqual(['calibrationExpired'])
    expect(scanReportIssues({ ...complete, measurements: [m(10, 12)] })).toEqual(['acceptedWithNok'])
    expect(scanReportIssues({ ...complete, accuracyMm: 0.2 })).toEqual(['accuracyTooLow'])
  })
})

describe('scan report document', () => {
  let id = ''
  beforeEach(() => {
    useProjectStore.setState({ projects: [] })
    id = store().createProject().id
    store().updateProject(id, { title: 'Pôvodný' })
    store().startScanReport(id)
    store().updateScanReport(id, { scannerModel: 'ATOS', operator: 'Eva', temperatureC: 20 })
  })

  it('can be filled in after the scope of work is signed and locked, without touching its signatures', () => {
    store().signProject(id, { realizator: A, ziadatel: null })
    store().updateScanReport(id, { operator: 'Ján' })
    expect(get(id)).toMatchObject({ realizatorSignature: A.image, modifiedAfterSigning: false, scanReport: { operator: 'Ján' } })
  })

  it('is locked by its own signature and keeps the job data it was signed with', () => {
    store().signScanReport(id, { realizator: A, ziadatel: null })
    store().updateScanReport(id, { operator: 'Iný' })
    store().updateProject(id, { title: 'Nový' })
    expect(get(id)).toMatchObject({ title: 'Nový', realizatorSignature: null })
    expect(get(id).scanReport).toMatchObject({ operator: 'Eva', realizatorSignature: A.image, signedContext: { title: 'Pôvodný' } })
    store().clearScanSignatures(id)
    store().updateScanReport(id, { operator: 'Iný' })
    expect(get(id).scanReport).toMatchObject({ operator: 'Iný', realizatorSignature: null, signedContext: null })
  })

  it('restoring an earlier scope keeps the report; a deleted report comes back', () => {
    store().saveRevision(id, 'manual')
    const { version } = get(id)
    store().updateScanReport(id, { operator: 'Novšia' })
    store().restoreRevision(id, version)
    expect(get(id).scanReport?.operator).toBe('Novšia')
    store().deleteScanReport(id)
    expect(get(id).scanReport).toBeNull()
    store().restoreRevision(id, Math.max(...get(id).revisions.map((r) => r.version)))
    expect(get(id).scanReport?.operator).toBe('Novšia')
  })

  it('the next project takes over the equipment only; a duplicate has no report', () => {
    const next = store().createProject().id
    store().startScanReport(next)
    expect(get(next).scanReport).toMatchObject({ scannerModel: 'ATOS', operator: 'Eva', temperatureC: null })
    expect(store().duplicateProject(id)!.scanReport).toBeNull()
  })

  it('an imported copy keeps the report without signatures; older projects have none', () => {
    store().signScanReport(id, { realizator: A, ziadatel: null })
    expect(store().importProject(get(id), { asCopy: true }).scanReport).toMatchObject({ scannerModel: 'ATOS', realizatorSignature: null })
    const { scanReport: _, ...old } = get(id)
    expect(normalizeProject(old as never).scanReport).toBeNull()
  })
})
