import type { EstadoJuego } from '../core'

/** Marca del documento: distingue nuestras copias de cualquier otro JSON. */
export const FORMATO_DOCUMENTO = 'raices3d-partida'

/**
 * Versión del documento guardado (no es `EstadoJuego.versionFormato`). Cada cambio del formato
 * del estado que afecte a lo guardado sube este número y añade su migración `n → n+1` en
 * `migraciones.ts`.
 * v1: estado tal cual, con los campos opcionales posiblemente ausentes (plantilla de migración).
 * v2: el estado trae siempre `pausarEnPlano`, `nivelRegadera`, `caminos` y `vallas`.
 */
export const VERSION_DOCUMENTO = 2

/**
 * Versión de `EstadoJuego.versionFormato` que tiene el estado de cada versión del documento.
 * Las migraciones dejan el estado en el formato de su destino; al subir cualquiera de las dos
 * versiones hay que añadir aquí la fila.
 */
export const FORMATO_POR_DOCUMENTO: Readonly<Record<number, number>> = { 1: 11, 2: 12 }

export interface Documento {
  readonly formato: string
  readonly version: number
  /** Marca de orden de la copia (milisegundos; estrictamente creciente entre copias). */
  readonly guardadoEn: number
  /** Suma de control del estado serializado (`sumaDe`). */
  readonly suma: string
  readonly estado: unknown
}

export type CodigoErrorGuardado =
  | 'sin-partida'
  | 'todas-corruptas'
  | 'version-desconocida'
  | 'migracion-ausente'
  | 'estado-invalido'

/** Error claro y con código para que la interfaz pueda decidir qué decir. */
export class ErrorGuardado extends Error {
  readonly codigo: CodigoErrorGuardado
  constructor(codigo: CodigoErrorGuardado, mensaje: string) {
    super(mensaje)
    this.name = 'ErrorGuardado'
    this.codigo = codigo
  }
}

/** Suma de control FNV-1a de 32 bits (detecta corrupción accidental, no manipulación). */
export function sumaDe(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i++) {
    h ^= texto.charCodeAt(i)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return h.toString(16).padStart(8, '0')
}

/** Texto del documento listo para guardar. */
export function serializarDocumento(estado: EstadoJuego, guardadoEn: number): string {
  const doc: Documento = {
    formato: FORMATO_DOCUMENTO,
    version: VERSION_DOCUMENTO,
    guardadoEn,
    suma: sumaDe(JSON.stringify(estado)),
    estado,
  }
  return JSON.stringify(doc)
}

export type Lectura =
  { readonly tipo: 'ok'; readonly documento: Documento } | { readonly tipo: 'corrupta' }

/** Parsea y comprueba forma y suma de control. No mira la versión (eso es cosa de las migraciones). */
export function leerDocumento(texto: string | undefined): Lectura {
  if (texto === undefined) return { tipo: 'corrupta' }
  let bruto: unknown
  try {
    bruto = JSON.parse(texto)
  } catch {
    return { tipo: 'corrupta' }
  }
  if (typeof bruto !== 'object' || bruto === null) return { tipo: 'corrupta' }
  const d = bruto as Record<string, unknown>
  if (
    d['formato'] !== FORMATO_DOCUMENTO ||
    typeof d['version'] !== 'number' ||
    typeof d['guardadoEn'] !== 'number' ||
    !Number.isFinite(d['guardadoEn']) ||
    typeof d['suma'] !== 'string' ||
    typeof d['estado'] !== 'object' ||
    d['estado'] === null
  ) {
    return { tipo: 'corrupta' }
  }
  if (sumaDe(JSON.stringify(d['estado'])) !== d['suma']) return { tipo: 'corrupta' }
  return {
    tipo: 'ok',
    documento: {
      formato: d['formato'],
      version: d['version'],
      guardadoEn: d['guardadoEn'],
      suma: d['suma'],
      estado: d['estado'],
    },
  }
}
