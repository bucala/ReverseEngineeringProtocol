import { v4 as uuidv4 } from 'uuid'
import type { Project, ScanContext, ScanFile, ScanMeasurement, ScanReport } from '@/types'
import { NO_PARTY_SIGNATURES } from './signatures'

export const defaultMeasurement = (tolerance: number | null = null): ScanMeasurement => ({
  id: uuidv4(),
  name: '',
  unit: 'mm',
  nominal: null,
  measured: null,
  upper: tolerance,
  lower: tolerance === null ? null : -tolerance,
})

export const defaultScanFile = (): ScanFile => ({ id: uuidv4(), name: '', description: '', size: null, sha256: '' })

export const defaultScanReport = (): ScanReport => ({
  ...NO_PARTY_SIGNATURES,
  createdAt: new Date().toISOString(),
  scannedAt: null,
  place: '',
  operator: '',
  scanningMethod: 'structured_light',
  scannerModel: '',
  scannerSerial: '',
  software: '',
  accuracyMm: null,
  standard: 'none',
  standardOther: '',
  calibrationCertificate: '',
  calibrationValidUntil: null,
  temperatureC: null,
  humidityPct: null,
  surfacePrep: '',
  scanCount: null,
  resolutionMm: null,
  alignmentMethod: 'targets',
  alignmentErrorMm: null,
  coveragePct: null,
  triangleCount: null,
  processNotes: '',
  measurements: [],
  images: [],
  conclusion: 'pending',
  reservations: '',
  files: [],
  signedContext: null,
})

/** Equipment rarely changes, so the next report starts with the last one used. */
const EQUIPMENT_FIELDS = [
  'operator', 'place', 'scanningMethod', 'scannerModel', 'scannerSerial', 'software',
  'accuracyMm', 'standard', 'standardOther', 'calibrationCertificate', 'calibrationValidUntil',
] as const satisfies readonly (keyof ScanReport)[]

function localToday(): string {
  const d = new Date()
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10)
}

export function createScanReport(project: Project, projects: Project[]): ScanReport {
  const mesh = project.meshAssessment
  const last = projects
    .map((p) => p.scanReport)
    .filter((r): r is ScanReport => !!r)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0]
  return {
    ...defaultScanReport(),
    scanningMethod: mesh.scanningMethod,
    ...(last && Object.fromEntries(EQUIPMENT_FIELDS.map((f) => [f, last[f]]))),
    scannedAt: localToday(),
    alignmentMethod: mesh.referenceTargets === 'none' ? 'geometry' : 'targets',
    surfacePrep: mesh.surfacePrepRequired ? mesh.surfacePrepMethod : '',
  }
}

export function scanContext(p: Project): ScanContext {
  return {
    protocolNumber: p.protocolNumber,
    title: p.title,
    realizator: p.realizator,
    ziadatel: p.ziadatel,
    objects: p.objectSpecs.map(({ name, partNumber, serialNumber, material }) => ({ name, partNumber, serialNumber, material })),
  }
}

export function scanReportNumber(protocolNumber: string): string {
  return `${protocolNumber}-SCAN`
}
