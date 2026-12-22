import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { v4 as uuidv4 } from 'uuid'
import type { ObjectImage, ObjectSpec, Project, ScanReport } from '@/types'
import { openDb, request, txDone, STORE_KV, STORE_MEDIA, STORE_PROJECTS } from './db'
import { enqueueSave } from './saveQueue'

/**
 * Projects are stored one record each and only the changed ones are written.
 * Photos and 3D models live in a separate store, so typing never rewrites them
 * and version snapshots share them instead of copying.
 */

export interface PersistedProjects {
  projects: Project[]
  activeProjectId: string | null
}

const META_KEY = 'reveng_projects_meta'
const MEDIA_PREFIX = 'media:'

interface Meta {
  version: number
  activeProjectId: string | null
  order: string[]
}

/** projectId → (media content → key) */
const mediaKeys = new Map<string, Map<string, string>>()
/** What this tab knows to be on disk. */
let persisted = new Map<string, Project>()
let persistedMedia = new Map<string, Set<string>>()

function mapMedia(project: Project, fn: (data: string) => string): Project {
  const mapImages = (images: ObjectImage[] | undefined) => (images ?? []).map((i) => ({ ...i, dataBase64: fn(i.dataBase64) }))
  const mapReport = (r: ScanReport | null | undefined) => (r ? { ...r, images: mapImages(r.images) } : null)
  const mapSpecs = (specs: ObjectSpec[]): ObjectSpec[] =>
    specs.map((s) => ({
      ...s,
      images: mapImages(s.images),
      model3D: s.model3D ? { ...s.model3D, dataBase64: fn(s.model3D.dataBase64) } : null,
    }))
  return {
    ...project,
    objectSpecs: mapSpecs(project.objectSpecs ?? []),
    scanReport: mapReport(project.scanReport),
    revisions: (project.revisions ?? []).map((r) =>
      r.snapshot
        ? { ...r, snapshot: { ...r.snapshot, objectSpecs: mapSpecs(r.snapshot.objectSpecs), scanReport: mapReport(r.snapshot.scanReport) } }
        : r
    ),
  }
}

function dehydrate(project: Project): { record: Project; media: Map<string, string> } {
  const keys = mediaKeys.get(project.id) ?? new Map<string, string>()
  mediaKeys.set(project.id, keys)
  const media = new Map<string, string>()
  const record = mapMedia(project, (data) => {
    if (!data) return data
    let key = keys.get(data)
    if (!key) {
      key = `${MEDIA_PREFIX}${project.id}:${uuidv4()}`
      keys.set(data, key)
    }
    media.set(key, data)
    return key
  })
  return { record, media }
}

async function writeProjects(state: PersistedProjects, version: number): Promise<void> {
  const db = await openDb()
  const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA, STORE_KV], 'readwrite')
  const done = txDone(tx)
  const projectStore = tx.objectStore(STORE_PROJECTS)
  const mediaStore = tx.objectStore(STORE_MEDIA)

  const next = new Map(state.projects.map((p) => [p.id, p]))
  const nextMedia = new Map(persistedMedia)

  for (const [id, project] of next) {
    if (persisted.get(id) === project) continue
    const { record, media } = dehydrate(project)
    projectStore.put(record)
    for (const [key, data] of media) {
      const check = mediaStore.getKey(key)
      check.onsuccess = () => { if (check.result === undefined) mediaStore.put(data, key) }
    }
    for (const key of persistedMedia.get(id) ?? []) if (!media.has(key)) mediaStore.delete(key)
    nextMedia.set(id, new Set(media.keys()))
  }

  for (const id of persisted.keys()) {
    if (next.has(id)) continue
    projectStore.delete(id)
    for (const key of persistedMedia.get(id) ?? []) mediaStore.delete(key)
    nextMedia.delete(id)
  }

  const meta: Meta = { version, activeProjectId: state.activeProjectId, order: [...next.keys()] }
  tx.objectStore(STORE_KV).put(meta, META_KEY)
  await done

  persisted = next
  persistedMedia = nextMedia
}

async function readProjects(): Promise<StorageValue<PersistedProjects> | null> {
  const db = await openDb()
  const tx = db.transaction([STORE_PROJECTS, STORE_MEDIA, STORE_KV])
  const [meta, records, keys, values] = await Promise.all([
    request<Meta | undefined>(tx.objectStore(STORE_KV).get(META_KEY)),
    request<Project[]>(tx.objectStore(STORE_PROJECTS).getAll()),
    request(tx.objectStore(STORE_MEDIA).getAllKeys()),
    request<string[]>(tx.objectStore(STORE_MEDIA).getAll()),
  ])
  if (!meta && records.length === 0) return null

  const media = new Map(keys.map((k, i) => [String(k), values[i]]))
  const order = new Map((meta?.order ?? []).map((id, i) => [id, i]))
  const projects = records
    .map((record) => {
      const own = new Map<string, string>()
      const used = new Set<string>()
      const project = mapMedia(record, (ref) => {
        if (!ref.startsWith(MEDIA_PREFIX)) return ref
        const data = media.get(ref) ?? ''
        if (data) {
          own.set(data, ref)
          used.add(ref)
        }
        return data
      })
      mediaKeys.set(record.id, own)
      persistedMedia.set(record.id, used)
      return project
    })
    .sort((a, b) => (order.get(a.id) ?? -1) - (order.get(b.id) ?? -1))
  persisted = new Map(projects.map((p) => [p.id, p]))
  return { state: { projects, activeProjectId: meta?.activeProjectId ?? null }, version: meta?.version ?? 0 }
}

export const projectStorage: PersistStorage<PersistedProjects> = {
  getItem: async (name) => {
    const stored = await readProjects()
    if (stored) return stored

    const legacy = localStorage.getItem(name)
    if (!legacy) return null
    const value = JSON.parse(legacy) as StorageValue<PersistedProjects>
    const projects = Array.isArray(value.state?.projects) ? value.state.projects : []
    await writeProjects(
      {
        projects: projects.map((p) => ({ ...p, objectSpecs: p.objectSpecs ?? (p.objectSpec ? [p.objectSpec] : []) })),
        activeProjectId: value.state?.activeProjectId ?? null,
      },
      value.version ?? 0
    )
    // The old copy is dropped only after the new one is committed and readable.
    const migrated = await readProjects()
    if (!migrated || migrated.state.projects.length !== projects.length) {
      throw new Error('Migration from localStorage failed')
    }
    localStorage.removeItem(name)
    return migrated
  },
  setItem: (name, value) => {
    enqueueSave(name, () => writeProjects(value.state, value.version ?? 0))
  },
  removeItem: async () => {
    const tx = (await openDb()).transaction([STORE_PROJECTS, STORE_MEDIA, STORE_KV], 'readwrite')
    tx.objectStore(STORE_PROJECTS).clear()
    tx.objectStore(STORE_MEDIA).clear()
    tx.objectStore(STORE_KV).delete(META_KEY)
    await txDone(tx)
    persisted = new Map()
    persistedMedia = new Map()
    mediaKeys.clear()
  },
}
