import type { AlmacenPartidas } from './almacen'

const NOMBRE_BD = 'raices3d'
const NOMBRE_TIENDA = 'partidas'

/** Capa fina sobre IndexedDB: una tienda clave→texto, sin lógica de juego ni de formato. */
function abrir(): Promise<IDBDatabase> {
  return new Promise((resolver, rechazar) => {
    const peticion = indexedDB.open(NOMBRE_BD, 1)
    peticion.onupgradeneeded = () => peticion.result.createObjectStore(NOMBRE_TIENDA)
    peticion.onsuccess = () => resolver(peticion.result)
    peticion.onerror = () => rechazar(peticion.error ?? new Error('No se pudo abrir IndexedDB'))
  })
}

async function operar<T>(
  modo: IDBTransactionMode,
  accion: (tienda: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const bd = await abrir()
  try {
    return await new Promise<T>((resolver, rechazar) => {
      const transaccion = bd.transaction(NOMBRE_TIENDA, modo)
      const peticion = accion(transaccion.objectStore(NOMBRE_TIENDA))
      transaccion.oncomplete = () => resolver(peticion.result)
      transaccion.onerror = () => rechazar(transaccion.error ?? new Error('Fallo de IndexedDB'))
      transaccion.onabort = () => rechazar(transaccion.error ?? new Error('IndexedDB abortó'))
    })
  } finally {
    bd.close()
  }
}

export function crearAlmacenIndexedDb(): AlmacenPartidas {
  return {
    async listar() {
      const claves = await operar('readonly', (t) => t.getAllKeys())
      return claves.map(String)
    },
    async cargar(id) {
      const valor: unknown = await operar('readonly', (t) => t.get(id))
      return typeof valor === 'string' ? valor : undefined
    },
    async guardar(id, contenido) {
      await operar('readwrite', (t) => t.put(contenido, id))
    },
    async borrar(id) {
      await operar('readwrite', (t) => t.delete(id))
    },
  }
}
