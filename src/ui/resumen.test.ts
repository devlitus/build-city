import { describe, expect, it } from 'vitest'
import type { EventoJuego } from '../core'
import { formatearMonedas } from './hud/formato'
import { esCambioDeDia, resumenNoche } from './resumen'
import { t } from './textos'

describe('resumenNoche', () => {
  it('agrupa los eventos de la noche en las líneas del resumen', () => {
    const eventos: EventoJuego[] = [
      { tipo: 'dormido' },
      { tipo: 'obra-terminada', id: 1, tipoEdificio: 'casa' },
      { tipo: 'obra-terminada', id: 2, tipoEdificio: 'caja-envio' },
      { tipo: 'cultivo-listo', x: 1, y: 1, cultivo: 'rabano' },
      { tipo: 'cultivo-listo', x: 2, y: 1, cultivo: 'rabano' },
      { tipo: 'cultivo-listo', x: 3, y: 1, cultivo: 'patata' },
      { tipo: 'planta-marchita', x: 4, y: 1, cultivo: 'lechuga' },
      {
        tipo: 'venta-cobrada',
        total: 1200,
        lineas: [{ objeto: 'patata', cantidad: 3, precio: 400, subtotal: 1200 }],
      },
    ]
    const r = resumenNoche(eventos)
    expect(r.desmayo).toBe(false)
    expect(r.lineas.map((l) => l.tipo)).toEqual([
      'venta',
      'venta-linea',
      'obra',
      'obra',
      'listo',
      'listo',
      'marchita',
    ])
    expect(r.lineas[0]?.texto).toBe(t('resumen.venta', { n: formatearMonedas(1200) }))
    expect(r.lineas[1]?.texto).toContain('3 × Patata')
    expect(r.lineas[2]?.texto).toContain('Casa')
    expect(r.lineas[4]?.texto).toBe(t('resumen.listo', { n: 2, cultivo: 'rábano' }))
    expect(r.lineas[5]?.texto).toBe(t('resumen.listo', { n: 1, cultivo: 'patata' }))
    expect(r.lineas[6]?.texto).toBe(t('resumen.marchita', { n: 1, cultivo: 'lechuga' }))
  })

  it('una noche sin novedades no tiene líneas y el desmayo se marca', () => {
    expect(resumenNoche([{ tipo: 'dormido' }])).toEqual({ desmayo: false, lineas: [] })
    expect(resumenNoche([{ tipo: 'desmayo' }]).desmayo).toBe(true)
  })

  it('solo dormir y desmayarse abren el resumen', () => {
    expect(esCambioDeDia([{ tipo: 'dormido' }])).toBe(true)
    expect(esCambioDeDia([{ tipo: 'desmayo' }])).toBe(true)
    expect(esCambioDeDia([{ tipo: 'obra-terminada', id: 1, tipoEdificio: 'casa' }])).toBe(false)
  })
})
