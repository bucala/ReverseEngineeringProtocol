/** Thin promise wrapper around the single IndexedDB database used by the app. */

const DB_NAME = 'reveng_protocol_manager'
const DB_VERSION = 1

export const STORE_PROJECTS = 'projects'
export const STORE_MEDIA = 'media'
export const STORE_KV = 'kv'

let dbPromise: Promise<IDBDatabase> | null = null

export function openDb(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VERSION)
      req.onupgradeneeded = () => {
        req.result.createObjectStore(STORE_PROJECTS, { keyPath: 'id' })
        req.result.createObjectStore(STORE_MEDIA)
        req.result.createObjectStore(STORE_KV)
      }
      req.onsuccess = () => {
        const db = req.result
        // Let a newer version of the app in another tab upgrade the database.
        db.onversionchange = () => {
          db.close()
          dbPromise = null
        }
        resolve(db)
      }
      req.onerror = () => reject(req.error)
      req.onblocked = () => reject(new Error('Database is blocked by another tab'))
    })
    dbPromise.catch(() => { dbPromise = null })
  }
  return dbPromise
}

export function request<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

/** Resolves only once the transaction is durably committed. */
export function txDone(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve()
    tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'))
    tx.onerror = () => reject(tx.error)
  })
}
