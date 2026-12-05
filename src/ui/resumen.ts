import type { EventoJuego } from '../core'
import { formatearMonedas } from './hud/formato'
import { t } from './textos'

/** Una línea del resumen del día: su clase (para el estilo) y el texto ya traducido. */
export interface LineaResumen {
  readonly tipo: 'venta' | 'venta-linea' | 'obra' | 'listo' | 'marchita'
  readonly texto: string
}

/** Lo que se muestra al amanecer: si hubo desmayo y las líneas (vacías si la noche no trajo nada). */
export interface ResumenNoche {
  readonly desmayo: boolean
  readonly lineas: readonly LineaResumen[]
}

/** Cuenta cuántas veces aparece cada clave, conservando el orden de la primera aparición. */
function contar(claves: readonly string[]): [string, number][] {
  const cuenta = new Map<string, number>()
  for (const c of claves) cuenta.set(c, (cuenta.get(c) ?? 0) + 1)
  return [...cuenta]
}

/**
 * Agrupa los eventos del cambio de día (`dormido` o `desmayo` y los que trae) en las líneas del
 * resumen (pura): lo vendido con su total y renglones, las obras terminadas, los cultivos que
 * han madurado y las plantas marchitas, estos tres por tipo de edificio o de cultivo. No lee el
 * estado: el resumen sale solo de los eventos de esa noche.
 */
export function resumenNoche(eventos: readonly EventoJuego[]): ResumenNoche {
  const lineas: LineaResumen[] = []
  for (const e of eventos) {
    if (e.tipo !== 'venta-cobrada') continue
    lineas.push({ tipo: 'venta', texto: t('resumen.venta', { n: formatearMonedas(e.total) }) })
    for (const l of e.lineas) {
      lineas.push({
        tipo: 'venta-linea',
        texto: t('resumen.ventaLinea', {
          cantidad: l.cantidad,
          objeto: t(`objetos.${l.objeto}`),
          subtotal: formatearMonedas(l.subtotal),
        }),
      })
    }
  }
  const obras = eventos.flatMap((e) => (e.tipo === 'obra-terminada' ? [e.tipoEdificio] : []))
  for (const [tipo, n] of contar(obras)) {
    lineas.push({
      tipo: 'obra',
      texto: t('resumen.obra', { n, edificio: t(`catalogo.edificio.${tipo}`) }),
    })
  }
  const listos = eventos.flatMap((e) => (e.tipo === 'cultivo-listo' ? [e.cultivo] : []))
  for (const [cultivo, n] of contar(listos)) {
    lineas.push({
      tipo: 'listo',
      texto: t('resumen.listo', { n, cultivo: t(`cultivos.${cultivo}`) }),
    })
  }
  const marchitas = eventos.flatMap((e) => (e.tipo === 'planta-marchita' ? [e.cultivo] : []))
  for (const [cultivo, n] of contar(marchitas)) {
    lineas.push({
      tipo: 'marchita',
      texto: t('resumen.marchita', { n, cultivo: t(`cultivos.${cultivo}`) }),
    })
  }
  return { desmayo: eventos.some((e) => e.tipo === 'desmayo'), lineas }
}

/** ¿Trae la lista de eventos un cambio de día (dormir o desmayo), que abre el resumen? */
export function esCambioDeDia(eventos: readonly EventoJuego[]): boolean {
  return eventos.some((e) => e.tipo === 'dormido' || e.tipo === 'desmayo')
}
