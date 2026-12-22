import { v4 as uuidv4 } from 'uuid'
import type { ObjectImage, ObjectSpec, Project, ProjectTemplate, ScanReport } from '@/types'
import {
  createDefaultProject,
  defaultDeliverables,
  defaultMeshAssessment,
  defaultNativeCadSpec,
  defaultObjectSpec,
  defaultRECad,
  defaultTimeEstimation,
} from './defaults'
import { defaultMeasurement, defaultScanFile, defaultScanReport } from './scanReport'

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v)
}

/** Fill in whatever is missing or has the wrong type; keep everything else. */
export function withDefaults<T>(defaults: T, value: unknown): T {
  if (Array.isArray(defaults)) return (Array.isArray(value) ? value : defaults) as T
  if (isPlainObject(defaults)) {
    if (!isPlainObject(value)) return defaults
    const out: Record<string, unknown> = { ...value }
    for (const [key, def] of Object.entries(defaults)) out[key] = withDefaults(def, value[key])
    return out as T
  }
  if (defaults === null) return (value ?? null) as T
  return (typeof value === typeof defaults ? value : defaults) as T
}

function normalizeImages(images: ObjectImage[]): ObjectImage[] {
  return images
    .filter((i) => typeof i?.dataBase64 === 'string' && i.dataBase64.startsWith('data:image/'))
    .map((i) => ({ ...i, id: i.id || uuidv4(), description: i.description ?? '', takenAt: i.takenAt ?? null }))
}

function normalizeScanReport(value: unknown): ScanReport | null {
  if (!isPlainObject(value)) return null
  const r = withDefaults(defaultScanReport(), value)
  return {
    ...r,
    images: normalizeImages(r.images),
    measurements: r.measurements.map((m) => withDefaults(defaultMeasurement(), m)),
    files: r.files.map((f) => withDefaults(defaultScanFile(), f)),
  }
}

function normalizeObjectSpec(spec: unknown): ObjectSpec {
  const s = withDefaults(defaultObjectSpec(), spec)
  return {
    ...s,
    images: normalizeImages(s.images),
    model3D: s.model3D?.dataBase64 ? s.model3D : null,
  }
}

/** Accepts any project ever produced by the app and returns a complete current one. */
export function normalizeProject(project: Project): Project {
  const now = new Date().toISOString()
  const { objectSpec, ...rest } = project
  const specs = Array.isArray(project.objectSpecs) && project.objectSpecs.length
    ? project.objectSpecs
    : objectSpec ? [objectSpec] : [defaultObjectSpec()]
  const createdAt = project.createdAt ?? now
  const version = project.version ?? 1
  const defaults: Project = {
    ...createDefaultProject(project.protocolNumber),
    createdAt,
    updatedAt: createdAt,
    auditLog: [{ id: uuidv4(), at: createdAt, action: 'imported', details: '' }],
    revisions: [{ version, savedAt: project.updatedAt ?? createdAt, summary: 'imported' }],
  }
  const result = { ...withDefaults(defaults, rest), objectSpecs: specs.map(normalizeObjectSpec), scanReport: normalizeScanReport(project.scanReport) }
  // Older versions stored one date for both signatures.
  if (result.realizatorSignature) result.realizatorSignedAt ??= result.signedAt
  if (result.ziadatelSignature) result.ziadatelSignedAt ??= result.signedAt
  return result
}

export function normalizeTemplate(t: ProjectTemplate): ProjectTemplate {
  return {
    ...t,
    meshAssessment: withDefaults(defaultMeshAssessment(), t.meshAssessment),
    reCadPostprocessing: withDefaults(defaultRECad(), t.reCadPostprocessing),
    timeEstimation: withDefaults(defaultTimeEstimation(), t.timeEstimation),
    deliverables: withDefaults(defaultDeliverables(), t.deliverables),
    nativeCadSpec: withDefaults(defaultNativeCadSpec(), t.nativeCadSpec),
  }
}
