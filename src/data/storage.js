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
      Array.from(db.objectStoreNames).forEach((name) => {
        if (!stores.includes(name)) db.deleteObjectStore(name)
      })
      stores.forEach((name) => {
        if (!db.objectStoreNames.contains(name)) db.createObjectStore(name, { keyPath: 'id' })
      })
    }
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
  return databasePromise
}

async function transaction(storeName, mode, action) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, mode)
    const store = tx.objectStore(storeName)
    const request = action(store)
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
}

export async function getAll(storeName) {
  const db = await openDatabase()
  return new Promise((resolve, reject) => {
    const request = db.transaction(storeName, 'readonly').objectStore(storeName).getAll()
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error)
  })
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

export async function clearStore(storeName) {
  return transaction(storeName, 'readwrite', (store) => store.clear())
}

export async function initializeLocalData(samplePracticals, sampleRecords) {
  const settings = await getAll('settings')
  const resetMarker = settings.find((item) => item.id === 'schema-reset')
  if (resetMarker?.version === 'cleanup-v2') return

  await clearStore('practicals')
  await clearStore('downloads')
  await clearStore('records')
  await clearStore('syncQueue')
  await clearStore('settings')

  await Promise.all(samplePracticals.map((item) => putOne('practicals', item)))
  await Promise.all(sampleRecords.map((item) => putOne('records', item)))
  await putOne('settings', { id: 'schema-reset', version: 'cleanup-v2' })
}
