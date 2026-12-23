import { describe, expect, it } from 'vitest'
import { createDefaultProject } from '@/store/defaults'
import { useCompanyStore } from '@/store/companyStore'
import type { CompanyProfile } from '@/types'
import { exportBackup, exportReproj, importBackup, importReproj } from '@/utils/fileFormat'

const company = (id: string): CompanyProfile => ({
  id, name: id, address: '', city: '', zip: '', country: '', ico: id, dic: '', phone: '', email: '', website: '', contactPerson: '', logoBase64: null,
})
const asFile = async (b: Blob) => new File([await b.arrayBuffer()], 'x')

describe('.reproj files', () => {
  it('round-trips and contains only the parties of the project', async () => {
    const project = { ...createDefaultProject('RE-1'), realizator: company('a'), ziadatel: company('b') }
    const payload = await importReproj(await asFile(await exportReproj(project, 'heslo1234')), 'heslo1234')
    expect(payload.project.id).toBe(project.id)
    expect(payload.companyProfiles.map((p) => p.id)).toEqual(['a', 'b'])
  })

  it('distinguishes why a file cannot be opened', async () => {
    const good = await asFile(await exportReproj(createDefaultProject('RE-1'), 'heslo1234'))
    await expect(importReproj(good, 'zle')).rejects.toMatchObject({ code: 'wrongPassword' })
    await expect(importReproj(new File(['hello world'], 'x'), 'a')).rejects.toMatchObject({ code: 'notOurFile' })
    await expect(importBackup(good, 'heslo1234')).rejects.toMatchObject({ code: 'invalidContent' })
  })

  it('round-trips a backup', async () => {
    const blob = await exportBackup(
      { projects: [createDefaultProject('RE-1')], companyProfiles: [company('a')], defaultRealizatorId: 'a', templates: [] }, 'heslo1234')
    const data = await importBackup(await asFile(blob), 'heslo1234')
    expect(data.projects).toHaveLength(1)
    expect(data.defaultRealizatorId).toBe('a')
  })
})

describe('company profiles', () => {
  it('re-importing the same file adds no duplicates', () => {
    const s = useCompanyStore.getState()
    s.importProfiles([company('a'), company('b')], false)
    s.importProfiles([company('a'), { ...company('b'), city: 'Košice' }])
    expect(useCompanyStore.getState().profiles).toHaveLength(3)
  })

  it('replacing the list drops a default that no longer exists', () => {
    const s = useCompanyStore.getState()
    s.importProfiles([company('a')], false)
    s.setDefaultRealizator('a')
    s.importProfiles([company('z')], false)
    expect(useCompanyStore.getState().defaultRealizatorId).toBeNull()
  })
})
