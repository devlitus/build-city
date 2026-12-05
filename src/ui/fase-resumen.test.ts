import { describe, expect, it } from 'vitest'
import { faseSiguiente, opacidadResumen } from './fase-resumen'

const c = { fundidoASegundos: 1, negroSegundos: 0.5, fundidoDeSegundos: 2 }

describe('fases del resumen', () => {
  it('el negro sube al entrar, se queda al mostrar y baja al salir', () => {
    expect(opacidadResumen('entrando', 0, c)).toBe(0)
    expect(opacidadResumen('entrando', 0.5, c)).toBe(0.5)
    expect(opacidadResumen('entrando', 5, c)).toBe(1)
    expect(opacidadResumen('mostrando', 99, c)).toBe(1)
    expect(opacidadResumen('saliendo', 0, c)).toBe(1)
    expect(opacidadResumen('saliendo', 1, c)).toBe(0.5)
    expect(opacidadResumen('saliendo', 9, c)).toBe(0)
  })

  it('pasa de entrar a mostrar y de salir a cerrar; mostrar espera al jugador', () => {
    expect(faseSiguiente('entrando', 0.9, c)).toBeUndefined()
    expect(faseSiguiente('entrando', 1, c)).toBe('mostrando')
    expect(faseSiguiente('mostrando', 99, c)).toBeUndefined()
    expect(faseSiguiente('saliendo', 1.9, c)).toBeUndefined()
    expect(faseSiguiente('saliendo', 2, c)).toBeNull()
  })
})
