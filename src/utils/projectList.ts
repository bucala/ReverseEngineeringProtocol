import type { Project, ProjectStatus } from '@/types'

export type ProjectSort = 'updated' | 'number' | 'title' | 'deadline'

/** Ignores case and diacritics, so "turbina" finds "Turbína". */
const plain = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()

export function filterProjects(
  projects: Project[],
  { search, status, sort }: { search: string; status: ProjectStatus | 'all'; sort: ProjectSort },
  language = 'sk'
): Project[] {
  const words = plain(search).split(/\s+/).filter(Boolean)
  const compare: Record<ProjectSort, (a: Project, b: Project) => number> = {
    updated: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    number: (a, b) => b.protocolNumber.localeCompare(a.protocolNumber, language, { numeric: true }),
    title: (a, b) => (a.title || a.protocolNumber).localeCompare(b.title || b.protocolNumber, language, { numeric: true }),
    // Projects without a deadline go last
    deadline: (a, b) => (a.deliverables.deadline || '9999').localeCompare(b.deliverables.deadline || '9999'),
  }
  return projects
    .filter((p) => {
      if (status !== 'all' && p.status !== status) return false
      const text = plain([p.title, p.protocolNumber, p.realizator?.name, p.ziadatel?.name, ...p.objectSpecs.map((o) => o.name)].join(' '))
      return words.every((w) => text.includes(w))
    })
    .sort(compare[sort])
}
