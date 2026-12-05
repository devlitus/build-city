import { describe, expect, it, vi } from 'vitest'
import { crearEstadoInicial } from '../core'
import { exportarPartida } from '../save/archivo'
import { crearGuardado } from '../save/guardado'
import { AlmacenMemoria } from '../save/memoria'
import { crearControlArchivo } from './archivo-partida'

const estado = { ...crearEstadoInicial({ semilla: 3 }), dia: 4 }

function montar(conPartida: boolean) {
  const guardado = crearGuardado(new AlmacenMemoria(), () => 10)
  const descargar = vi.fn()
  const alAplicar = vi.fn()
  const control = crearControlArchivo({
    guardado,
    estadoActual: conPartida ? () => estado : undefined,
    ahora: () => 10,
    descargar,
    alAplicar,
  })
  return { guardado, descargar, alAplicar, control }
}

describe('control de archivo', () => {
  it('exporta con el nombre del día y un documento que se puede importar', () => {
    const { control, descargar } = montar(true)
    control.exportar?.()
    const [nombre, texto] = descargar.mock.calls[0] as [string, string]
    expect(nombre).toBe('raices3d-dia-4.json')
    const r = control.validar(texto)
    expect(r.tipo === 'ok' && r.estado).toEqual(estado)
  })

  it('en el título no hay exportar', () => {
    expect(montar(false).control.exportar).toBeUndefined()
  })

  it('aplicar guarda el estado y luego reinicia con él', async () => {
    const { control, guardado, alAplicar } = montar(false)
    await control.aplicar(exportarPartida(estado, 1))
    expect((await guardado.cargarPartida()).estado).toEqual(estado)
    expect(alAplicar).toHaveBeenCalledWith(estado)
  })

  it('aplicar un archivo inválido lanza, no guarda y no reinicia', async () => {
    const { control, guardado, alAplicar } = montar(false)
    await expect(control.aplicar('{roto')).rejects.toThrow()
    expect(await guardado.hayPartida()).toBe(false)
    expect(alAplicar).not.toHaveBeenCalled()
  })
})
