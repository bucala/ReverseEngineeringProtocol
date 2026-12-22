import { expect, it } from 'vitest'
import { createDefaultProject } from '@/store/defaults'
import { filterProjects } from '@/utils/projectList'

const make = (n: string, title: string, deadline: string | null, updatedAt: string) => {
  const p = createDefaultProject(n)
  return { ...p, title, updatedAt, deliverables: { ...p.deliverables, deadline } }
}
const all = [
  make('RE-2026-0002', 'Turbína', null, '2026-01-02'),
  make('RE-2026-0010', 'čerpadlo', '2026-05-01', '2026-01-01'),
  make('RE-2026-0001', 'Blok', '2026-03-01', '2026-01-03'),
]
const titles = (o: object) => filterProjects(all, { search: '', status: 'all', sort: 'updated', ...o }).map((p) => p.title)

it('searches without case and diacritics', () => expect(titles({ search: 'TURBINA re-2026' })).toEqual(['Turbína']))
it('sorts', () => {
  expect(titles({})).toEqual(['Blok', 'Turbína', 'čerpadlo'])
  expect(titles({ sort: 'number' })).toEqual(['čerpadlo', 'Turbína', 'Blok'])
  expect(titles({ sort: 'title' })).toEqual(['Blok', 'čerpadlo', 'Turbína'])
  expect(titles({ sort: 'deadline' })).toEqual(['Blok', 'čerpadlo', 'Turbína'])
})
it('filters by status', () => expect(titles({ status: 'completed' })).toEqual([]))
