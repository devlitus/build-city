import { CONFIG_CULTIVOS } from './datos/cultivos'
import { CULTIVOS } from './datos/claves'
import { defEdificio, edificiosValidos, huellaDe, rotacionDe } from './edificios'
import type { EstadoJuego } from './estado'
import { casillaDeEnfrente } from './personaje'
import {
  anadirObjeto,
  capacidadInventario,
  defObjeto,
  esObjeto,
  inventarioValido,
  quitarObjeto,
  type Inventario,
  type ObjetoId,
  type Ranura,
} from './inventario'

/*
 * Caja de envío (M8-T01). Lo depositado en la caja se vende al cambiar de día (dormir o
 * desmayo) al `precioBase` del cultivo que da ese producto (`data/cultivos.json`). La caja es
 * global: sirve cualquier caja de envío terminada. Sin calidad en la Fase 1.
 */

/**
 * Lo depositado: como mucho una ranura por objeto, en orden de depósito, con cantidades enteras
 * seguras > 0 (no hay pila máxima: el límite lo pone el inventario de donde sale).
 */
export type Caja = readonly Ranura[]

/** Un renglón de la venta: lo vendido de un objeto, su precio unitario y lo cobrado. */
export interface LineaVenta {
  readonly objeto: ObjetoId
  readonly cantidad: number
  readonly precio: number
  readonly subtotal: number
}

/** Hecho: se cobró lo de la caja al empezar el día. */
export interface EventoVentaCobrada {
  readonly tipo: 'venta-cobrada'
  readonly total: number
  readonly lineas: readonly LineaVenta[]
}

/** Hecho: se depositó (o retiró) `cantidad` de `objeto` en la caja. */
export interface EventoCaja {
  readonly tipo: 'caja-depositada' | 'caja-retirada'
  readonly objeto: ObjetoId
  readonly cantidad: number
}

/** Motivos por los que `DepositarEnCaja` y `RetirarDeCaja` se rechazan. */
export type ErrorCaja =
  | 'parametro-invalido'
  | 'estado-invalido'
  | 'solo-en-vida'
  /** El personaje no está junto a una caja de envío terminada. */
  | 'lejos-de-la-caja'
  /** El objeto no es un producto con precio (semillas y plantones no se venden). */
  | 'no-es-producto'
  /** No hay tanta cantidad en el inventario (depositar) o en la caja (retirar). */
  | 'sin-objetos'
  /** Retirar: los objetos no caben en el inventario. */
  | 'inventario-lleno'
  /** La cantidad desbordaría un entero seguro. */
  | 'limite-de-recursos'

/** La caja del estado; un estado sin el campo (guardados anteriores) la tiene vacía. */
export function cajaDe(estado: Pick<EstadoJuego, 'caja'>): Caja {
  return estado.caja ?? []
}

/**
 * Precio base de venta de un producto: el `precioBase` del cultivo cuya cosecha lo da, o
 * `undefined` si el objeto no es un producto vendible.
 */
export function precioDe(objeto: unknown): number | undefined {
  if (!esObjeto(objeto) || defObjeto(objeto)?.categoria !== 'producto') return undefined
  for (const c of CULTIVOS) {
    const def = CONFIG_CULTIVOS.cultivos[c]
    if (def.cosecha.producto === objeto) return def.precioBase
  }
  return undefined
}

/** ¿La caja cumple los invariantes? (un guardado manipulado podría no hacerlo) */
export function cajaValida(caja: unknown): caja is Caja {
  if (!Array.isArray(caja)) return false
  const vistos = new Set<string>()
  for (const r of caja as unknown[]) {
    if (typeof r !== 'object' || r === null) return false
    const { objeto, cantidad } = r as Record<string, unknown>
    if (precioDe(objeto) === undefined) return false
    if (typeof cantidad !== 'number' || !Number.isSafeInteger(cantidad) || cantidad < 1) {
      return false
    }
    if (vistos.has(objeto as string)) return false
    vistos.add(objeto as string)
  }
  return true
}

/** Renglones de venta de una caja, en el orden de depósito. */
export function lineasDeVenta(caja: Caja): readonly LineaVenta[] {
  const lineas: LineaVenta[] = []
  for (const r of caja) {
    const precio = precioDe(r.objeto)
    if (precio === undefined) continue
    lineas.push({ objeto: r.objeto, cantidad: r.cantidad, precio, subtotal: r.cantidad * precio })
  }
  return lineas
}

/** Total previsto de la caja: suma de cantidad × precio (la interfaz lo muestra antes de cobrar). */
export function totalCaja(caja: Caja): number {
  return lineasDeVenta(caja).reduce((a, l) => a + l.subtotal, 0)
}

/** Distancia Chebyshev (en casillas) de una casilla a una huella rectangular. */
function distanciaAHuella(
  px: number,
  py: number,
  h: { x0: number; y0: number; x1: number; y1: number },
): number {
  return Math.max(h.x0 - px, 0, px - h.x1, h.y0 - py, 0, py - h.y1)
}

/** ¿Está el personaje a Chebyshev <= 1 de la huella de una caja de envío terminada? */
export function juntoACaja(estado: Pick<EstadoJuego, 'personaje' | 'edificios'>): boolean {
  const px = Math.floor(estado.personaje.x)
  const py = Math.floor(estado.personaje.y)
  if (!Number.isFinite(px) || !Number.isFinite(py) || !Array.isArray(estado.edificios)) return false
  for (const e of estado.edificios) {
    if (e.tipo !== 'caja-envio' || e.obra !== null) continue
    const def = defEdificio(e.tipo)
    if (!def) continue
    if (distanciaAHuella(px, py, huellaDe(def, e.x, e.y, rotacionDe(e))) <= 1) return true
  }
  return false
}

/** ¿Cae la casilla de enfrente del personaje en la huella de una caja de envío terminada? */
export function mirandoACaja(estado: Pick<EstadoJuego, 'personaje' | 'edificios'>): boolean {
  const p = estado.personaje
  if (!Number.isFinite(p.x) || !Number.isFinite(p.y) || !Array.isArray(estado.edificios)) {
    return false
  }
  const c = casillaDeEnfrente(p)
  for (const e of estado.edificios) {
    if (e.tipo !== 'caja-envio' || e.obra !== null) continue
    const def = defEdificio(e.tipo)
    if (!def) continue
    const h = huellaDe(def, e.x, e.y, rotacionDe(e))
    if (c.x >= h.x0 && c.x <= h.x1 && c.y >= h.y0 && c.y <= h.y1) return true
  }
  return false
}

/** Comprobaciones comunes de depositar y retirar (parámetros, modo, estado, cercanía). */
function comprobarCaja(
  estado: EstadoJuego,
  objeto: unknown,
  cantidad: unknown,
): ErrorCaja | undefined {
  if (typeof cantidad !== 'number' || !Number.isSafeInteger(cantidad) || cantidad < 1) {
    return 'parametro-invalido'
  }
  if (!esObjeto(objeto)) return 'parametro-invalido'
  if (estado.modo !== 'vida') return 'solo-en-vida'
  const p = estado.personaje
  if (
    !Number.isFinite(p.x) ||
    !Number.isFinite(p.y) ||
    !edificiosValidos(estado.edificios) ||
    !inventarioValido(estado.inventario) ||
    !cajaValida(cajaDe(estado))
  ) {
    return 'estado-invalido'
  }
  if (!juntoACaja(estado)) return 'lejos-de-la-caja'
  if (precioDe(objeto) === undefined) return 'no-es-producto'
  return undefined
}

/** Resultado de depositar o retirar. */
export type ResultadoCaja =
  | { readonly ok: true; readonly estado: EstadoJuego; readonly eventos: readonly EventoCaja[] }
  | { readonly ok: false; readonly error: ErrorCaja }

/** `DepositarEnCaja`: pasa `cantidad` de `objeto` del inventario a la caja. Todo o nada. */
export function depositarEnCaja(
  estado: EstadoJuego,
  objeto: unknown,
  cantidad: unknown,
): ResultadoCaja {
  const error = comprobarCaja(estado, objeto, cantidad)
  if (error) return { ok: false, error }
  const o = objeto as ObjetoId
  const n = cantidad as number
  const inventario = quitarObjeto(estado.inventario, o, n)
  if (!inventario) return { ok: false, error: 'sin-objetos' }
  const caja = cajaDe(estado)
  const antes = caja.find((r) => r.objeto === o)?.cantidad ?? 0
  if (!Number.isSafeInteger(antes + n)) return { ok: false, error: 'limite-de-recursos' }
  const nueva: Caja =
    antes > 0
      ? caja.map((r) => (r.objeto === o ? { objeto: o, cantidad: antes + n } : r))
      : [...caja, { objeto: o, cantidad: n }]
  return {
    ok: true,
    estado: { ...estado, inventario, caja: nueva },
    eventos: [{ tipo: 'caja-depositada', objeto: o, cantidad: n }],
  }
}

/** `RetirarDeCaja`: devuelve `cantidad` de `objeto` de la caja al inventario. Todo o nada. */
export function retirarDeCaja(
  estado: EstadoJuego,
  objeto: unknown,
  cantidad: unknown,
): ResultadoCaja {
  const error = comprobarCaja(estado, objeto, cantidad)
  if (error) return { ok: false, error }
  const o = objeto as ObjetoId
  const n = cantidad as number
  const caja = cajaDe(estado)
  const antes = caja.find((r) => r.objeto === o)?.cantidad ?? 0
  if (antes < n) return { ok: false, error: 'sin-objetos' }
  const inventario: Inventario | undefined = anadirObjeto(
    estado.inventario,
    o,
    n,
    capacidadInventario(estado.edificios),
  )
  if (!inventario) return { ok: false, error: 'inventario-lleno' }
  const nueva: Caja = caja
    .map((r) => (r.objeto === o ? { objeto: o, cantidad: r.cantidad - n } : r))
    .filter((r) => r.cantidad > 0)
  return {
    ok: true,
    estado: { ...estado, inventario, caja: nueva },
    eventos: [{ tipo: 'caja-retirada', objeto: o, cantidad: n }],
  }
}

/**
 * Cobra todo lo de la caja y la vacía. Se llama al cambiar de día (`empezarDiaSiguiente`).
 * Con la caja vacía devuelve el mismo estado y ningún evento. Si la caja no es válida o el
 * dinero desbordaría un entero seguro, no vende (la caja se conserva).
 */
export function cobrarVenta(estado: EstadoJuego): {
  readonly estado: EstadoJuego
  readonly eventos: readonly EventoVentaCobrada[]
} {
  const caja = cajaDe(estado)
  if (caja.length === 0 || !cajaValida(caja)) return { estado, eventos: [] }
  const lineas = lineasDeVenta(caja)
  const total = lineas.reduce((a, l) => a + l.subtotal, 0)
  if (!Number.isSafeInteger(total) || !Number.isSafeInteger(estado.dinero + total)) {
    return { estado, eventos: [] }
  }
  return {
    estado: { ...estado, dinero: estado.dinero + total, caja: [] },
    eventos: [{ tipo: 'venta-cobrada', total, lineas }],
  }
}
