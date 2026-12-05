import type { EstadoJuego } from '../core'
import {
  exportarPartida,
  importarPartida,
  MAX_CARACTERES_ARCHIVO,
  nombreArchivo,
  type ResultadoImportacion,
} from '../save/archivo'
import type { Guardado } from '../save/guardado'

/** Lo que la interfaz de Ajustes puede hacer con los archivos de partida. */
export interface ControlArchivo {
  /** Descarga la partida actual. Solo existe en partida (no en el título). */
  readonly exportar?: (() => void) | undefined
  /** Tamaño máximo (caracteres) que se acepta leer. */
  readonly maxCaracteres: number
  /** Valida el texto de un archivo con la misma lógica que la carga; no toca nada. */
  validar(texto: string): ResultadoImportacion
  /** Guarda el estado importado como partida actual y arranca con él. Lanza si no se puede guardar. */
  aplicar(estado: EstadoJuego): Promise<void>
}

export interface OpcionesControlArchivo {
  readonly guardado: Guardado
  /** Estado de la partida en curso; ausente en el título (entonces no hay exportar). */
  readonly estadoActual?: (() => EstadoJuego) | undefined
  readonly ahora: () => number
  readonly descargar: (nombre: string, texto: string) => void
  /** Qué hacer tras guardar lo importado (reiniciar la partida con él). */
  readonly alAplicar: (estado: EstadoJuego) => void
}

export function crearControlArchivo(o: OpcionesControlArchivo): ControlArchivo {
  const { estadoActual } = o
  return {
    exportar: estadoActual
      ? () => {
          const estado = estadoActual()
          o.descargar(nombreArchivo(estado), exportarPartida(estado, o.ahora()))
        }
      : undefined,
    maxCaracteres: MAX_CARACTERES_ARCHIVO,
    validar: importarPartida,
    async aplicar(estado) {
      await o.guardado.guardar(estado)
      o.alAplicar(estado)
    },
  }
}

/** Descarga un texto como archivo `.json` (DOM). */
export function descargarJson(nombre: string, texto: string): void {
  const url = URL.createObjectURL(new Blob([texto], { type: 'application/json' }))
  const enlace = document.createElement('a')
  enlace.href = url
  enlace.download = nombre
  document.body.appendChild(enlace)
  enlace.click()
  enlace.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** Marca (en `sessionStorage`) para continuar sin pasar por el título tras recargar al importar. */
export const CLAVE_CONTINUAR_AL_RECARGAR = 'raices3d.continuarAlRecargar'
