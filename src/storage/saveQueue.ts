import { create } from 'zustand'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface SaveStatusState {
  status: SaveStatus
  error: 'quota' | 'other' | null
}

/** What the user is told about persistence – driven by real writes, not by edits. */
export const useSaveStatus = create<SaveStatusState>(() => ({ status: 'idle', error: null }))

const DEBOUNCE_MS = 300

const pending = new Map<string, () => Promise<void>>()
let timer: ReturnType<typeof setTimeout> | null = null
let running: Promise<void> = Promise.resolve()

function isQuotaError(err: unknown): boolean {
  return typeof err === 'object' && err !== null && (err as { name?: string }).name === 'QuotaExceededError'
}

/** Schedule a write. Only the latest write per key is performed. */
export function enqueueSave(key: string, write: () => Promise<void>): void {
  pending.set(key, write)
  useSaveStatus.setState({ status: 'saving' })
  if (timer) clearTimeout(timer)
  timer = setTimeout(() => void flushSaves(), DEBOUNCE_MS)
}

/** Write everything that is waiting. A failed write stays queued so it can be retried. */
export function flushSaves(): Promise<void> {
  if (timer) {
    clearTimeout(timer)
    timer = null
  }
  running = running.then(async () => {
    if (pending.size === 0) return
    const jobs = [...pending]
    pending.clear()
    let failure: unknown = null
    for (const [key, write] of jobs) {
      try {
        await write()
      } catch (err) {
        console.error('Saving failed:', err)
        failure = err
        if (!pending.has(key)) pending.set(key, write)
      }
    }
    if (failure) {
      useSaveStatus.setState({ status: 'error', error: isQuotaError(failure) ? 'quota' : 'other' })
    } else if (pending.size === 0) {
      useSaveStatus.setState({ status: 'saved', error: null })
    }
  })
  return running
}

if (typeof window !== 'undefined') {
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') void flushSaves()
  })
  window.addEventListener('pagehide', () => void flushSaves())
  // Warn only when data really is not on disk yet.
  window.addEventListener('beforeunload', (e) => {
    if (useSaveStatus.getState().status === 'error') e.preventDefault()
    void flushSaves()
  })
}
