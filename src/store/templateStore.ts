import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { createKvStorage } from '@/storage/kvStorage'
import { v4 as uuidv4 } from 'uuid'
import type { Project, ProjectTemplate } from '@/types'
import { normalizeTemplate } from './normalize'

interface TemplateState {
  templates: ProjectTemplate[]
  saveTemplate: (name: string, description: string, project: Project) => void
  applyTemplate: (templateId: string) => Partial<Project> | null
  deleteTemplate: (id: string) => void
  addMissingTemplates: (templates: ProjectTemplate[]) => void
}

export const useTemplateStore = create<TemplateState>()(
  persist(
    (set, get) => ({
      templates: [],

      saveTemplate: (name, description, project) => {
        const template: ProjectTemplate = {
          id: uuidv4(),
          name,
          description,
          createdAt: new Date().toISOString(),
          meshAssessment: project.meshAssessment,
          reCadPostprocessing: project.reCadPostprocessing,
          timeEstimation: project.timeEstimation,
          deliverables: project.deliverables,
          nativeCadSpec: project.nativeCadSpec,
        }
        set((s) => ({ templates: [...s.templates, template] }))
      },

      applyTemplate: (templateId) => {
        const stored = get().templates.find((t) => t.id === templateId)
        if (!stored) return null
        // Templates saved by older versions may lack newer fields.
        const template = normalizeTemplate(stored)
        return {
          meshAssessment: template.meshAssessment,
          reCadPostprocessing: template.reCadPostprocessing,
          timeEstimation: template.timeEstimation,
          deliverables: template.deliverables,
          nativeCadSpec: template.nativeCadSpec,
        }
      },

      deleteTemplate: (id) => {
        set((s) => ({ templates: s.templates.filter((t) => t.id !== id) }))
      },

      addMissingTemplates: (incoming) => {
        set((s) => {
          const ids = new Set(s.templates.map((t) => t.id))
          return { templates: [...s.templates, ...incoming.filter((t) => !ids.has(t.id)).map(normalizeTemplate)] }
        })
      },
    }),
    {
      name: 'reveng_templates',
      storage: createKvStorage(),
      skipHydration: true,
      partialize: (s) => ({ templates: s.templates }) as TemplateState,
    }
  )
)
