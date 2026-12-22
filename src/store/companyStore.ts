import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createKvStorage } from '@/storage/kvStorage'
import type { CompanyProfile } from '@/types'
import { v4 as uuidv4 } from 'uuid'

interface CompanyState {
  profiles: CompanyProfile[]
  defaultRealizatorId: string | null

  // Selectors
  getProfile: (id: string) => CompanyProfile | undefined
  getDefaultRealizator: () => CompanyProfile | null

  // Mutations
  addProfile: (profile: Omit<CompanyProfile, 'id'>) => CompanyProfile
  updateProfile: (id: string, patch: Partial<CompanyProfile>) => void
  deleteProfile: (id: string) => void
  setDefaultRealizator: (id: string | null) => void
  importProfiles: (profiles: CompanyProfile[], merge?: boolean) => void
  /** Adds only companies that are not present yet (by id, or by name + IČO). */
  addMissingProfiles: (profiles: CompanyProfile[]) => number
}

const emptyProfile = (): Omit<CompanyProfile, 'id'> => ({
  name: '',
  address: '',
  city: '',
  zip: '',
  country: 'Slovensko',
  ico: '',
  dic: '',
  phone: '',
  email: '',
  website: '',
  contactPerson: '',
  logoBase64: null,
})

function isSameProfile(a: CompanyProfile, b: CompanyProfile): boolean {
  return (Object.keys(a) as (keyof CompanyProfile)[]).every((k) => a[k] === b[k])
}

export const useCompanyStore = create<CompanyState>()(
  persist(
    (set, get) => ({
      profiles: [],
      defaultRealizatorId: null,

      getProfile: (id) => get().profiles.find((p) => p.id === id),

      getDefaultRealizator: () => {
        const { profiles, defaultRealizatorId } = get()
        return profiles.find((p) => p.id === defaultRealizatorId) ?? null
      },

      addProfile: (data) => {
        const profile: CompanyProfile = { id: uuidv4(), ...emptyProfile(), ...data }
        set((s) => ({ profiles: [...s.profiles, profile] }))
        return profile
      },

      updateProfile: (id, patch) => {
        set((s) => ({
          profiles: s.profiles.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        }))
      },

      deleteProfile: (id) => {
        set((s) => ({
          profiles: s.profiles.filter((p) => p.id !== id),
          defaultRealizatorId:
            s.defaultRealizatorId === id ? null : s.defaultRealizatorId,
        }))
      },

      setDefaultRealizator: (id) => set({ defaultRealizatorId: id }),

      importProfiles: (incoming, merge = true) => {
        if (!merge) {
          set((s) => ({
            profiles: incoming,
            defaultRealizatorId: incoming.some((p) => p.id === s.defaultRealizatorId) ? s.defaultRealizatorId : null,
          }))
          return
        }
        set((s) => {
          const byId = new Map(s.profiles.map((p) => [p.id, p]))
          const added = incoming.flatMap((p) => {
            const existing = byId.get(p.id)
            if (!existing) return [p]
            // Re-importing the same file must not create duplicates.
            return isSameProfile(existing, p) ? [] : [{ ...p, id: uuidv4() }]
          })
          return { profiles: [...s.profiles, ...added] }
        })
      },

      addMissingProfiles: (incoming) => {
        const known = get().profiles
        const added = incoming.filter(
          (p, i) =>
            !known.some((k) => k.id === p.id || (k.name === p.name && k.ico === p.ico)) &&
            incoming.findIndex((x) => x.id === p.id) === i
        )
        if (added.length) set({ profiles: [...known, ...added] })
        return added.length
      },
    }),
    {
      name: 'reveng_companies',
      storage: createKvStorage(),
      skipHydration: true,
      partialize: (s) => ({ profiles: s.profiles, defaultRealizatorId: s.defaultRealizatorId }) as CompanyState,
    }
  )
)
