/**
 * Rompedor · M8 (pasada ligera sobre las tareas críticas).
 * - M8-T01 Caja de envío: conservación de objetos y dinero, cobro exacto, rechazos sin efecto,
 *   caja manipulada y desbordamiento.
 * - M8-T03 Guardado: ida y vuelta exacta de estados alcanzados por comandos y rotación con copias
 *   dañadas (nunca devuelve un estado distinto del último guardado bueno).
 */
import { describe, expect, it } from 'vitest'
import fc from 'fast-check'
import {
  aplicarComando,
  cajaDe,
  cajaValida,
  CONFIG_CULTIVOS,
  CULTIVOS,
  crearEstadoInicial,
  inventarioValido,
  precioDe,
  type Comando,
  type Edificio,
  type EstadoJuego,
} from '../../src/core'
import { leerDocumento } from '../../src/save/documento'
import { crearGuardado, RANURAS } from '../../src/save/guardado'
import { AlmacenMemoria } from '../../src/save/memoria'

// ---------------------------------------------------------------- utilidades

const PRODUCTOS: readonly string[] = [
  ...new Set(CULTIVOS.map((c) => CONFIG_CULTIVOS.cultivos[c].cosecha.producto as string)),
]

const P0 = PRODUCTOS[0] ?? 'patata'
const base = crearEstadoInicial({ semilla: 3, dineroInicial: 500 })
const ap = base.aparicion
/** Caja terminada pegada a la aparición: tras dormir o desmayarse se sigue junto a ella. */
const caja: Edificio = {
  id: 1,
  tipo: 'caja-envio',
  x: Math.floor(ap.x) + 1,
  y: Math.floor(ap.y),
  obra: null,
}
const inicio: EstadoJuego = {
  ...base,
  obstaculos: [],
  edificios: [caja],
  siguienteIdEdificio: 2,
  inventario: PRODUCTOS.slice(0, 3).map((objeto) => ({ objeto, cantidad: 7 })) as never,
  personaje: { x: Math.floor(ap.x) + 0.5, y: Math.floor(ap.y) + 0.5, orientacion: 'este' },
}

const cuenta = (e: EstadoJuego, o: string): number =>
  e.inventario.filter((r) => r.objeto === o).reduce((a, r) => a + r.cantidad, 0) +
  cajaDe(e)
    .filter((r) => r.objeto === o)
    .reduce((a, r) => a + r.cantidad, 0)

/** Dinero + valor a precio base de todo producto (inventario y caja). */
const riqueza = (e: EstadoJuego): number =>
  e.dinero + PRODUCTOS.reduce((a, o) => a + cuenta(e, o) * (precioDe(o) ?? 0), 0)

const arbComando: fc.Arbitrary<Comando> = fc.oneof(
  fc.record({
    tipo: fc.constantFrom('DepositarEnCaja', 'RetirarDeCaja'),
    objeto: fc.constantFrom(...PRODUCTOS, 'semilla-rabano', 'madera', '__proto__'),
    cantidad: fc.oneof(fc.integer({ min: -2, max: 9 }), fc.constantFrom(1.5, NaN, Infinity)),
  }) as fc.Arbitrary<Comando>,
  fc.constant({ tipo: 'Dormir' } as Comando),
  fc
    .integer({ min: 1, max: 24 * 60 })
    .map((minutos) => ({ tipo: 'AvanzarTiempo', minutos }) as Comando),
  fc.constantFrom('vida', 'plano').map((modo) => ({ tipo: 'CambiarModo', modo }) as Comando),
)

// ---------------------------------------------------------------- M8-T01 · Caja de envío

describe('M8-T01 · caja de envío (rompedor)', () => {
  it('propiedad: ningún objeto ni moneda se crea o se pierde; el cobro es exacto', () => {
    fc.assert(
      fc.property(fc.array(arbComando, { maxLength: 40 }), (cs) => {
        let e = inicio
        for (const c of cs) {
          const antes = e
          const r = aplicarComando(e, c)
          e = r.estado
          if (!r.ok) {
            expect(e).toBe(antes)
            continue
          }
          expect(Number.isSafeInteger(e.dinero) && e.dinero >= 0).toBe(true)
          expect(cajaValida(cajaDe(e))).toBe(true)
          expect(inventarioValido(e.inventario)).toBe(true)
          // La riqueza total no cambia nunca: la venta convierte objetos en dinero a su precio.
          expect(riqueza(e)).toBe(riqueza(antes))
          const venta = r.eventos.find((v) => v.tipo === 'venta-cobrada')
          const cambioDeDia = e.dia !== antes.dia
          if (cambioDeDia) {
            expect(cajaDe(e)).toEqual([])
            const esperado = cajaDe(antes).reduce(
              (a, x) => a + x.cantidad * (precioDe(x.objeto) ?? NaN),
              0,
            )
            expect(e.dinero - antes.dinero).toBe(esperado)
            expect(venta === undefined).toBe(esperado === 0)
            if (venta && venta.tipo === 'venta-cobrada') expect(venta.total).toBe(esperado)
          } else {
            expect(venta).toBeUndefined()
            expect(e.dinero).toBe(antes.dinero)
            for (const o of PRODUCTOS) expect(cuenta(e, o)).toBe(cuenta(antes, o))
          }
        }
      }),
      { numRuns: 300 },
    )
  })

  it('rechazos sin efecto: Plano, obra sin terminar, lejos, no-producto y cantidades raras', () => {
    const casos: [EstadoJuego, Comando, string][] = [
      [{ ...inicio, modo: 'plano' }, dep(P0, 1), 'solo-en-vida'],
      [
        { ...inicio, edificios: [{ ...caja, obra: { diaInicio: 1, diaFin: 2 } }] },
        dep(P0, 1),
        'lejos-de-la-caja',
      ],
      [
        { ...inicio, personaje: { ...inicio.personaje, x: inicio.personaje.x - 3 } },
        dep(P0, 1),
        'lejos-de-la-caja',
      ],
      [
        { ...inicio, inventario: [{ objeto: 'semilla-rabano', cantidad: 3 }] as never },
        dep('semilla-rabano', 1),
        'no-es-producto',
      ],
      [inicio, dep(P0, Number.MAX_SAFE_INTEGER + 1), 'parametro-invalido'],
      [inicio, dep(P0, '3' as never), 'parametro-invalido'],
      [inicio, ret(P0, 1), 'sin-objetos'],
    ]
    for (const [e, c, error] of casos) {
      const r = aplicarComando(e, c)
      expect(r).toMatchObject({ ok: false, error })
      expect(r.estado).toBe(e)
    }
  })

  it('caja manipulada (duplicados, cero, semillas): no vende, no crea dinero, no la toca', () => {
    const p = P0
    const malas = [
      [
        { objeto: p, cantidad: 2 },
        { objeto: p, cantidad: 2 },
      ],
      [{ objeto: p, cantidad: 0 }],
      [{ objeto: 'semilla-rabano', cantidad: 5 }],
      [{ objeto: p, cantidad: -4 }],
      [{ objeto: p, cantidad: 1.5 }],
    ]
    for (const mala of malas) {
      const e = { ...inicio, caja: mala } as unknown as EstadoJuego
      const r = aplicarComando(e, { tipo: 'Dormir' })
      expect(r.ok).toBe(true)
      expect(r.estado.dinero).toBe(e.dinero)
      expect(r.estado.caja).toBe(e.caja)
      expect(aplicarComando(e, dep(p, 1))).toMatchObject({ ok: false, error: 'estado-invalido' })
    }
  })

  it('desbordamiento: si el dinero no cabe en un entero seguro, la caja se conserva', () => {
    const p = P0
    const e: EstadoJuego = {
      ...inicio,
      dinero: Number.MAX_SAFE_INTEGER - 1,
      caja: [{ objeto: p, cantidad: 7 }] as never,
    }
    const r = aplicarComando(e, { tipo: 'Dormir' })
    expect(r.ok).toBe(true)
    expect(r.estado.dinero).toBe(e.dinero)
    expect(cajaDe(r.estado)).toEqual(cajaDe(e))
    // Y se puede recuperar lo depositado.
    const r2 = aplicarComando(r.estado, ret(p, 7))
    expect(r2.ok).toBe(true)
  })
})

function dep(objeto: string, cantidad: number): Comando {
  return { tipo: 'DepositarEnCaja', objeto, cantidad } as Comando
}
function ret(objeto: string, cantidad: number): Comando {
  return { tipo: 'RetirarDeCaja', objeto, cantidad } as Comando
}

// ---------------------------------------------------------------- M8-T03 · Guardado

describe('M8-T03 · guardado (rompedor)', () => {
  it('propiedad: guardar y cargar devuelve exactamente el último estado (con la caja)', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.array(arbComando, { maxLength: 15 }), { minLength: 1, maxLength: 5 }),
        async (tramos) => {
          const almacen = new AlmacenMemoria()
          let t = 1000
          const g = crearGuardado(almacen, () => t)
          let e = inicio
          for (const tramo of tramos) {
            e = tramo.reduce((x, c) => aplicarComando(x, c).estado, e)
            await g.guardar(e)
            t += (tramo.length % 11) - 5 // reloj que puede retroceder
          }
          const r = await g.cargarPartida()
          expect(r.copiasCorruptas).toBe(0)
          expect(r.estado).toEqual(e)
          expect(JSON.stringify(r.estado)).toBe(JSON.stringify(e))
        },
      ),
      { numRuns: 100 },
    )
  })

  it('propiedad: con copias dañadas carga la más reciente intacta, nunca otra', async () => {
    await fc.assert(
      fc.asyncProperty(
        fc.array(fc.array(arbComando, { maxLength: 10 }), { minLength: 1, maxLength: 6 }),
        fc.array(fc.tuple(fc.nat(), fc.constantFrom('voltear', 'truncar', 'vaciar')), {
          maxLength: 3,
        }),
        async (tramos, danos) => {
          const almacen = new AlmacenMemoria()
          let t = 1
          const g = crearGuardado(almacen, () => t++)
          const porRanura = new Map<string, EstadoJuego>()
          let e = inicio
          for (const tramo of tramos) {
            e = tramo.reduce((x, c) => aplicarComando(x, c).estado, e)
            const antes = new Map(almacen.datos)
            await g.guardar(e)
            for (const id of RANURAS) {
              if (almacen.datos.get(id) !== antes.get(id)) porRanura.set(id, e)
            }
          }
          // Daños dentro del estado (la parte que cubre la suma de control).
          for (const [n, tipo] of danos) {
            const ids = [...almacen.datos.keys()]
            const id = ids[n % ids.length] ?? ''
            const texto = almacen.datos.get(id) ?? ''
            const i = texto.indexOf('"estado":') + 12 + (n % 50)
            const roto =
              tipo === 'voltear'
                ? texto.slice(0, i) +
                  String.fromCharCode(texto.charCodeAt(i) ^ 1) +
                  texto.slice(i + 1)
                : tipo === 'truncar'
                  ? texto.slice(0, i)
                  : ''
            almacen.datos.set(id, roto)
          }
          // Lo que debería cargar: la copia intacta de mayor marca.
          let esperada: string | undefined
          let marca = -Infinity
          let corruptas = 0
          for (const id of RANURAS) {
            const txt = almacen.datos.get(id)
            if (txt === undefined) continue
            const l = leerDocumento(txt)
            if (l.tipo !== 'ok') {
              corruptas++
              continue
            }
            if (l.documento.guardadoEn > marca) {
              marca = l.documento.guardadoEn
              esperada = id
            }
          }
          if (esperada === undefined) {
            await expect(g.cargarPartida()).rejects.toMatchObject({ name: 'ErrorGuardado' })
            return
          }
          const r = await g.cargarPartida()
          expect(r.ranura).toBe(esperada)
          expect(r.copiasCorruptas).toBe(corruptas)
          expect(r.estado).toEqual(porRanura.get(esperada))
          // Y seguir guardando no pisa la copia buena recién cargada.
          await g.guardar(r.estado)
          expect(almacen.datos.get(esperada)).toBeDefined()
          expect((await g.cargarPartida()).estado).toEqual(r.estado)
        },
      ),
      { numRuns: 150 },
    )
  })

  // S2 (#225): la suma de control solo cubre `estado`; `version` y `guardadoEn` no.
  it.todo(
    'un daño en la cabecera de la copia más reciente no impide cargar ni carga una vieja (#225)',
  )

  // S3 (#226): cargarPartida solo mira `versionFormato`; un estado incoherente con
  // suma correcta (dinero negativo, caja duplicada, inventario inválido) se acepta.
  it.todo('cargarPartida rechaza un estado incoherente con suma correcta (#226)')
})
