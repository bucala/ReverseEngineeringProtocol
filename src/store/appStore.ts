import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'
import type { AppLanguage, AppThemeMode } from '@/types'
import i18n from '@/i18n'

interface AppState {
  language: AppLanguage
  themeMode: AppThemeMode
  sidebarOpen: boolean
  /** Phones have their own drawer state: it always starts closed. */
  mobileNavOpen: boolean
  anthropicApiKey: string
  /** The key is written to the device only when the user asks for it. */
  rememberApiKey: boolean

  setLanguage: (lang: AppLanguage) => void
  setThemeMode: (mode: AppThemeMode) => void
  toggleTheme: () => void
  setSidebarOpen: (open: boolean) => void
  toggleSidebar: () => void
  setMobileNavOpen: (open: boolean) => void
  setAnthropicApiKey: (key: string) => void
  setRememberApiKey: (remember: boolean) => void
}

export const useAppStore = create<AppState>()(
  persist(
    (set) => ({
      language: 'sk',
      themeMode: 'light',
      sidebarOpen: true,
      mobileNavOpen: false,
      anthropicApiKey: '',
      rememberApiKey: false,

      setLanguage: (lang) => {
        i18n.changeLanguage(lang)
        set({ language: lang })
      },

      setThemeMode: (mode) => set({ themeMode: mode }),

      toggleTheme: () =>
        set((s) => ({ themeMode: s.themeMode === 'light' ? 'dark' : 'light' })),

      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      toggleSidebar: () => set((s) => ({ sidebarOpen: !s.sidebarOpen })),

      setMobileNavOpen: (open) => set({ mobileNavOpen: open }),

      setAnthropicApiKey: (key) => set({ anthropicApiKey: key.trim() }),

      setRememberApiKey: (remember) => set({ rememberApiKey: remember }),
    }),
    {
      name: 'reveng_app_settings',
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({
        language: state.language,
        themeMode: state.themeMode,
        sidebarOpen: state.sidebarOpen,
        rememberApiKey: state.rememberApiKey,
        ...(state.rememberApiKey && { anthropicApiKey: state.anthropicApiKey }),
      }),
      onRehydrateStorage: () => (state) => {
        if (state?.language) {
          i18n.changeLanguage(state.language)
        }
      },
    }
  )
)
