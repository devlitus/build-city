import type { EstadoJuego } from '../core'
import type { Notificacion } from '../juego/almacen'
import type { Guardado } from './guardado'

/** Lo que el autoguardado necesita del almacén del juego. */
export interface FuenteGuardable {
  readonly estado: EstadoJuego
  suscribir(suscriptor: (notificacion: Notificacion) => void): () => void
}

export interface Autoguardado {
  detener(): void
  /** Se resuelve cuando no queda ningún guardado pendiente ni en curso (para los tests). */
  inactivo(): Promise<void>
}

/** ¿Esta notificación es un cambio de día (dormir o desmayo)? */
export function esCambioDeDia(n: Notificacion): boolean {
  return n.ok && n.eventos.some((e) => e.tipo === 'dormido' || e.tipo === 'desmayo')
}

/**
 * Guarda tras cada cambio de día. Nunca bloquea: el estado es inmutable, así que basta con
 * recordar la referencia y dejar que la serialización y la escritura ocurran fuera del
 * despacho del comando (`programar`, por defecto el siguiente turno del navegador). Si llegan
 * varios cambios mientras se escribe, solo se guarda el último. Un fallo se comunica con
 * `alFallar`; no interrumpe el juego.
 */
export function instalarAutoguardado(
  fuente: FuenteGuardable,
  guardado: Guardado,
  alFallar: (error: unknown) => void,
  programar: (tarea: () => void) => void = (t) => void setTimeout(t, 0),
): Autoguardado {
  let pendiente: EstadoJuego | undefined
  let enMarcha: Promise<void> | undefined

  const vaciar = async (): Promise<void> => {
    try {
      while (pendiente !== undefined) {
        const estado = pendiente
        pendiente = undefined
        try {
          await guardado.guardar(estado)
        } catch (error) {
          alFallar(error)
        }
      }
    } finally {
      // Siempre se libera, aunque `alFallar` lance; sin await entre el último chequeo y esto.
      enMarcha = undefined
    }
  }

  const quitar = fuente.suscribir((n) => {
    if (!esCambioDeDia(n)) return
    pendiente = fuente.estado
    if (enMarcha !== undefined) return
    enMarcha = new Promise<void>((resolver) => {
      programar(() => {
        vaciar().then(resolver, resolver)
      })
    })
  })

  return {
    detener: quitar,
    inactivo: async () => {
      while (enMarcha !== undefined) await enMarcha
    },
  }
}
