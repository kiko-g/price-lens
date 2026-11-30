// Shared by the Next client and the standalone reader. A single read/write
// transaction keeps updates from different tabs ordered and bounds disk use.
const DB = "lince-public-catalog"
const STORE = "catalog"
const KEY = "prices"
const LIMIT = 120

function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore(STORE)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function saveCatalogPage(products) {
  if (!products.length) return
  const db = await openDatabase()
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite")
      const store = tx.objectStore(STORE)
      const read = store.get(KEY)
      read.onsuccess = () => {
        const seen = new Map()
        const viewedAt = Date.now()
        for (const { id, name, brand, pack, price, origin_id } of products) {
          if (Number.isSafeInteger(id) && name) seen.set(id, { id, name, brand, pack, price, origin_id, viewedAt })
        }
        for (const item of read.result || []) {
          if (!seen.has(item.id)) seen.set(item.id, item)
        }
        store.put(Array.from(seen.values()).slice(0, LIMIT), KEY)
      }
      tx.oncomplete = () => resolve()
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export async function readCatalog() {
  const db = await openDatabase()
  try {
    return await new Promise((resolve, reject) => {
      const read = db.transaction(STORE).objectStore(STORE).get(KEY)
      read.onsuccess = () => resolve(read.result || [])
      read.onerror = () => reject(read.error)
    })
  } finally {
    db.close()
  }
}
