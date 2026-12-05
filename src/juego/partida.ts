import type { EstadoJuego } from '../core'
import { crearGuardado, type Guardado } from '../save/guardado'
import { crearAlmacenIndexedDb } from '../save/indexeddb'
import { avisoDeCarga, avisoGuardado, type AvisoGuardadoActual } from './aviso-guardado'

let guardadoReal: Guardado | undefined

/** El guardado del navegador (IndexedDB), creado la primera vez que se pide. */
export function guardadoDelNavegador(): Guardado {
  guardadoReal ??= crearGuardado(crearAlmacenIndexedDb(), () => Date.now())
  return guardadoReal
}

/** ¿Hay partida guardada? Para habilitar «Continuar» en el título (se conecta en M8-T04). */
export async function hayPartida(guardado: Guardado = guardadoDelNavegador()): Promise<boolean> {
  try {
    return await guardado.hayPartida()
  } catch {
    return false
  }
}

/**
 * Carga la partida guardada más reciente e intacta y avisa en el HUD si había copias dañadas.
 * Lanza `ErrorGuardado` si no hay partida o no se puede leer.
 */
export async function cargarPartida(
  guardado: Guardado = guardadoDelNavegador(),
  publicar: (aviso: AvisoGuardadoActual) => void = (a) => avisoGuardado.publicar(a),
): Promise<EstadoJuego> {
  const r = await guardado.cargarPartida()
  const aviso = avisoDeCarga(r.copiasCorruptas)
  if (aviso !== undefined) publicar(aviso)
  return r.estado
}
