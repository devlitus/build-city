import type { EstadoJuego } from '../core'
import {
  FORMATO_DOCUMENTO,
  leerDocumento,
  serializarDocumento,
  VERSION_DOCUMENTO,
} from './documento'
import type { Guardado } from './guardado'
import { estadoDeDocumento } from './validacion'

/** Tamaño máximo de un archivo importado (caracteres): una partida real ocupa mucho menos. */
export const MAX_CARACTERES_ARCHIVO = 5 * 1024 * 1024

/** Por qué se rechaza un archivo (la interfaz lo traduce con `archivo.motivo.<código>`). */
export const MOTIVOS_RECHAZO = [
  'demasiado-grande',
  'json-roto',
  'formato-ajeno',
  'danado',
  'version-futura',
  'estado-invalido',
] as const

export type MotivoRechazo = (typeof MOTIVOS_RECHAZO)[number]

export interface ResumenPartida {
  readonly dia: number
  readonly dinero: number
}

export type ResultadoImportacion =
  | { readonly tipo: 'ok'; readonly estado: EstadoJuego; readonly resumen: ResumenPartida }
  | { readonly tipo: 'rechazado'; readonly motivo: MotivoRechazo }

/** Nombre del archivo exportado, con el día de la partida. */
export function nombreArchivo(estado: Pick<EstadoJuego, 'dia'>): string {
  return `raices3d-dia-${estado.dia}.json`
}

/** Contenido del archivo a descargar: el mismo documento (formato y suma) que el guardado. */
export function exportarPartida(estado: EstadoJuego, ahora: number): string {
  return serializarDocumento(estado, ahora)
}

const rechazo = (motivo: MotivoRechazo): ResultadoImportacion => ({ tipo: 'rechazado', motivo })

/**
 * Valida un archivo con la misma lógica que la carga (forma, suma, migraciones y versión del
 * estado). Es pura: no toca el guardado. Nunca lanza.
 */
export function importarPartida(texto: string): ResultadoImportacion {
  if (texto.length > MAX_CARACTERES_ARCHIVO) return rechazo('demasiado-grande')
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return rechazo('json-roto')
  }
  if (
    typeof bruto !== 'object' ||
    bruto === null ||
    (bruto as Record<string, unknown>)['formato'] !== FORMATO_DOCUMENTO
  ) {
    return rechazo('formato-ajeno')
  }
  const lectura = leerDocumento(texto)
  if (lectura.tipo !== 'ok') return rechazo('danado')
  if (lectura.documento.version > VERSION_DOCUMENTO) return rechazo('version-futura')
  let estado: EstadoJuego
  try {
    estado = estadoDeDocumento(lectura.documento)
  } catch {
    // Versión inferior a 1, estado que no es objeto, migración ausente o campos inválidos.
    return rechazo('estado-invalido')
  }
  return { tipo: 'ok', estado, resumen: { dia: estado.dia, dinero: estado.dinero } }
}

/**
 * Importa y, solo si el archivo es válido, lo guarda como la partida actual. Un rechazo no escribe
 * nada en el guardado.
 */
export async function guardarImportada(
  guardado: Guardado,
  texto: string,
): Promise<ResultadoImportacion> {
  const r = importarPartida(texto)
  if (r.tipo === 'ok') await guardado.guardar(r.estado)
  return r
}
