import { juntoACaja, type EstadoJuego } from '../core'

/**
 * Qué hace la tecla **E** ahora (pura). Hoy: abrir o cerrar la caja de envío junto a una caja
 * terminada y, en cualquier otro caso, usar la herramienta. M8-T02 añadirá «dormir» aquí.
 */
export type AccionE =
  | { readonly tipo: 'abrir-caja' }
  | { readonly tipo: 'cerrar-caja' }
  | { readonly tipo: 'herramienta' }

/**
 * Decide la acción de E. Con el panel de la caja abierto, E lo cierra. Fuera del Modo Vida
 * siempre es la herramienta (el comando la rechazará como siempre).
 */
export function accionDeE(
  estado: Pick<EstadoJuego, 'modo' | 'personaje' | 'edificios'>,
  cajaAbierta = false,
): AccionE {
  if (cajaAbierta) return { tipo: 'cerrar-caja' }
  if (estado.modo === 'vida' && juntoACaja(estado)) return { tipo: 'abrir-caja' }
  return { tipo: 'herramienta' }
}
