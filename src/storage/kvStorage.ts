import type { PersistStorage, StorageValue } from 'zustand/middleware'
import { openDb, request, txDone, STORE_KV } from './db'
import { enqueueSave } from './saveQueue'

/** zustand storage for small documents (company profiles, templates). */
export function createKvStorage<S>(): PersistStorage<S> {
  return {
    getItem: async (name) => {
      const db = await openDb()
      const stored = await request(db.transaction(STORE_KV).objectStore(STORE_KV).get(name))
      if (stored) return stored as StorageValue<S>

      const legacy = localStorage.getItem(name)
      if (!legacy) return null
      const value = JSON.parse(legacy) as StorageValue<S>
      const tx = db.transaction(STORE_KV, 'readwrite')
      tx.objectStore(STORE_KV).put(value, name)
      await txDone(tx)
      localStorage.removeItem(name)
      return value
    },
    setItem: (name, value) => {
      // Persist data only – structured clone cannot store the store's functions.
      const data = JSON.parse(JSON.stringify(value)) as StorageValue<S>
      enqueueSave(name, async () => {
        const tx = (await openDb()).transaction(STORE_KV, 'readwrite')
        tx.objectStore(STORE_KV).put(data, name)
        await txDone(tx)
      })
    },
    removeItem: async (name) => {
      const tx = (await openDb()).transaction(STORE_KV, 'readwrite')
      tx.objectStore(STORE_KV).delete(name)
      await txDone(tx)
    },
  }
}
