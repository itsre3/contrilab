const DB_NAME = 'contrilab-local'
const DB_VERSION = 3

const stores = ['practicals', 'downloads', 'records', 'syncQueue', 'settings']

let databasePromise

function openDatabase() {
  if (databasePromise) return databasePromise
  databasePromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION)
    request.onupgradeneeded = () => {
      const db = request.result
      stores.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
      })
    }
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        databasePromise = null
      }
      if (navigator.storage?.persist) navigator.storage.persist().catch(() => {})
      resolve(db)
    }
    request.onerror = () => {
      databasePromise = null
      reject(request.error)
    }
  })
  return databasePromise
}

async function transaction(storeName, mode, action) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    const store = tx.objectStore(storeName)
    let result
    tx.oncomplete = () => resolve(result)
    tx.onabort = () => reject(tx.error || new Error('The local database transaction was aborted.'))
    tx.onerror = () => reject(tx.error || new Error('The local database transaction failed.'))
    try {
      const request = action(store)
      request.onsuccess = () => { result = request.result }
      request.onerror = () => reject(request.error)
    } catch (error) {
      reject(error)
      tx.abort()
    }
  })
}

export async function getAll(storeName) {
  return transaction(storeName, 'readonly', (store) => store.getAll())
}

export async function getOne(storeName, id) {
  return transaction(storeName, 'readonly', (store) => store.get(id))
}

export async function putOne(storeName, value) {
  return transaction(storeName, 'readwrite', (store) => store.put(value))
}

export async function deleteOne(storeName, id) {
  return transaction(storeName, 'readwrite', (store) => store.delete(id))
}
