import type { BackupPayload, ReprojFilePayload, CompanyExportPayload, Project, CompanyProfile } from '@/types'
import { encrypt, decrypt, FileFormatError } from './crypto'

const REPROJ_VERSION = '1.0'
const COMPANY_EXPORT_VERSION = '1.0'
const MAX_IMPORT_SIZE = 300 * 1024 * 1024

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isString(value: unknown): value is string {
  return typeof value === 'string'
}

function validateCompanyProfile(value: unknown): CompanyProfile {
  if (!isRecord(value) || !isString(value.id) || !isString(value.name)) {
    throw new Error('Invalid company profile')
  }
  return {
    id: value.id,
    name: value.name,
    address: isString(value.address) ? value.address : '',
    city: isString(value.city) ? value.city : '',
    zip: isString(value.zip) ? value.zip : '',
    country: isString(value.country) ? value.country : '',
    ico: isString(value.ico) ? value.ico : '',
    dic: isString(value.dic) ? value.dic : '',
    phone: isString(value.phone) ? value.phone : '',
    email: isString(value.email) ? value.email : '',
    website: isString(value.website) ? value.website : '',
    contactPerson: isString(value.contactPerson) ? value.contactPerson : '',
    logoBase64: isString(value.logoBase64) ? value.logoBase64 : null,
  }
}

function validateProject(value: unknown): Project {
  if (!isRecord(value) || !isString(value.id) || !isString(value.protocolNumber)) {
    throw new FileFormatError('invalidContent', 'Invalid project structure')
  }
  const requiredObjects = ['meshAssessment', 'reCadPostprocessing', 'timeEstimation', 'deliverables', 'nativeCadSpec']
  for (const key of requiredObjects) {
    if (!isRecord(value[key])) throw new FileFormatError('invalidContent', `Invalid project: missing ${key}`)
  }
  if (!Array.isArray(value.objectSpecs) && !isRecord(value.objectSpec)) {
    throw new FileFormatError('invalidContent', 'Invalid project: missing object specifications')
  }
  return value as unknown as Project
}

function validateReprojPayload(value: unknown): ReprojFilePayload {
  if (!isRecord(value) || !isString(value.version) || !isRecord(value.project)) {
    throw new FileFormatError('invalidContent', 'Invalid .reproj file structure')
  }
  return {
    version: value.version,
    exportedAt: isString(value.exportedAt) ? value.exportedAt : new Date().toISOString(),
    project: validateProject(value.project),
    companyProfiles: Array.isArray(value.companyProfiles)
      ? value.companyProfiles.map(validateCompanyProfile)
      : [],
  }
}

// ─── .reproj (encrypted project) ─────────────────────────────────────────────

/** Version snapshots stay on this device; the recipient gets the current state and the list of versions. */
function withoutSnapshots(project: Project): Project {
  return { ...project, revisions: project.revisions.map(({ snapshot: _snapshot, ...r }) => r) }
}

export async function exportReproj(project: Project, password: string): Promise<Blob> {
  const payload: ReprojFilePayload = {
    version: REPROJ_VERSION,
    exportedAt: new Date().toISOString(),
    project: withoutSnapshots(project),
    // Only the two parties of this project – never the whole address book.
    companyProfiles: [project.realizator, project.ziadatel].filter((p): p is CompanyProfile => p !== null),
  }
  const json = JSON.stringify(payload)
  const encrypted = await encrypt(json, password)
  return new Blob([encrypted], { type: 'application/octet-stream' })
}

export async function importReproj(
  file: File,
  password: string
): Promise<ReprojFilePayload> {
  return validateReprojPayload(await readEncryptedJson(file, password))
}

async function readEncryptedJson(file: File, password: string): Promise<unknown> {
  if (file.size > MAX_IMPORT_SIZE) throw new FileFormatError('tooLarge', 'Import file is too large')
  const json = await decrypt(await file.arrayBuffer(), password)
  try {
    return JSON.parse(json) as unknown
  } catch {
    throw new FileFormatError('invalidContent', 'File content is not valid JSON')
  }
}

// ─── Full backup (encrypted) ─────────────────────────────────────────────────

export async function exportBackup(
  data: Omit<BackupPayload, 'type' | 'version' | 'exportedAt'>,
  password: string
): Promise<Blob> {
  const payload: BackupPayload = {
    type: 'reveng-backup',
    version: '1.0',
    exportedAt: new Date().toISOString(),
    ...data,
    projects: data.projects.map(withoutSnapshots),
  }
  return new Blob([await encrypt(JSON.stringify(payload), password)], { type: 'application/octet-stream' })
}

export async function importBackup(file: File, password: string): Promise<BackupPayload> {
  const data = await readEncryptedJson(file, password)
  if (!isRecord(data) || data.type !== 'reveng-backup' || !Array.isArray(data.projects)) {
    throw new FileFormatError('invalidContent', 'Not a backup file')
  }
  return {
    type: 'reveng-backup',
    version: String(data.version),
    exportedAt: String(data.exportedAt),
    projects: data.projects.map(validateProject),
    companyProfiles: Array.isArray(data.companyProfiles) ? data.companyProfiles.map(validateCompanyProfile) : [],
    defaultRealizatorId: isString(data.defaultRealizatorId) ? data.defaultRealizatorId : null,
    templates: Array.isArray(data.templates)
      ? (data.templates.filter((t) => isRecord(t) && isString(t.id) && isString(t.name)) as unknown as BackupPayload['templates'])
      : [],
  }
}

// ─── Company profile JSON export/import ──────────────────────────────────────

export function exportCompanyProfiles(profiles: CompanyProfile[]): Blob {
  const payload: CompanyExportPayload = {
    version: COMPANY_EXPORT_VERSION,
    exportedAt: new Date().toISOString(),
    profiles,
  }
  return new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' })
}

export function importCompanyProfiles(json: string): CompanyProfile[] {
  const data = JSON.parse(json) as unknown
  if (Array.isArray(data)) return data.map(validateCompanyProfile)
  if (isRecord(data) && Array.isArray(data.profiles)) return data.profiles.map(validateCompanyProfile)
  throw new Error('Invalid company profiles file')
}

// ─── File download helper ─────────────────────────────────────────────────────

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  a.click()
  // Large files: give the browser time to start reading before releasing the URL.
  setTimeout(() => URL.revokeObjectURL(url), 30_000)
}

export function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9_\-.]/g, '_').substring(0, 80)
}

export function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.onerror = () => reject(new Error('File read error'))
    reader.readAsText(file)
  })
}

export function readFileAsDataURL(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = (e) => resolve(e.target?.result as string)
    reader.onerror = () => reject(new Error('File read error'))
    reader.readAsDataURL(file)
  })
}
