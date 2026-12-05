import { describe, expect, it } from 'vitest'
import {
  AJUSTES_POR_DEFECTO,
  CLAVE_AJUSTES,
  LIMITES_SENSIBILIDAD,
  NIVELES_CALIDAD,
  cargarCalidad,
  configuracionCalidad,
  crearCanalAjustes,
  guardarAjustes,
  leerAjustes,
  movimientoVertical,
  normalizarAjustes,
  sensibilidadEfectiva,
  type Almacenamiento,
} from './ajustes'
import calidadJson from '../../data/calidad.json'

function memoria(inicial: Record<string, string> = {}): Almacenamiento & {
  datos: Record<string, string>
} {
  const datos = { ...inicial }
  return {
    datos,
    getItem: (k) => datos[k] ?? null,
    setItem: (k, valor) => {
      datos[k] = valor
    },
  }
}

describe('calidad', () => {
  it('cada nivel de calidad da su configuración', () => {
    for (const n of NIVELES_CALIDAD) {
      const c = configuracionCalidad(n)
      expect(c.sombras.mapa).toBeGreaterThan(0)
      expect(c.distancia).toBeGreaterThan(0)
      expect(c.densidadHierba).toBeGreaterThanOrEqual(0)
      expect(c.densidadHierba).toBeLessThanOrEqual(1)
      expect(c.radioHierba).toBeGreaterThan(0)
    }
    const bajo = configuracionCalidad('bajo')
    const medio = configuracionCalidad('medio')
    const alto = configuracionCalidad('alto')
    expect(bajo.sombras.mapa).toBeLessThan(medio.sombras.mapa)
    expect(medio.sombras.mapa).toBeLessThan(alto.sombras.mapa)
    expect(bajo.distancia).toBeLessThan(alto.distancia)
    expect(bajo.densidadHierba).toBeLessThan(medio.densidadHierba)
    expect(medio.densidadHierba).toBeLessThanOrEqual(alto.densidadHierba)
  })

  it('un JSON de calidad incompleto o con valores imposibles se rechaza', () => {
    expect(() => cargarCalidad({ bajo: calidadJson.bajo })).toThrow()
    expect(() =>
      cargarCalidad({ ...calidadJson, medio: { ...calidadJson.medio, densidadHierba: 2 } }),
    ).toThrow()
  })
})

describe('ajustes', () => {
  it('ajustes por defecto si no hay nada guardado', () => {
    expect(leerAjustes(memoria())).toEqual(AJUSTES_POR_DEFECTO)
    expect(leerAjustes(undefined)).toEqual(AJUSTES_POR_DEFECTO)
  })

  it('por defecto si lo guardado está dañado o el almacenamiento falla', () => {
    expect(leerAjustes(memoria({ [CLAVE_AJUSTES]: '{no es json' }))).toEqual(AJUSTES_POR_DEFECTO)
    expect(leerAjustes(memoria({ [CLAVE_AJUSTES]: '42' }))).toEqual(AJUSTES_POR_DEFECTO)
    const roto: Almacenamiento = {
      getItem: () => {
        throw new Error('bloqueado')
      },
      setItem: () => {
        throw new Error('bloqueado')
      },
    }
    expect(leerAjustes(roto)).toEqual(AJUSTES_POR_DEFECTO)
    expect(guardarAjustes(roto, AJUSTES_POR_DEFECTO)).toBe(false)
  })

  it('valores fuera de rango se limitan', () => {
    const a = normalizarAjustes({ sensibilidad: 99, volumen: -3 })
    expect(a.sensibilidad).toBe(LIMITES_SENSIBILIDAD.max)
    expect(a.volumen).toBe(0)
    expect(normalizarAjustes({ sensibilidad: 0, volumen: 7 })).toMatchObject({
      sensibilidad: LIMITES_SENSIBILIDAD.min,
      volumen: 1,
    })
  })

  it('tipos equivocados y calidades desconocidas toman el valor por defecto', () => {
    const a = normalizarAjustes({
      sensibilidad: 'mucha',
      invertirRaton: 'sí',
      calidad: 'ultra',
      volumen: Number.NaN,
      pausarEnPlano: 1,
    })
    expect(a).toEqual(AJUSTES_POR_DEFECTO)
  })

  it('lo guardado se lee igual y se guarda con su propia clave', () => {
    const m = memoria()
    const nuevo = { ...AJUSTES_POR_DEFECTO, calidad: 'bajo' as const, invertirRaton: true }
    expect(guardarAjustes(m, nuevo)).toBe(true)
    expect(Object.keys(m.datos)).toEqual([CLAVE_AJUSTES])
    expect(leerAjustes(m)).toEqual(nuevo)
  })

  it('la sensibilidad y la inversión se aplican al movimiento del ratón', () => {
    expect(sensibilidadEfectiva(0.0025, 2)).toBeCloseTo(0.005)
    expect(movimientoVertical(5, true)).toBe(-5)
    expect(movimientoVertical(5, false)).toBe(5)
  })
})

describe('canal de ajustes', () => {
  it('fijar normaliza, guarda y avisa; abrir y cerrar avisan solo si cambian', () => {
    const m = memoria()
    const canal = crearCanalAjustes(m)
    let avisos = 0
    canal.suscribir(() => {
      avisos++
    })
    canal.fijar({ sensibilidad: 50 })
    expect(canal.valor.sensibilidad).toBe(LIMITES_SENSIBILIDAD.max)
    expect(leerAjustes(m).sensibilidad).toBe(LIMITES_SENSIBILIDAD.max)
    expect(avisos).toBe(1)
    canal.abrir()
    canal.abrir()
    expect(canal.abierto).toBe(true)
    canal.alternar()
    expect(canal.abierto).toBe(false)
    expect(avisos).toBe(3)
  })

  it('arranca con lo guardado', () => {
    const m = memoria({ [CLAVE_AJUSTES]: JSON.stringify({ calidad: 'bajo' }) })
    expect(crearCanalAjustes(m).valor.calidad).toBe('bajo')
  })
})
