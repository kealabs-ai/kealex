// Armazenamento local PROVISÓRIO de documentos da Análise de Documentos (somente navegador, sem backend).
// Todo acesso ao IndexedDB fica neste módulo. Para migrar para um storage no backend, substitua
// estas funções mantendo as mesmas assinaturas; a tela não conhece o mecanismo de persistência.

export interface LocalDocumentMeta {
  id: string
  name: string
  extension: string
  mimeType: string
  size: number
  uploadedAt: string
}

const DB_NAME = 'kealex-analise-documentos-local'
const DB_VERSION = 1
const META_STORE = 'documentos'
const CONTENT_STORE = 'conteudos'

const GENERIC_STORAGE_ERROR = 'Não foi possível acessar o armazenamento local do navegador.'

let dbPromise: Promise<IDBDatabase> | null = null

function getExtension(fileName: string): string {
  const dot = fileName.lastIndexOf('.')
  return dot >= 0 ? fileName.slice(dot + 1).toLowerCase() : ''
}

function openDatabase(): Promise<IDBDatabase> {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === 'undefined') {
        reject(new Error('Este navegador não oferece armazenamento local (IndexedDB).'))
        return
      }
      const request = indexedDB.open(DB_NAME, DB_VERSION)
      request.onupgradeneeded = () => {
        const db = request.result
        if (!db.objectStoreNames.contains(META_STORE)) db.createObjectStore(META_STORE, { keyPath: 'id' })
        if (!db.objectStoreNames.contains(CONTENT_STORE)) db.createObjectStore(CONTENT_STORE, { keyPath: 'id' })
      }
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => {
        dbPromise = null
        reject(request.error ?? new Error(GENERIC_STORAGE_ERROR))
      }
    })
  }
  return dbPromise
}

function requestToPromise<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(request.error ?? new Error(GENERIC_STORAGE_ERROR))
  })
}

function transactionToPromise(transaction: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    transaction.oncomplete = () => resolve()
    transaction.onerror = () => reject(transaction.error ?? new Error(GENERIC_STORAGE_ERROR))
    transaction.onabort = () => reject(transaction.error ?? new Error(GENERIC_STORAGE_ERROR))
  })
}

function toStorageError(error: unknown): Error {
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return new Error('O armazenamento local do navegador está cheio. Remova documentos e tente novamente.')
  }
  return error instanceof Error ? error : new Error(GENERIC_STORAGE_ERROR)
}

function newId(): string {
  return typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`
}

/** Lista os metadados (sem conteúdo), do mais recente para o mais antigo. */
export async function listLocalDocuments(): Promise<LocalDocumentMeta[]> {
  const db = await openDatabase()
  const transaction = db.transaction(META_STORE, 'readonly')
  const items = await requestToPromise(transaction.objectStore(META_STORE).getAll() as IDBRequest<LocalDocumentMeta[]>)
  return [...items].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))
}

/** Persiste o arquivo (conteúdo no IndexedDB) e devolve os metadados gravados. */
export async function saveLocalDocument(file: File): Promise<LocalDocumentMeta> {
  try {
    const db = await openDatabase()
    const meta: LocalDocumentMeta = {
      id: newId(),
      name: file.name,
      extension: getExtension(file.name),
      mimeType: file.type,
      size: file.size,
      uploadedAt: new Date().toISOString(),
    }
    const transaction = db.transaction([META_STORE, CONTENT_STORE], 'readwrite')
    transaction.objectStore(META_STORE).put(meta)
    transaction.objectStore(CONTENT_STORE).put({ id: meta.id, file })
    await transactionToPromise(transaction)
    return meta
  } catch (error) {
    throw toStorageError(error)
  }
}

/** Recupera o arquivo original armazenado, ou null se ele não existir mais. */
export async function getLocalDocumentFile(id: string): Promise<File | null> {
  const db = await openDatabase()
  const transaction = db.transaction(CONTENT_STORE, 'readonly')
  const record = await requestToPromise(transaction.objectStore(CONTENT_STORE).get(id) as IDBRequest<{ id: string; file: File } | undefined>)
  return record?.file ?? null
}

/** Remove um documento (metadados e conteúdo). */
export async function removeLocalDocument(id: string): Promise<void> {
  const db = await openDatabase()
  const transaction = db.transaction([META_STORE, CONTENT_STORE], 'readwrite')
  transaction.objectStore(META_STORE).delete(id)
  transaction.objectStore(CONTENT_STORE).delete(id)
  await transactionToPromise(transaction)
}

/** Remove todos os documentos armazenados localmente. */
export async function clearLocalDocuments(): Promise<void> {
  const db = await openDatabase()
  const transaction = db.transaction([META_STORE, CONTENT_STORE], 'readwrite')
  transaction.objectStore(META_STORE).clear()
  transaction.objectStore(CONTENT_STORE).clear()
  await transactionToPromise(transaction)
}
