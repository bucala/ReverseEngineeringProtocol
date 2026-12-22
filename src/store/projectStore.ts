import i18n from '@/i18n'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'
import type { AuditEntry, Project, ProjectSnapshot, ScanReport } from '@/types'
import { projectStorage } from '@/storage/projectStorage'
import { createDefaultProject } from './defaults'
import { normalizeProject } from './normalize'
import { addSignatures, guardSignedPatch, isSigned, NO_PARTY_SIGNATURES, NO_SIGNATURES, type NewSignatures } from './signatures'
import { createScanReport, scanContext } from './scanReport'
import { useCompanyStore } from './companyStore'

interface ImportOptions {
  asCopy?: boolean
}

interface ProjectState {
  projects: Project[]
  activeProjectId: string | null

  getProjectById: (id: string) => Project | undefined

  createProject: () => Project
  /** Continuous autosave of edits. Does not create a version. Respects the lock of signed projects. */
  updateProject: (id: string, patch: Partial<Project>) => void
  /** Records a restorable version. Returns false when nothing changed since the last one. */
  saveRevision: (id: string, summary: string) => boolean
  /** Adds signatures of the parties that signed now; an existing signature is never replaced. */
  signProject: (id: string, signatures: NewSignatures) => void
  /** Removes both signatures so the document can be edited; the signed version stays in history. */
  clearSignatures: (id: string) => void
  restoreRevision: (id: string, version: number) => void
  /** Starts the scan report, prefilled from the project and the last used equipment. */
  startScanReport: (id: string) => void
  /** Ignored once the report is signed. */
  updateScanReport: (id: string, patch: Partial<ScanReport>) => void
  signScanReport: (id: string, signatures: NewSignatures) => void
  clearScanSignatures: (id: string) => void
  deleteScanReport: (id: string) => void
  deleteProject: (id: string) => void
  duplicateProject: (id: string) => Project | null
  setActiveProject: (id: string | null) => void
  importProject: (project: Project, options?: ImportOptions) => Project
  /** Adds missing projects and replaces older ones; never overwrites newer data. */
  restoreProjects: (projects: Project[]) => { added: number; updated: number; skipped: number }
}

const MAX_REVISIONS = 30
const MAX_AUDIT_ENTRIES = 200
/** Edits closer together than this are one audit entry. */
const AUDIT_MERGE_MS = 10 * 60 * 1000

function nextProtocolNumber(projects: Project[]): string {
  const year = new Date().getFullYear()
  const prefix = `RE-${year}-`
  const max = projects.reduce((acc, project) => {
    if (!project.protocolNumber.startsWith(prefix)) return acc
    const n = Number.parseInt(project.protocolNumber.slice(prefix.length), 10)
    return Number.isFinite(n) ? Math.max(acc, n) : acc
  }, 0)
  return `${prefix}${String(max + 1).padStart(4, '0')}`
}

function addAudit(log: AuditEntry[], action: string, details: string, at: string): AuditEntry[] {
  return [...log, { id: uuidv4(), at, action, details }].slice(-MAX_AUDIT_ENTRIES)
}

/** Merge a run of edits into one entry listing the sections that were touched. */
function auditEdit(log: AuditEntry[], fields: string[], at: string): AuditEntry[] {
  const last = log[log.length - 1]
  if (last?.action === 'updated' && Date.parse(at) - Date.parse(last.at) < AUDIT_MERGE_MS) {
    const touched = new Set([...last.details.split(',').filter(Boolean), ...fields])
    return [...log.slice(0, -1), { ...last, at, details: [...touched].join(',') }]
  }
  return addAudit(log, 'updated', fields.join(','), at)
}

function toSnapshot(project: Project): ProjectSnapshot {
  const { revisions: _revisions, auditLog: _auditLog, ...snapshot } = project
  return snapshot
}

function copyProject(project: Project, protocolNumber: string, action: string): Project {
  const now = new Date().toISOString()
  return normalizeProject({
    ...project,
    id: uuidv4(),
    protocolNumber,
    title: project.title ? `${project.title} (${i18n.t('project.copySuffix')})` : project.title,
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    // A signature belongs to the original document only.
    ...NO_SIGNATURES,
    // A duplicate is a new job without a scan; an imported copy keeps its report to be signed again.
    scanReport: action === 'duplicated' || !project.scanReport
      ? null
      : { ...project.scanReport, ...NO_PARTY_SIGNATURES, signedContext: null },
    version: 1,
    auditLog: [{ id: uuidv4(), at: now, action, details: project.protocolNumber }],
    revisions: [{ version: 1, savedAt: now, summary: 'created' }],
  })
}

/** Later than the last change, so an edit made within the same millisecond is still recognized as one. */
function nextTime(project: Project | undefined): string {
  return new Date(Math.max(Date.now(), project ? Date.parse(project.updatedAt) + 1 : 0)).toISOString()
}

export const useProjectStore = create<ProjectState>()(
  persist(
    (set, get) => {
      const mutate = (id: string, fn: (p: Project) => Project) =>
        set((s) => ({ projects: s.projects.map((p) => (p.id === id ? fn(p) : p)) }))

      return {
        projects: [],
        activeProjectId: null,

        getProjectById: (id) => get().projects.find((p) => p.id === id),

        createProject: () => {
          const project: Project = {
            ...createDefaultProject(nextProtocolNumber(get().projects)),
            realizator: useCompanyStore.getState().getDefaultRealizator(),
          }
          set((s) => ({ projects: [project, ...s.projects], activeProjectId: project.id }))
          return project
        },

        updateProject: (id, patch) => {
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => {
            const guarded = guardSignedPatch(p, patch)
            if (Object.keys(guarded.patch).length === 0) return p
            const log = auditEdit(p.auditLog, Object.keys(patch), now)
            return {
              ...p,
              ...guarded.patch,
              updatedAt: now,
              auditLog: guarded.invalidated ? addAudit(log, 'signaturesInvalidated', '', now) : log,
            }
          })
        },

        signProject: (id, signatures) => {
          const project = get().getProjectById(id)
          if (!project) return
          const now = nextTime(get().getProjectById(id))
          const { patch, signers } = addSignatures(project, signatures, now)
          if (signers.length === 0) return

          // The second party signs the same version as the first one.
          const sameVersion = isSigned(project) && !project.modifiedAfterSigning && project.signedVersion === project.version
          const version = sameVersion ? project.version : project.version + 1
          mutate(id, (p) => {
            const signed: Project = { ...p, ...patch, version, signedVersion: p.signedVersion ?? version, updatedAt: now }
            const revision = { version, savedAt: now, summary: 'signed', snapshot: toSnapshot(signed) }
            return {
              ...signed,
              auditLog: addAudit(p.auditLog, 'signed', signers.join(', '), now),
              revisions: [...p.revisions.filter((r) => r.version !== version), revision].slice(-MAX_REVISIONS),
            }
          })
        },

        clearSignatures: (id) => {
          get().saveRevision(id, 'beforeUnlock')
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => ({
            ...p,
            ...NO_SIGNATURES,
            updatedAt: now,
            auditLog: addAudit(p.auditLog, 'signaturesRemoved', '', now),
          }))
        },

        saveRevision: (id, summary) => {
          const project = get().getProjectById(id)
          if (!project) return false
          const last = project.revisions[project.revisions.length - 1]
          if (last?.snapshot && last.savedAt === project.updatedAt) return false
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => {
            const saved: Project = { ...p, version: p.version + 1, updatedAt: now }
            return {
              ...saved,
              auditLog: addAudit(p.auditLog, 'version', `v${saved.version}`, now),
              revisions: [
                ...p.revisions,
                { version: saved.version, savedAt: now, summary, snapshot: toSnapshot(saved) },
              ].slice(-MAX_REVISIONS),
            }
          })
          return true
        },

        restoreRevision: (id, version) => {
          const snapshot = get().getProjectById(id)?.revisions.find((r) => r.version === version)?.snapshot
          if (!snapshot) return
          // Keep the current state restorable before replacing it.
          get().saveRevision(id, 'beforeRestore')
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => ({
            ...normalizeProject({ ...snapshot, auditLog: p.auditLog, revisions: p.revisions }),
            version: p.version,
            // The report is a separate document: going back in the scope must not undo it, only bring back a deleted one.
            scanReport: p.scanReport ?? normalizeProject({ ...snapshot, auditLog: [], revisions: [] }).scanReport,
            updatedAt: now,
            auditLog: addAudit(p.auditLog, 'restored', `v${version}`, now),
          }))
        },

        startScanReport: (id) => {
          const project = get().getProjectById(id)
          if (!project || project.scanReport) return
          get().updateProject(id, { scanReport: createScanReport(project, get().projects) })
        },

        updateScanReport: (id, patch) => {
          const report = get().getProjectById(id)?.scanReport
          if (!report || isSigned(report)) return
          get().updateProject(id, { scanReport: { ...report, ...patch } })
        },

        signScanReport: (id, signatures) => {
          const project = get().getProjectById(id)
          if (!project?.scanReport) return
          const now = nextTime(get().getProjectById(id))
          const { patch, signers } = addSignatures(project.scanReport, signatures, now)
          if (signers.length === 0) return
          mutate(id, (p) => ({
            ...p,
            scanReport: { ...p.scanReport!, ...patch, signedContext: p.scanReport!.signedContext ?? scanContext(p) },
            updatedAt: now,
            auditLog: addAudit(p.auditLog, 'scanSigned', signers.join(', '), now),
          }))
        },

        clearScanSignatures: (id) => {
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => p.scanReport
            ? {
                ...p,
                scanReport: { ...p.scanReport, ...NO_PARTY_SIGNATURES, signedContext: null },
                updatedAt: now,
                auditLog: addAudit(p.auditLog, 'scanSignaturesRemoved', '', now),
              }
            : p)
        },

        deleteScanReport: (id) => {
          get().saveRevision(id, 'beforeScanDelete')
          const now = nextTime(get().getProjectById(id))
          mutate(id, (p) => ({ ...p, scanReport: null, updatedAt: now, auditLog: addAudit(p.auditLog, 'scanDeleted', '', now) }))
        },

        deleteProject: (id) => {
          set((s) => ({
            projects: s.projects.filter((p) => p.id !== id),
            activeProjectId: s.activeProjectId === id ? null : s.activeProjectId,
          }))
        },

        duplicateProject: (id) => {
          const source = get().getProjectById(id)
          if (!source) return null
          const copy = copyProject(source, nextProtocolNumber(get().projects), 'duplicated')
          set((s) => ({ projects: [copy, ...s.projects] }))
          return copy
        },

        setActiveProject: (id) => set({ activeProjectId: id }),

        importProject: (project, options = {}) => {
          const exists = get().projects.some((p) => p.id === project.id)
          const incoming = options.asCopy
            ? copyProject(project, nextProtocolNumber(get().projects), 'imported_copy')
            : normalizeProject(project)
          set((s) => ({
            projects: exists && !options.asCopy
              ? s.projects.map((p) => (p.id === project.id ? incoming : p))
              : [incoming, ...s.projects],
            activeProjectId: incoming.id,
          }))
          return incoming
        },

        restoreProjects: (incoming) => {
          const result = { added: 0, updated: 0, skipped: 0 }
          const byId = new Map(get().projects.map((p) => [p.id, p]))
          for (const raw of incoming) {
            const project = normalizeProject(raw)
            const current = byId.get(project.id)
            if (!current) result.added++
            else if (project.updatedAt > current.updatedAt) result.updated++
            else {
              result.skipped++
              continue
            }
            byId.set(project.id, project)
          }
          set({ projects: [...byId.values()] })
          return result
        },
      }
    },
    {
      name: 'reveng_projects',
      version: 3,
      storage: projectStorage,
      skipHydration: true,
      partialize: (s) => ({ projects: s.projects, activeProjectId: s.activeProjectId }),
      migrate: (state) => state as ProjectState,
      merge: (stored, current) => {
        const s = (stored ?? {}) as Partial<ProjectState>
        return { ...current, ...s, projects: (s.projects ?? []).map(normalizeProject) }
      },
    }
  )
)
