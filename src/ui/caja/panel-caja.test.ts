import { describe, expect, it } from 'vitest'
import { precioDe } from '../../core'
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
