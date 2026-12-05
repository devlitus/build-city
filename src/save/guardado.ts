import { VERSION_FORMATO, type EstadoJuego } from '../core'
import type { AlmacenPartidas } from './almacen'
import { ErrorGuardado, leerDocumento, serializarDocumento, type Documento } from './documento'
import { migrar } from './migraciones'

/** Las tres copias rotativas: cada guardado pisa la más antigua. */
export const RANURAS: readonly string[] = ['partida-1', 'partida-2', 'partida-3']

export interface ResultadoCarga {
  readonly estado: EstadoJuego
  /** Copias con contenido que no pasaron la comprobación y se ignoraron. */
  readonly copiasCorruptas: number
  /** Ranura de la que salió el estado. */
  readonly ranura: string
}

export interface Guardado {
  /** Guarda en la ranura más antigua (o la primera vacía o corrupta). */
  guardar(estado: EstadoJuego): Promise<void>
  /** ¿Hay alguna copia (aunque pueda estar corrupta)? Para el botón Continuar del título. */
  hayPartida(): Promise<boolean>
  /** Carga la copia válida más reciente; lanza `ErrorGuardado` si no hay o no se puede leer. */
  cargarPartida(): Promise<ResultadoCarga>
}

interface Copia {
  readonly ranura: string
  /** `undefined` = ranura vacía; `null` = con contenido corrupto. */
  readonly documento: Documento | null | undefined
}

async function leerCopias(almacen: AlmacenPartidas): Promise<Copia[]> {
  return Promise.all(
    RANURAS.map(async (ranura): Promise<Copia> => {
      const texto = await almacen.cargar(ranura)
      if (texto === undefined) return { ranura, documento: undefined }
      const lectura = leerDocumento(texto)
      return { ranura, documento: lectura.tipo === 'ok' ? lectura.documento : null }
    }),
  )
}

/** `ahora` se inyecta para que el orden de las copias sea determinista en los tests. */
export function crearGuardado(almacen: AlmacenPartidas, ahora: () => number): Guardado {
  return {
    async guardar(estado) {
      const copias = await leerCopias(almacen)
      let maximo = -Infinity
      for (const c of copias) {
        if (c.documento) maximo = Math.max(maximo, c.documento.guardadoEn)
      }
      // Vacía primero, luego corrupta, luego la más antigua.
      const prioridad = (c: Copia): number =>
        c.documento === undefined
          ? -Infinity
          : c.documento === null
            ? -Number.MAX_VALUE
            : c.documento.guardadoEn
      const destino = copias.reduce((a, b) => (prioridad(b) < prioridad(a) ? b : a))
      const marca = Math.max(ahora(), maximo + 1)
      await almacen.guardar(destino.ranura, serializarDocumento(estado, marca))
    },

    async hayPartida() {
      const ids = await almacen.listar()
      return ids.some((id) => RANURAS.includes(id))
    },

    async cargarPartida() {
      const copias = await leerCopias(almacen)
      const conContenido = copias.filter((c) => c.documento !== undefined)
      if (conContenido.length === 0) {
        throw new ErrorGuardado('sin-partida', 'No hay ninguna partida guardada.')
      }
      const intactas = copias
        .filter((c): c is Copia & { documento: Documento } => !!c.documento)
        .sort((a, b) => b.documento.guardadoEn - a.documento.guardadoEn)
      const copiasCorruptas = conContenido.length - intactas.length
      const mejor = intactas[0]
      if (mejor === undefined) {
        throw new ErrorGuardado('todas-corruptas', 'Todas las copias de la partida están dañadas.')
      }
      const estado = migrar(mejor.documento.estado, mejor.documento.version)
      if (estado['versionFormato'] !== VERSION_FORMATO) {
        throw new ErrorGuardado(
          'estado-invalido',
          'La partida guardada no tiene un formato válido.',
        )
      }
      return { estado: estado as unknown as EstadoJuego, copiasCorruptas, ranura: mejor.ranura }
    },
  }
}
