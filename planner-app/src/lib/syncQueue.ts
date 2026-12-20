const DB_NAME = 'planner-app-sync'
const STORE = 'dirty'
const LS_KEY = 'planner-app-sync-dirty'
const DEL_KEY = 'planner-app-sync-deletes'

export type PendingDelete = { table: string; id?: string; category?: string; at: number }

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'))
      return
    }
    const req = indexedDB.open(DB_NAME, 1)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(STORE)) db.createObjectStore(STORE)
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

function lsGet(): Record<string, number> {
  try { return JSON.parse(localStorage.getItem(LS_KEY) || '{}') } catch { return {} }
}
function lsSet(map: Record<string, number>): void {
  try { localStorage.setItem(LS_KEY, JSON.stringify(map)) } catch { /* ignore */ }
}
function lsGetDeletes(): Record<string, PendingDelete[]> {
  try { return JSON.parse(localStorage.getItem(DEL_KEY) || '{}') } catch { return {} }
}
function lsSetDeletes(map: Record<string, PendingDelete[]>): void {
  try { localStorage.setItem(DEL_KEY, JSON.stringify(map)) } catch { /* ignore */ }
}

export async function markDirty(userId: string): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).put(Date.now(), userId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch {
    const map = lsGet(); map[userId] = Date.now(); lsSet(map)
  }
}

export async function getDirtyUsers(): Promise<string[]> {
  let ids: string[] = []
  try {
    const db = await openDb()
    const keys = await new Promise<IDBValidKey[]>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readonly')
      const req = tx.objectStore(STORE).getAllKeys()
      req.onsuccess = () => resolve(req.result)
      req.onerror = () => reject(req.error)
    })
    db.close()
    ids = keys.map(String)
  } catch { /* fallback */ }
  return [...new Set([...ids, ...Object.keys(lsGet())])]
}

export async function clearDirty(userId: string): Promise<void> {
  try {
    const db = await openDb()
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, 'readwrite')
      tx.objectStore(STORE).delete(userId)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
  } catch { /* fallback */ }
  const map = lsGet(); delete map[userId]; lsSet(map)
}

export function queueDelete(userId: string, item: Omit<PendingDelete, 'at'>): void {
  const map = lsGetDeletes()
  const list = map[userId] || []
  const key = `${item.table}|${item.id || ''}|${item.category || ''}`
  const filtered = list.filter(x => `${x.table}|${x.id || ''}|${x.category || ''}` !== key)
  filtered.push({ ...item, at: Date.now() })
  map[userId] = filtered
  lsSetDeletes(map)
}

export function getPendingDeletes(userId: string): PendingDelete[] {
  return lsGetDeletes()[userId] || []
}

export function clearPendingDeletes(userId: string, items: PendingDelete[]): void {
  if (!items.length) return
  const map = lsGetDeletes()
  const list = map[userId] || []
  const remove = new Set(items.map(x => `${x.table}|${x.id || ''}|${x.category || ''}|${x.at}`))
  map[userId] = list.filter(x => !remove.has(`${x.table}|${x.id || ''}|${x.category || ''}|${x.at}`))
  if (!map[userId].length) delete map[userId]
  lsSetDeletes(map)
}
