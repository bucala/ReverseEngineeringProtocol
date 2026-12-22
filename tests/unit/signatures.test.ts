import { beforeEach, describe, expect, it } from 'vitest'
import { useProjectStore } from '@/store/projectStore'
import { normalizeProject } from '@/store/normalize'
import { createDefaultProject } from '@/store/defaults'

const store = () => useProjectStore.getState()
const get = (id: string) => store().getProjectById(id)!
const A = { image: 'data:image/png;base64,A', name: 'Anna' }
const B = { image: 'data:image/png;base64,B', name: 'Boris' }
let id = ''

function compliance(patch: object) {
  const f = get(id).advancedFeatures
  store().updateProject(id, { advancedFeatures: { ...f, compliance: { ...f.compliance, ...patch } } })
}

beforeEach(() => {
  id = store().createProject().id
  store().updateProject(id, { title: 'Pôvodný' })
})

describe('signatures', () => {
  it('parties sign one after another without losing the other signature', () => {
    store().signProject(id, { realizator: A, ziadatel: null })
    store().signProject(id, { realizator: B, ziadatel: B })
    const p = get(id)
    expect([p.realizatorSignature, p.ziadatelSignature]).toEqual([A.image, B.image])
    expect([p.version, p.signedVersion]).toEqual([2, 2])
    expect(p.revisions.filter((r) => r.version === 2)).toHaveLength(1)
  })

  it('locked: content cannot change, status can, and the lock cannot be switched off', () => {
    store().signProject(id, { realizator: A, ziadatel: null })
    store().updateProject(id, { title: 'Iný', status: 'approved' })
    compliance({ lockAfterSignature: false })
    const p = get(id)
    expect([p.title, p.status]).toEqual(['Pôvodný', 'approved'])
    expect(p.advancedFeatures.compliance.lockAfterSignature).toBe(true)
    expect(p.realizatorSignature).toBe(A.image)
  })

  it('unlocked: a change removes the signatures, the signed version can be restored', () => {
    compliance({ lockAfterSignature: false })
    store().signProject(id, { realizator: A, ziadatel: null })
    store().updateProject(id, { internalNotes: 'x' })
    expect(get(id).realizatorSignature).toBe(A.image)
    store().updateProject(id, { title: 'Iný' })
    expect(get(id).realizatorSignature).toBeNull()
    store().restoreRevision(id, 2)
    expect([get(id).title, get(id).realizatorSignature]).toEqual(['Pôvodný', A.image])
  })

  it('with both protections off the change is at least marked', () => {
    compliance({ lockAfterSignature: false, invalidateSignaturesOnChange: false })
    store().signProject(id, { realizator: A, ziadatel: null })
    store().updateProject(id, { title: 'Iný' })
    expect(get(id)).toMatchObject({ realizatorSignature: A.image, modifiedAfterSigning: true, signedVersion: 2 })
  })

  it('removing signatures unlocks the document', () => {
    store().signProject(id, { realizator: A, ziadatel: B })
    store().clearSignatures(id)
    store().updateProject(id, { title: 'Iný' })
    expect(get(id)).toMatchObject({ title: 'Iný', realizatorSignature: null, ziadatelSignature: null })
  })

  it('old projects get the shared date on both signatures', () => {
    const { realizatorSignedAt: _a, ziadatelSignedAt: _b, ...old } = createDefaultProject('RE-1')
    const p = normalizeProject({ ...old, realizatorSignature: A.image, signedAt: '2026-01-01T00:00:00Z' } as never)
    expect([p.realizatorSignedAt, p.ziadatelSignedAt]).toEqual(['2026-01-01T00:00:00Z', null])
  })
})
