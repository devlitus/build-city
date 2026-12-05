import {
  cajaDe,
  lineasDeVenta,
  precioDe,
  totalCaja,
  type EstadoJuego,
  type LineaVenta,
} from '../../core'
import type { ObjetoId } from '../../core/inventario'

/** Producto vendible que lleva el jugador encima. */
export interface ProductoEnMano {
  readonly objeto: ObjetoId
  readonly cantidad: number
  readonly precio: number
}

/** Lo que muestra el panel de la caja de envío (puro, sin Preact). */
export interface DatosPanelCaja {
  /** Productos del inventario que se pueden depositar (suma de sus ranuras, en orden de aparición). */
  readonly enMano: readonly ProductoEnMano[]
  /** Lo depositado, con precio y subtotal. */
  readonly depositado: readonly LineaVenta[]
  /** Total previsto: lo que se cobrará al empezar el día. */
  readonly total: number
}

export function datosPanelCaja(estado: Pick<EstadoJuego, 'inventario' | 'caja'>): DatosPanelCaja {
  const sumas = new Map<ObjetoId, number>()
  for (const r of estado.inventario) {
    if (precioDe(r.objeto) === undefined) continue
    sumas.set(r.objeto, (sumas.get(r.objeto) ?? 0) + r.cantidad)
  }
  const enMano: ProductoEnMano[] = []
  for (const [objeto, cantidad] of sumas) {
    enMano.push({ objeto, cantidad, precio: precioDe(objeto) ?? 0 })
  }
  const caja = cajaDe(estado)
  return { enMano, depositado: lineasDeVenta(caja), total: totalCaja(caja) }
}
