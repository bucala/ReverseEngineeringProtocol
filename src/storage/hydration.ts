interface PersistedStore {
  persist: {
    rehydrate: () => Promise<void> | void
    hasHydrated: () => boolean
  }
}

/** Loads all persisted stores; rejects if any of them could not be read. */
export async function waitForHydration(stores: PersistedStore[]): Promise<void> {
  await Promise.all(
    stores.map(async (store) => {
      await store.persist.rehydrate()
      if (!store.persist.hasHydrated()) throw new Error('Saved data could not be read')
    })
  )
}
