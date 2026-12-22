import { beforeEach, describe, expect, it } from 'vitest'
import type { Project } from '@/types'
import { projectStorage } from '@/storage/projectStorage'
import { flushSaves, useSaveStatus } from '@/storage/saveQueue'
import { openDb, request, STORE_MEDIA, STORE_PROJECTS } from '@/storage/db'
import { useProjectStore } from '@/store/projectStore'

const store = () => useProjectStore.getState()
const photo = (n: string) => ({ id: n, dataBase64: `data:image/jpeg;base64,${n}`, mimeType: 'image/jpeg', description: n, takenAt: null })
const mediaCount = async () => (await request((await openDb()).transaction(STORE_MEDIA).objectStore(STORE_MEDIA).getAllKeys())).length

function addPhoto(id: string, name: string) {
  const p = store().getProjectById(id)!
  store().updateProject(id, { objectSpecs: [{ ...p.objectSpecs[0], images: [...p.objectSpecs[0].images, photo(name)] }] })
}

beforeEach(async () => {
  await flushSaves()
  await projectStorage.removeItem('reveng_projects')
  localStorage.clear()
  await useProjectStore.persist.rehydrate()
})

describe('project storage', () => {
  it('survives a reload including photos', async () => {
    const { id } = store().createProject()
    store().updateProject(id, { title: 'Hriadeľ' })
    addPhoto(id, 'A')
    await flushSaves()
    expect(useSaveStatus.getState().status).toBe('saved')
    await useProjectStore.persist.rehydrate()
    expect(store().getProjectById(id)?.title).toBe('Hriadeľ')
    expect(store().getProjectById(id)?.objectSpecs[0].images[0].dataBase64).toBe(photo('A').dataBase64)
  })

  it('keeps photo data out of the project record and shares it with versions', async () => {
    const { id } = store().createProject()
    addPhoto(id, 'A')
    store().saveRevision(id, 'manual')
    await flushSaves()
    const record = await request((await openDb()).transaction(STORE_PROJECTS).objectStore(STORE_PROJECTS).get(id))
    expect(JSON.stringify(record)).not.toContain('data:image')
    expect(await mediaCount()).toBe(1)
  })

  it('stores scan report pictures the same way', async () => {
    const { id } = store().createProject()
    store().startScanReport(id)
    store().updateScanReport(id, { images: [photo('M')] })
    store().saveRevision(id, 'manual')
    await flushSaves()
    const record = await request((await openDb()).transaction(STORE_PROJECTS).objectStore(STORE_PROJECTS).get(id))
    expect(JSON.stringify(record)).not.toContain('data:image')
    expect(await mediaCount()).toBe(1)
    await useProjectStore.persist.rehydrate()
    expect(store().getProjectById(id)?.scanReport?.images[0].dataBase64).toBe(photo('M').dataBase64)
  })

  it('removes unused media, but not media a version still needs', async () => {
    const { id } = store().createProject()
    addPhoto(id, 'A')
    store().saveRevision(id, 'manual')
    addPhoto(id, 'B')
    await flushSaves()
    expect(await mediaCount()).toBe(2)
    const spec = store().getProjectById(id)!.objectSpecs[0]
    store().updateProject(id, { objectSpecs: [{ ...spec, images: [] }] })
    await flushSaves()
    expect(await mediaCount()).toBe(1)
    store().restoreRevision(id, 2)
    await flushSaves()
    await useProjectStore.persist.rehydrate()
    expect(store().getProjectById(id)?.objectSpecs[0].images.map((i) => i.id)).toEqual(['A'])
    store().deleteProject(id)
    await flushSaves()
    expect(await mediaCount()).toBe(0)
  })

  it('a duplicate keeps its photos after the original is deleted', async () => {
    const { id } = store().createProject()
    addPhoto(id, 'A')
    store().updateProject(id, { realizatorSignature: 'data:image/png;base64,S' })
    const copy = store().duplicateProject(id)!
    expect(copy.realizatorSignature).toBeNull()
    await flushSaves()
    store().deleteProject(id)
    await flushSaves()
    await useProjectStore.persist.rehydrate()
    expect(store().getProjectById(copy.id)?.objectSpecs[0].images).toHaveLength(1)
  })

  it('migrates a legacy project from localStorage and fills in missing fields', async () => {
    const legacy = {
      id: 'old', protocolNumber: 'RE-2024-0001', title: 'Starý', status: 'draft',
      createdAt: '2024-01-01T00:00:00Z', updatedAt: '2024-01-02T00:00:00Z', realizator: null, ziadatel: null,
      objectSpec: { name: 'Diel', images: [photo('L')], boundingBox: { x: 1, y: 2, z: 3, unit: 'cm' } },
      meshAssessment: { estimatedScanningHours: 5 }, reCadPostprocessing: {}, timeEstimation: {}, deliverables: {}, nativeCadSpec: {},
    }
    localStorage.setItem('reveng_projects', JSON.stringify({ state: { projects: [legacy], activeProjectId: 'old' }, version: 0 }))
    await useProjectStore.persist.rehydrate()
    const p = store().getProjectById('old')!
    expect(p.objectSpecs[0]).toMatchObject({ name: 'Diel', boundingBox: { unit: 'cm' }, rePurpose: [] })
    expect(p.objectSpecs[0].images).toHaveLength(1)
    expect(p.meshAssessment.estimatedScanningHours).toBe(5)
    expect(p.reCadPostprocessing.reverseEngineeringSoftware).toEqual([])
    expect(p.startDate).toBeNull()
    expect(localStorage.getItem('reveng_projects')).toBeNull()
  })
})

describe('versions and audit log', () => {
  it('typing creates neither versions nor extra log entries', () => {
    const { id } = store().createProject()
    for (const c of 'Turbína') store().updateProject(id, { title: store().getProjectById(id)!.title + c })
    const p = store().getProjectById(id)!
    expect(p.title).toBe('Turbína')
    expect(p.version).toBe(1)
    expect(p.auditLog).toHaveLength(2)
    expect(store().saveRevision(id, 'manual')).toBe(true)
    expect(store().saveRevision(id, 'manual')).toBe(false)
    expect(store().getProjectById(id)!.version).toBe(2)
  })

  it('backup restore never overwrites newer work', () => {
    const { id } = store().createProject()
    const old = { ...store().getProjectById(id)!, title: 'zo zálohy', updatedAt: '2020-01-01T00:00:00Z' } as Project
    store().updateProject(id, { title: 'novšie' })
    expect(store().restoreProjects([old, { ...old, id: 'x' }])).toEqual({ added: 1, updated: 0, skipped: 1 })
    expect(store().getProjectById(id)!.title).toBe('novšie')
  })
})
