import { describe, expect, it } from 'vitest'
import {
  aplicarComando,
  cajaDe,
  cajaValida,
  CONFIG_CULTIVOS,
  CULTIVOS,
  crearEstadoInicial,
  juntoACaja,
  lineasDeVenta,
  precioDe,
  totalCaja,
  type Comando,
  type Edificio,
  type EstadoJuego,
} from './index'

const base = crearEstadoInicial({ semilla: 1, dineroInicial: 1000 })
const ap = base.aparicion
/** Caja de envío terminada de 2×1 justo al lado de la aparición. */
const cajaEdificio = (obra: Edificio['obra'] = null): Edificio => ({
  id: 1,
  tipo: 'caja-envio',
  x: Math.floor(ap.x) + 2,
  y: Math.floor(ap.y),
  obra,
})
const junto = (e: Partial<EstadoJuego> = {}): EstadoJuego => ({
  ...base,
  obstaculos: [],
  edificios: [cajaEdificio()],
  siguienteIdEdificio: 2,
  inventario: [
    { objeto: 'patata', cantidad: 10 },
    { objeto: 'fresa', cantidad: 4 },
    { objeto: 'semilla-rabano', cantidad: 5 },
  ],
  // A una casilla de la caja y a una de la cama (la aparición): sirve para dormir también.
  personaje: { x: Math.floor(ap.x) + 1.5, y: Math.floor(ap.y) + 0.5, orientacion: 'sur' },
  ...e,
})
const dep = (objeto: string, cantidad: number): Comando =>
  ({ tipo: 'DepositarEnCaja', objeto, cantidad }) as Comando
const ret = (objeto: string, cantidad: number): Comando =>
  ({ tipo: 'RetirarDeCaja', objeto, cantidad }) as Comando
const ok = (e: EstadoJuego, c: Comando): EstadoJuego => {
  const r = aplicarComando(e, c)
  if (!r.ok) throw new Error(`rechazado: ${r.error}`)
  return r.estado
}
const cantidadInv = (e: EstadoJuego, o: string) =>
  e.inventario.filter((r) => r.objeto === o).reduce((a, r) => a + r.cantidad, 0)
const cantidadCaja = (e: EstadoJuego, o: string) =>
  cajaDe(e)
    .filter((r) => r.objeto === o)
    .reduce((a, r) => a + r.cantidad, 0)
const precioCultivo = (producto: string): number => {
  for (const c of CULTIVOS) {
    const d = CONFIG_CULTIVOS.cultivos[c]
    if (d.cosecha.producto === producto) return d.precioBase
  }
  throw new Error('sin precio')
}

describe('depositar y retirar', () => {
  it('depositar resta del inventario', () => {
    const e = ok(junto(), dep('patata', 3))
    expect(cantidadInv(e, 'patata')).toBe(7)
    expect(cantidadCaja(e, 'patata')).toBe(3)
    expect(cantidadInv(ok(e, dep('patata', 2)), 'patata')).toBe(5)
    expect(cantidadCaja(ok(e, dep('patata', 2)), 'patata')).toBe(5)
  })

  it('no deposita más de lo que hay', () => {
    const e = junto()
    const r = aplicarComando(e, dep('patata', 11))
    expect(r).toMatchObject({ ok: false, error: 'sin-objetos' })
    expect(r.estado).toBe(e)
    expect(aplicarComando(e, dep('zanahoria', 1))).toMatchObject({ error: 'sin-objetos' })
  })

  it('retirar devuelve sin pérdidas', () => {
    const e0 = junto()
    const e1 = ok(ok(e0, dep('patata', 6)), dep('fresa', 4))
    const e2 = ok(ok(e1, ret('patata', 2)), ret('fresa', 4))
    expect(cantidadInv(e2, 'patata')).toBe(6)
    expect(cantidadCaja(e2, 'patata')).toBe(4)
    expect(cantidadInv(e2, 'fresa')).toBe(4)
    expect(cajaDe(e2).some((r) => r.objeto === 'fresa')).toBe(false)
    const e3 = ok(e2, ret('patata', 4))
    expect(cajaDe(e3)).toEqual([])
    expect(cantidadInv(e3, 'patata')).toBe(10)
  })

  it('no retira más de lo que hay en la caja', () => {
    const e = ok(junto(), dep('patata', 2))
    expect(aplicarComando(e, ret('patata', 3))).toMatchObject({ ok: false, error: 'sin-objetos' })
  })

  it('retirar con el inventario lleno se rechaza sin perder nada', () => {
    const lleno = junto({
      inventario: [
        { objeto: 'patata' as const, cantidad: 5 },
        ...Array.from({ length: 11 }, () => ({ objeto: 'semilla-rabano' as const, cantidad: 99 })),
      ],
    })
    const conCaja = { ...lleno, caja: [{ objeto: 'fresa' as const, cantidad: 3 }] }
    const r = aplicarComando(conCaja, ret('fresa', 3))
    expect(r).toMatchObject({ ok: false, error: 'inventario-lleno' })
    expect(r.estado).toBe(conCaja)
  })

  it('solo productos: semillas y plantones no se depositan', () => {
    expect(aplicarComando(junto(), dep('semilla-rabano', 1))).toMatchObject({
      error: 'no-es-producto',
    })
  })

  it('parámetros inválidos', () => {
    const e = junto()
    for (const c of [dep('patata', 0), dep('patata', -1), dep('patata', 1.5), dep('nada', 1)]) {
      expect(aplicarComando(e, c)).toMatchObject({ ok: false, error: 'parametro-invalido' })
    }
    expect(aplicarComando(e, dep('patata', Number.MAX_SAFE_INTEGER + 1))).toMatchObject({
      error: 'parametro-invalido',
    })
  })

  it('exige Modo Vida y una caja terminada al alcance', () => {
    expect(aplicarComando(junto({ modo: 'plano' }), dep('patata', 1))).toMatchObject({
      error: 'solo-en-vida',
    })
    expect(
      aplicarComando(
        junto({ personaje: { x: 10.5, y: 10.5, orientacion: 'sur' } }),
        dep('patata', 1),
      ),
    ).toMatchObject({ error: 'lejos-de-la-caja' })
    const enObra = junto({ edificios: [cajaEdificio({ diaInicio: 1, diaFin: 2 })] })
    expect(juntoACaja(enObra)).toBe(false)
    expect(aplicarComando(enObra, dep('patata', 1))).toMatchObject({ error: 'lejos-de-la-caja' })
    // Retirar también exige estar junto.
    const e = ok(junto(), dep('patata', 2))
    const lejos = { ...e, personaje: { x: 10.5, y: 10.5, orientacion: 'sur' as const } }
    expect(aplicarComando(lejos, ret('patata', 1))).toMatchObject({ error: 'lejos-de-la-caja' })
  })

  it('una caja guardada manipulada se rechaza', () => {
    const mala = {
      ...junto(),
      caja: [{ objeto: 'patata', cantidad: -2 }],
    } as unknown as EstadoJuego
    expect(aplicarComando(mala, dep('patata', 1))).toMatchObject({ error: 'estado-invalido' })
    expect(cajaValida([{ objeto: 'patata', cantidad: 1 }])).toBe(true)
    expect(
      cajaValida([
        { objeto: 'patata', cantidad: 1 },
        { objeto: 'patata', cantidad: 1 },
      ]),
    ).toBe(false)
  })

  it('un estado sin campo caja se lee como caja vacía', () => {
    expect(cajaDe(junto())).toEqual([])
  })
})

describe('precios y totales', () => {
  it('cada producto vale el precioBase de su cultivo', () => {
    for (const c of CULTIVOS) {
      const d = CONFIG_CULTIVOS.cultivos[c]
      expect(precioDe(d.cosecha.producto)).toBe(d.precioBase)
    }
    expect(precioDe('semilla-patata')).toBeUndefined()
    expect(precioDe('planton')).toBeUndefined()
  })

  it('el total previsto es la suma de cantidad × precio', () => {
    const caja = [
      { objeto: 'patata' as const, cantidad: 3 },
      { objeto: 'fresa' as const, cantidad: 2 },
    ]
    expect(totalCaja(caja)).toBe(3 * precioCultivo('patata') + 2 * precioCultivo('fresa'))
    expect(lineasDeVenta(caja).map((l) => l.subtotal)).toEqual([
      3 * precioCultivo('patata'),
      2 * precioCultivo('fresa'),
    ])
  })
})

describe('cobro al cambiar de día', () => {
  const conVenta = () => ok(ok(junto(), dep('patata', 7)), dep('fresa', 3))
  const esperado = 7 * precioCultivo('patata') + 3 * precioCultivo('fresa')

  it('al dormir cobra el total exacto', () => {
    const e = conVenta()
    const r = aplicarComando(e, { tipo: 'Dormir' })
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.dinero).toBe(e.dinero + esperado)
    const venta = r.eventos.find((x) => x.tipo === 'venta-cobrada')
    expect(venta).toMatchObject({ tipo: 'venta-cobrada', total: esperado })
  })

  it('al desmayarse también se cobra', () => {
    const e = conVenta()
    const r = aplicarComando(e, { tipo: 'AvanzarTiempo', minutos: 100_000 })
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.dinero).toBe(e.dinero + esperado)
    expect(r.eventos.some((x) => x.tipo === 'venta-cobrada')).toBe(true)
  })

  it('la caja queda vacía tras cobrar', () => {
    const r = aplicarComando(conVenta(), { tipo: 'Dormir' })
    if (!r.ok) throw new Error(r.error)
    expect(cajaDe(r.estado)).toEqual([])
  })

  it('sin nada en la caja no hay venta ni evento', () => {
    const e = junto()
    const r = aplicarComando(e, { tipo: 'Dormir' })
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.dinero).toBe(e.dinero)
    expect(r.eventos.some((x) => x.tipo === 'venta-cobrada')).toBe(false)
  })

  it('lo retirado antes de dormir no se cobra', () => {
    const e = ok(conVenta(), ret('patata', 7))
    const r = aplicarComando(e, { tipo: 'Dormir' })
    if (!r.ok) throw new Error(r.error)
    expect(r.estado.dinero).toBe(e.dinero + 3 * precioCultivo('fresa'))
  })

  it('el dinero nunca es negativo ni deja de ser entero seguro', () => {
    const r = aplicarComando(conVenta(), { tipo: 'Dormir' })
    if (!r.ok) throw new Error(r.error)
    expect(Number.isSafeInteger(r.estado.dinero)).toBe(true)
    expect(r.estado.dinero).toBeGreaterThanOrEqual(0)
    // Con el dinero al límite no desborda: la venta se aplaza y la caja se conserva.
    const casiLleno = { ...conVenta(), dinero: Number.MAX_SAFE_INTEGER - 1 }
    const r2 = aplicarComando(casiLleno, { tipo: 'Dormir' })
    if (!r2.ok) throw new Error(r2.error)
    expect(Number.isSafeInteger(r2.estado.dinero)).toBe(true)
    expect(cajaDe(r2.estado).length).toBe(2)
  })
})
