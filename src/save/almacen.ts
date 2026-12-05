/**
 * Interfaz única de almacenamiento de copias de partida (ADR 0001). Adaptada de Raíces: aquí el
 * almacén solo guarda texto por ranura; el formato, la suma de control y la rotación viven en
 * `guardado.ts`. Implementaciones: `indexeddb.ts` (navegador) y `memoria.ts` (tests).
 */
export interface AlmacenPartidas {
  /** Ids de las ranuras que tienen contenido. */
  listar(): Promise<string[]>
  /** Contenido de la ranura, o `undefined` si está vacía. */
  cargar(id: string): Promise<string | undefined>
  guardar(id: string, contenido: string): Promise<void>
  borrar(id: string): Promise<void>
}
