import type { AlmacenPartidas } from './almacen'

/** Almacén en memoria: para los tests y como sustituto cuando no hay IndexedDB. */
export class AlmacenMemoria implements AlmacenPartidas {
  readonly datos = new Map<string, string>()

  listar(): Promise<string[]> {
    return Promise.resolve([...this.datos.keys()])
  }

  cargar(id: string): Promise<string | undefined> {
    return Promise.resolve(this.datos.get(id))
  }

  guardar(id: string, contenido: string): Promise<void> {
    this.datos.set(id, contenido)
    return Promise.resolve()
  }

  borrar(id: string): Promise<void> {
    this.datos.delete(id)
    return Promise.resolve()
  }
}
