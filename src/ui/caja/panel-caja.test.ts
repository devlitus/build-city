import { describe, expect, it } from 'vitest'
import { accionDeE } from '../../juego/accion-e'
import { crearCanalPanelCaja } from '../../juego/panel-caja'
import { instalarAccionE } from '../../juego/entrada'
import { avisoContextual } from '../hud/aviso-contextual'
import { crearEstadoInicial, precioDe, type EstadoJuego } from '../../core'
import { datosPanelCaja } from './panel-caja'

describe('datosPanelCaja', () => {
  it('suma las ranuras de cada producto y deja fuera semillas y plantones', () => {
    const d = datosPanelCaja({
      inventario: [
        { objeto: 'patata', cantidad: 99 },
        { objeto: 'semilla-rabano', cantidad: 4 },
        { objeto: 'fresa', cantidad: 2 },
        { objeto: 'patata', cantidad: 5 },
        { objeto: 'planton', cantidad: 1 },
      ],
    })
    expect(d.enMano.map((p) => [p.objeto, p.cantidad])).toEqual([
      ['patata', 104],
      ['fresa', 2],
    ])
    expect(d.enMano[0]?.precio).toBe(precioDe('patata'))
  })

  it('el total previsto es la suma de los subtotales de lo depositado', () => {
    const d = datosPanelCaja({
      inventario: [],
      caja: [
        { objeto: 'patata', cantidad: 3 },
        { objeto: 'fresa', cantidad: 2 },
      ],
    })
    const esperado = 3 * (precioDe('patata') ?? 0) + 2 * (precioDe('fresa') ?? 0)
    expect(d.total).toBe(esperado)
    expect(d.depositado.reduce((a, l) => a + l.subtotal, 0)).toBe(esperado)
  })

  it('sin caja en el estado, no hay nada depositado', () => {
    expect(datosPanelCaja({ inventario: [] })).toEqual({ enMano: [], depositado: [], total: 0 })
  })
})

describe('E junto a la caja', () => {
  const base = crearEstadoInicial({ semilla: 1 })
  const ap = base.aparicion
  const conCaja = (obra: EstadoJuego['edificios'][number]['obra'] = null): EstadoJuego => ({
    ...base,
    obstaculos: [],
    edificios: [{ id: 1, tipo: 'caja-envio', x: Math.floor(ap.x) + 2, y: Math.floor(ap.y), obra }],
    personaje: { x: Math.floor(ap.x) + 1.5, y: Math.floor(ap.y) + 0.5, orientacion: 'sur' },
  })

  it('abre el panel junto a una caja terminada y usa la herramienta en otro caso', () => {
    expect(accionDeE(conCaja())).toEqual({ tipo: 'abrir-caja' })
    expect(accionDeE(conCaja({ diaInicio: 1, diaFin: 2 }))).toEqual({ tipo: 'herramienta' })
    expect(accionDeE(base)).toEqual({ tipo: 'herramienta' })
    expect(accionDeE({ ...conCaja(), modo: 'plano' })).toEqual({ tipo: 'herramienta' })
    const lejos = { ...conCaja(), personaje: { x: 5.5, y: 5.5, orientacion: 'sur' as const } }
    expect(accionDeE(lejos)).toEqual({ tipo: 'herramienta' })
  })

  it('con el panel abierto, E lo cierra', () => {
    expect(accionDeE(conCaja(), true)).toEqual({ tipo: 'cerrar-caja' })
  })

  it('el aviso contextual anuncia la caja', () => {
    expect(avisoContextual(conCaja())).toBe('E — Caja de envío')
  })

  it('la tecla E abre y cierra el canal, Esc lo cierra y se suelta el ratón', () => {
    const e = conCaja()
    const oyentes = new Map<string, (ev: KeyboardEvent) => void>()
    const ventana = {
      addEventListener: (t: string, f: (ev: KeyboardEvent) => void) => oyentes.set(t, f),
      removeEventListener: (t: string) => oyentes.delete(t),
    } as unknown as Pick<Window, 'addEventListener' | 'removeEventListener'>
    const canal = crearCanalPanelCaja()
    let liberado = 0
    instalarAccionE(
      { estado: e, suscribir: () => () => undefined },
      canal,
      () => (liberado += 1),
      ventana,
    )
    const tecla = (code: string) =>
      oyentes.get('keydown')?.({
        code,
        repeat: false,
        altKey: false,
        ctrlKey: false,
        metaKey: false,
        target: null,
        preventDefault: () => undefined,
      } as unknown as KeyboardEvent)
    tecla('KeyE')
    expect(canal.abierto).toBe(true)
    expect(liberado).toBe(1)
    tecla('KeyE')
    expect(canal.abierto).toBe(false)
    tecla('KeyE')
    tecla('Escape')
    expect(canal.abierto).toBe(false)
  })
})
