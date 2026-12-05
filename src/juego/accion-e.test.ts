import { describe, expect, it } from 'vitest'
import { crearEstadoInicial, type EstadoJuego, type Orientacion } from '../core'
import { avisoContextual } from '../ui/hud/aviso-contextual'
import { t } from '../ui/textos'
import { accionDeE } from './accion-e'
import { instalarAccionE } from './entrada'
import { crearCanalPanelCaja } from './panel-caja'

const base = crearEstadoInicial({ semilla: 1 })
const ap = base.aparicion
/** Caja terminada (2×1) una casilla al este del personaje (lejos de la cama); él mira a `orientacion`. */
const conCaja = (
  orientacion: Orientacion = 'este',
  obra: EstadoJuego['edificios'][number]['obra'] = null,
): EstadoJuego => ({
  ...base,
  obstaculos: [],
  edificios: [{ id: 1, tipo: 'caja-envio', x: Math.floor(ap.x) + 12, y: Math.floor(ap.y), obra }],
  personaje: { x: Math.floor(ap.x) + 11.5, y: Math.floor(ap.y) + 0.5, orientacion },
})

describe('accionDeE', () => {
  it('mirando una caja terminada abre el panel', () => {
    expect(accionDeE(conCaja('este'))).toEqual({ tipo: 'abrir-caja' })
  })

  it('junto a la caja pero mirando otra casilla usa la herramienta (cultivos cercanos)', () => {
    for (const o of ['sur', 'norte', 'oeste'] as const) {
      expect(accionDeE(conCaja(o))).toEqual({ tipo: 'herramienta' })
    }
  })

  it('una caja en obra, el Modo Plano o estar lejos usan la herramienta', () => {
    expect(accionDeE(conCaja('este', { diaInicio: 1, diaFin: 2 }))).toEqual({ tipo: 'herramienta' })
    expect(accionDeE(base)).toEqual({ tipo: 'herramienta' })
    expect(accionDeE({ ...conCaja(), modo: 'plano' })).toEqual({ tipo: 'herramienta' })
    const lejos = { ...conCaja(), personaje: { x: 5.5, y: 5.5, orientacion: 'este' as const } }
    expect(accionDeE(lejos)).toEqual({ tipo: 'herramienta' })
  })

  it('con el panel abierto, E lo cierra', () => {
    expect(accionDeE(conCaja(), true)).toEqual({ tipo: 'cerrar-caja' })
  })
})

describe('aviso contextual de la caja', () => {
  it('mirando la caja anuncia la caja', () => {
    expect(avisoContextual(conCaja('este'))).toBe(t('aviso.cajaEnvio'))
  })

  it('junto a la caja mirando el suelo de cultivo, el aviso es el de la herramienta', () => {
    const e = { ...conCaja('sur'), herramienta: 'azada' as const }
    const aviso = avisoContextual(e)
    expect(aviso).not.toBe(t('aviso.cajaEnvio'))
  })

  it('con el panel abierto el aviso es «cerrar»', () => {
    expect(avisoContextual(conCaja('este'), true)).toBe(t('aviso.cerrarCaja'))
  })
})

describe('instalarAccionE', () => {
  it('E abre y cierra el canal, Esc lo cierra y se suelta el ratón', () => {
    const e = conCaja('este')
    const oyentes = new Map<string, (ev: KeyboardEvent) => void>()
    const ventana = {
      addEventListener: (t: string, f: (ev: KeyboardEvent) => void) => oyentes.set(t, f),
      removeEventListener: (t: string) => oyentes.delete(t),
    } as unknown as Pick<Window, 'addEventListener' | 'removeEventListener'>
    const canal = crearCanalPanelCaja()
    let liberado = 0
    instalarAccionE(
      { estado: e, suscribir: () => () => undefined, despachar: () => undefined as never },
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

describe('accionDeE: dormir', () => {
  /** Sin casa la cama es la aparición: el personaje está a su lado y mira hacia ella. */
  const junto = (orientacion: Orientacion): EstadoJuego => ({
    ...base,
    obstaculos: [],
    edificios: [],
    personaje: { x: Math.floor(ap.x) + 1.5, y: Math.floor(ap.y) + 0.5, orientacion },
  })

  it('mirando a la cama y pudiendo dormir, E duerme', () => {
    expect(accionDeE(junto('oeste'))).toEqual({ tipo: 'dormir' })
  })

  it('junto a la cama pero mirando otra casilla, E usa la herramienta (cultivos cercanos)', () => {
    for (const o of ['norte', 'sur', 'este'] as const) {
      expect(accionDeE(junto(o))).toEqual({ tipo: 'herramienta' })
    }
  })

  it('lejos de la cama o en el Modo Plano, E usa la herramienta', () => {
    const lejos = {
      ...junto('oeste'),
      personaje: { x: 5.5, y: 5.5, orientacion: 'oeste' as const },
    }
    expect(accionDeE(lejos)).toEqual({ tipo: 'herramienta' })
    expect(accionDeE({ ...junto('oeste'), modo: 'plano' })).toEqual({ tipo: 'herramienta' })
  })

  it('la caja tiene prioridad sobre dormir', () => {
    expect(accionDeE(conCaja('este')).tipo).toBe('abrir-caja')
  })

  it('el aviso contextual anuncia dormir', () => {
    expect(avisoContextual(junto('oeste'))).toBe(t('aviso.dormir'))
  })

  it('E envía Dormir por el almacén', () => {
    const enviados: unknown[] = []
    const oyentes = new Map<string, (ev: KeyboardEvent) => void>()
    const ventana = {
      addEventListener: (n: string, f: (ev: KeyboardEvent) => void) => oyentes.set(n, f),
      removeEventListener: (n: string) => oyentes.delete(n),
    } as unknown as Pick<Window, 'addEventListener' | 'removeEventListener'>
    instalarAccionE(
      {
        estado: junto('oeste'),
        suscribir: () => () => undefined,
        despachar: (c) => (enviados.push(c), undefined as never),
      },
      crearCanalPanelCaja(),
      () => undefined,
      ventana,
    )
    oyentes.get('keydown')?.({
      code: 'KeyE',
      repeat: false,
      altKey: false,
      ctrlKey: false,
      metaKey: false,
      target: null,
      preventDefault: () => undefined,
    } as unknown as KeyboardEvent)
    expect(enviados).toEqual([{ tipo: 'Dormir' }])
  })
})
