import { describe, expect, it } from 'vitest'
import { crearEstadoInicial } from '../core'
import { crearAlmacen } from '../juego/almacen'
import { avisoDeCarga, avisoGuardado, crearCanalAvisoGuardado } from '../juego/aviso-guardado'
import { cargarPartida, hayPartida } from '../juego/partida'
import { instalarAutoguardado } from './autoguardado'
import { crearGuardado } from './guardado'
import { AlmacenMemoria } from './memoria'

const inicial = crearEstadoInicial({ semilla: 3 })

function montaje() {
  const memoria = new AlmacenMemoria()
  let t = 0
  const guardado = crearGuardado(memoria, () => ++t)
  const almacen = crearAlmacen(inicial)
  const tareas: Array<() => void> = []
  const errores: unknown[] = []
  const auto = instalarAutoguardado(
    almacen,
    guardado,
    (e) => errores.push(e),
    (tarea) => tareas.push(tarea),
  )
  return { memoria, guardado, almacen, auto, tareas, errores }
}

describe('autoguardado', () => {
  it('guarda tras dormir, pero no durante el despacho (no bloquea)', async () => {
    const { memoria, guardado, almacen, auto, tareas } = montaje()
    expect(almacen.despachar({ tipo: 'Dormir' }).ok).toBe(true)
    // El comando ya terminó y no se ha escrito nada: solo queda una tarea programada.
    expect(tareas).toHaveLength(1)
    expect(memoria.datos.size).toBe(0)
    tareas.shift()?.()
    await auto.inactivo()
    expect(memoria.datos.size).toBe(1)
    expect((await guardado.cargarPartida()).estado).toEqual(almacen.estado)
    expect(almacen.estado.dia).toBe(2)
  })

  it('guarda tras un desmayo', async () => {
    const { almacen, guardado, auto, tareas } = montaje()
    almacen.despachar({ tipo: 'AvanzarTiempo', minutos: 5000 })
    expect(tareas).toHaveLength(1)
    tareas.shift()?.()
    await auto.inactivo()
    expect((await guardado.cargarPartida()).estado.dia).toBe(2)
  })

  it('no guarda con otros comandos ni con comandos rechazados', () => {
    const { almacen, tareas } = montaje()
    almacen.despachar({ tipo: 'AvanzarTiempo', minutos: 5 })
    almacen.despachar({ tipo: 'CambiarModo', modo: 'plano' })
    almacen.despachar({ tipo: 'ComprarParcela', indice: -1 })
    expect(tareas).toHaveLength(0)
  })

  it('varios cambios seguidos se agrupan y se guarda el último', async () => {
    const { almacen, guardado, auto, tareas } = montaje()
    almacen.despachar({ tipo: 'Dormir' })
    almacen.despachar({ tipo: 'Dormir' })
    expect(tareas).toHaveLength(1)
    tareas.shift()?.()
    await auto.inactivo()
    expect((await guardado.cargarPartida()).estado.dia).toBe(3)
  })

  it('un fallo de escritura se comunica y no rompe el juego', async () => {
    const { memoria, almacen, auto, tareas, errores } = montaje()
    memoria.guardar = () => Promise.reject(new Error('disco lleno'))
    almacen.despachar({ tipo: 'Dormir' })
    tareas.shift()?.()
    await auto.inactivo()
    expect(errores).toHaveLength(1)
    expect(almacen.estado.dia).toBe(2)
  })

  it('si alFallar lanza, el autoguardado no se queda bloqueado', async () => {
    const memoria = new AlmacenMemoria()
    const guardado = crearGuardado(memoria, () => 1)
    const almacen = crearAlmacen(inicial)
    const tareas: Array<() => void> = []
    const auto = instalarAutoguardado(
      almacen,
      guardado,
      () => {
        throw new Error('el aviso falla')
      },
      (t) => tareas.push(t),
    )
    const guardar = memoria.guardar.bind(memoria)
    memoria.guardar = () => Promise.reject(new Error('disco lleno'))
    almacen.despachar({ tipo: 'Dormir' })
    tareas.shift()?.()
    await auto.inactivo()
    memoria.guardar = guardar
    almacen.despachar({ tipo: 'Dormir' })
    expect(tareas).toHaveLength(1)
    tareas.shift()?.()
    await auto.inactivo()
    expect((await guardado.cargarPartida()).estado.dia).toBe(3)
  })

  it('al detener deja de guardar', () => {
    const { almacen, auto, tareas } = montaje()
    auto.detener()
    almacen.despachar({ tipo: 'Dormir' })
    expect(tareas).toHaveLength(0)
  })
})

describe('continuar partida (API para el título)', () => {
  it('hayPartida y cargarPartida usan el guardado', async () => {
    const guardado = crearGuardado(new AlmacenMemoria(), () => 1)
    expect(await hayPartida(guardado)).toBe(false)
    await guardado.guardar(inicial)
    expect(await hayPartida(guardado)).toBe(true)
    expect(await cargarPartida(guardado)).toEqual(inicial)
  })

  it('cargarPartida avisa en el HUD si había una copia dañada', async () => {
    const memoria = new AlmacenMemoria()
    const guardado = crearGuardado(memoria, () => 1)
    await guardado.guardar(inicial)
    await memoria.guardar('partida-2', 'dañada')
    const vistos: string[] = []
    const quitar = avisoGuardado.suscribir((a) => vistos.push(a.clave))
    await cargarPartida(guardado)
    quitar()
    expect(vistos).toEqual(['guardado.copiaCorrupta'])
  })

  it('hayPartida es false si el almacén falla', async () => {
    const roto = crearGuardado(new AlmacenMemoria(), () => 1)
    roto.hayPartida = () => Promise.reject(new Error('sin IndexedDB'))
    expect(await hayPartida(roto)).toBe(false)
  })

  it('el aviso de carga solo existe si había copias dañadas', () => {
    expect(avisoDeCarga(0)).toBeUndefined()
    expect(avisoDeCarga(1)?.clave).toBe('guardado.copiaCorrupta')
    expect(avisoDeCarga(2)).toEqual({ clave: 'guardado.copiasCorruptas', valores: { n: 2 } })
  })

  it('el canal de avisos entrega y deja de entregar al desuscribirse', () => {
    const canal = crearCanalAvisoGuardado()
    const vistos: string[] = []
    const quitar = canal.suscribir((a) => vistos.push(a.clave))
    canal.publicar({ clave: 'guardado.fallo', valores: {} })
    quitar()
    canal.publicar({ clave: 'guardado.fallo', valores: {} })
    expect(vistos).toEqual(['guardado.fallo'])
  })
})
