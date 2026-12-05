import { describe, expect, it } from 'vitest'
import { aplicarComando, crearEstadoInicial, VERSION_FORMATO, type EstadoJuego } from '../core'
import {
  ErrorGuardado,
  FORMATO_POR_DOCUMENTO,
  leerDocumento,
  serializarDocumento,
  sumaDe,
  VERSION_DOCUMENTO,
} from './documento'
import { crearGuardado, RANURAS } from './guardado'
import { AlmacenMemoria } from './memoria'
import { MIGRACIONES, migrar } from './migraciones'

const inicial = crearEstadoInicial({ semilla: 7 })
const conDia = (dia: number): EstadoJuego => ({ ...inicial, dia })

function nuevo(reloj = 1000) {
  const almacen = new AlmacenMemoria()
  let t = reloj
  const guardado = crearGuardado(almacen, () => t)
  return { almacen, guardado, fijarReloj: (n: number) => (t = n) }
}

/** Documento v1: sin los campos opcionales que v2 garantiza. */
function textoV1(estado: EstadoJuego, extra: Record<string, unknown> = {}): string {
  const nuevos = ['pausarEnPlano', 'nivelRegadera', 'caminos', 'vallas']
  const viejo = Object.fromEntries(
    Object.entries({ ...estado, versionFormato: 11, ...extra }).filter(
      ([k]) => !nuevos.includes(k),
    ),
  )
  return JSON.stringify({
    formato: 'raices3d-partida',
    version: 1,
    guardadoEn: 5,
    suma: sumaDe(JSON.stringify(viejo)),
    estado: viejo,
  })
}

async function ranuraMasNueva(almacen: AlmacenMemoria): Promise<number> {
  let max = -1
  for (const id of RANURAS) {
    const l = leerDocumento(await almacen.cargar(id))
    if (l.tipo === 'ok') max = Math.max(max, l.documento.guardadoEn)
  }
  return max
}

describe('guardado', () => {
  it('guardar y cargar devuelve el mismo estado', async () => {
    const { guardado } = nuevo()
    // Un estado con historia: tras unos comandos, no solo el inicial.
    const r = aplicarComando(inicial, { tipo: 'AvanzarTiempo', minutos: 90 })
    if (!r.ok) throw new Error('comando rechazado')
    await guardado.guardar(r.estado)
    const cargado = await guardado.cargarPartida()
    expect(cargado.estado).toEqual(r.estado)
    expect(JSON.stringify(cargado.estado)).toBe(JSON.stringify(r.estado))
    expect(cargado.copiasCorruptas).toBe(0)
    expect(VERSION_FORMATO).toBe(12)
  })

  it('tolera estados con o sin el campo opcional caja', async () => {
    const { guardado } = nuevo()
    const conCaja = {
      ...inicial,
      caja: [{ objeto: 'zanahoria', cantidad: 3 }],
    } as unknown as EstadoJuego
    await guardado.guardar(conCaja)
    expect((await guardado.cargarPartida()).estado).toEqual(conCaja)
    await guardado.guardar(inicial)
    const sin = (await guardado.cargarPartida()).estado
    expect(sin).toEqual(inicial)
    expect('caja' in sin).toBe(false)
  })

  it('rota las 3 copias', async () => {
    const { almacen, guardado, fijarReloj } = nuevo()
    for (let i = 1; i <= 4; i++) {
      fijarReloj(i * 100)
      await guardado.guardar(conDia(i))
    }
    expect([...almacen.datos.keys()].sort()).toEqual([...RANURAS])
    const dias = await Promise.all(
      RANURAS.map(async (id) => {
        const l = leerDocumento(await almacen.cargar(id))
        return l.tipo === 'ok' ? (l.documento.estado as EstadoJuego).dia : 0
      }),
    )
    // La cuarta copia pisó la más antigua (la primera); quedan los días 2, 3 y 4.
    expect(dias).toEqual([4, 2, 3])
    expect((await guardado.cargarPartida()).estado.dia).toBe(4)
  })

  it('guarda siempre una marca creciente aunque el reloj no avance', async () => {
    const { almacen, guardado } = nuevo(500)
    await guardado.guardar(conDia(1))
    await guardado.guardar(conDia(2))
    await guardado.guardar(conDia(3))
    expect(await ranuraMasNueva(almacen)).toBeGreaterThan(500)
    expect((await guardado.cargarPartida()).estado.dia).toBe(3)
  })

  it('copia corrupta → carga la anterior y avisa', async () => {
    const { almacen, guardado, fijarReloj } = nuevo()
    fijarReloj(100)
    await guardado.guardar(conDia(1))
    fijarReloj(200)
    await guardado.guardar(conDia(2))
    // Se estropea la más reciente (la segunda ranura): cambia un dato sin recalcular la suma.
    const texto = (await almacen.cargar('partida-2')) ?? ''
    await almacen.guardar('partida-2', texto.replace('"dia":2', '"dia":99'))
    const r = await guardado.cargarPartida()
    expect(r.estado.dia).toBe(1)
    expect(r.copiasCorruptas).toBe(1)
    expect(r.ranura).toBe('partida-1')
    // Un JSON truncado también cuenta como corrupto.
    await almacen.guardar('partida-2', texto.slice(0, texto.length / 2))
    expect((await guardado.cargarPartida()).copiasCorruptas).toBe(1)
  })

  it('el siguiente guardado repara la copia corrupta antes que pisar una buena', async () => {
    const { almacen, guardado, fijarReloj } = nuevo()
    for (let i = 1; i <= 3; i++) {
      fijarReloj(i * 100)
      await guardado.guardar(conDia(i))
    }
    await almacen.guardar('partida-2', 'basura')
    fijarReloj(900)
    await guardado.guardar(conDia(9))
    const r = await guardado.cargarPartida()
    expect(r.estado.dia).toBe(9)
    expect(r.copiasCorruptas).toBe(0)
    expect(r.ranura).toBe('partida-2')
  })

  it('todas corruptas o ninguna → error claro', async () => {
    const { almacen, guardado } = nuevo()
    await expect(guardado.cargarPartida()).rejects.toMatchObject({ codigo: 'sin-partida' })
    expect(await guardado.hayPartida()).toBe(false)
    await almacen.guardar('partida-1', '{no es json')
    expect(await guardado.hayPartida()).toBe(true)
    await expect(guardado.cargarPartida()).rejects.toMatchObject({ codigo: 'todas-corruptas' })
  })

  it('hayPartida refleja si hay copias', async () => {
    const { guardado } = nuevo()
    expect(await guardado.hayPartida()).toBe(false)
    await guardado.guardar(inicial)
    expect(await guardado.hayPartida()).toBe(true)
  })

  it('migra de v1 a v2 (con y sin caja)', async () => {
    const { almacen, guardado } = nuevo()
    await almacen.guardar('partida-1', textoV1(inicial))
    const r = await guardado.cargarPartida()
    expect(r.estado).toEqual(inicial)
    expect(r.estado.versionFormato).toBe(VERSION_FORMATO)

    const caja = [{ objeto: 'zanahoria', cantidad: 2 }]
    await almacen.guardar('partida-1', textoV1(inicial, { caja }))
    const conCaja = (await guardado.cargarPartida()).estado as unknown as Record<string, unknown>
    expect(conCaja['caja']).toEqual(caja)
    expect(conCaja['nivelRegadera']).toBe(1)
  })

  it('documento actual con versionFormato distinto → estado-invalido', async () => {
    const { almacen, guardado } = nuevo()
    for (const versionFormato of [11, 13]) {
      const estado = { ...inicial, versionFormato }
      await almacen.guardar(
        'partida-1',
        JSON.stringify({
          formato: 'raices3d-partida',
          version: VERSION_DOCUMENTO,
          guardadoEn: 1,
          suma: sumaDe(JSON.stringify(estado)),
          estado,
        }),
      )
      await expect(guardado.cargarPartida()).rejects.toMatchObject({ codigo: 'estado-invalido' })
    }
  })

  it('versión desconocida o futura → error claro', async () => {
    const { almacen, guardado } = nuevo()
    for (const version of [0, VERSION_DOCUMENTO + 1, 1.5]) {
      const estado = { ...inicial }
      await almacen.guardar(
        'partida-1',
        JSON.stringify({
          formato: 'raices3d-partida',
          version,
          guardadoEn: 1,
          suma: sumaDe(JSON.stringify(estado)),
          estado,
        }),
      )
      const intento = guardado.cargarPartida()
      await expect(intento).rejects.toBeInstanceOf(ErrorGuardado)
      await expect(intento).rejects.toMatchObject({ codigo: 'version-desconocida' })
    }
  })
})

describe('migraciones', () => {
  it('FORMATO_POR_DOCUMENTO liga la versión del documento con la del estado', () => {
    expect(FORMATO_POR_DOCUMENTO[VERSION_DOCUMENTO]).toBe(VERSION_FORMATO)
    expect(FORMATO_POR_DOCUMENTO[1]).toBe(11)
  })

  it('hay una migración para cada versión anterior a la actual', () => {
    for (let v = 1; v < VERSION_DOCUMENTO; v++) expect(MIGRACIONES[v]).toBeTypeOf('function')
  })

  it('encadena n → n+1 y falla si falta un paso', () => {
    const registro = {
      1: (e: Record<string, unknown>) => ({ ...e, a: 1 }),
      2: (e: Record<string, unknown>) => ({ ...e, b: 2 }),
    }
    expect(migrar({}, 1, 3, registro)).toEqual({ a: 1, b: 2 })
    expect(() => migrar({}, 1, 4, registro)).toThrowError(/Falta la migración de la versión 3/)
    expect(() => migrar({}, 4, 3, registro)).toThrowError(/desconocida/)
  })

  it('una copia con la suma alterada es corrupta; el documento actual es válido', () => {
    const texto = serializarDocumento(inicial, 10)
    expect(leerDocumento(texto).tipo).toBe('ok')
    expect(leerDocumento(texto.replace('"semilla":7', '"semilla":8')).tipo).toBe('corrupta')
    expect(leerDocumento(undefined).tipo).toBe('corrupta')
    expect(leerDocumento('[]').tipo).toBe('corrupta')
  })
})
