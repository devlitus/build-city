import { comprobarDormir, mirandoACaja, mirandoALaCama, type EstadoJuego } from '../core'

/**
 * Qué hace la tecla **E** ahora (pura): abrir o cerrar la caja de envío junto a una caja
 * terminada, dormir mirando a la cama o la puerta del hogar y, en cualquier otro caso, usar la
 * herramienta.
 */
export type AccionE =
  | { readonly tipo: 'abrir-caja' }
  | { readonly tipo: 'cerrar-caja' }
  | { readonly tipo: 'dormir' }
  | { readonly tipo: 'herramienta' }

/**
 * Decide la acción de E, con prioridad caja > dormir > herramienta. Abre la caja solo si la
 * casilla de enfrente es de una caja terminada; con el panel abierto, E lo cierra. Duerme solo si
 * la casilla de enfrente es la cama o la puerta del hogar y `comprobarDormir` lo acepta (así E
 * sigue valiendo para los cultivos de junto a la casa). Fuera del Modo Vida siempre es la
 * herramienta (el comando la rechazará como siempre).
 */
export function accionDeE(estado: EstadoJuego, cajaAbierta = false): AccionE {
  if (cajaAbierta) return { tipo: 'cerrar-caja' }
  if (estado.modo !== 'vida') return { tipo: 'herramienta' }
  if (mirandoACaja(estado)) return { tipo: 'abrir-caja' }
  if (mirandoALaCama(estado) && comprobarDormir(estado) === undefined) return { tipo: 'dormir' }
  return { tipo: 'herramienta' }
}
