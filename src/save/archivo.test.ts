import { describe, expect, it } from 'vitest'
import { aplicarComando, crearEstadoInicial, type EstadoJuego } from '../core'
import {
  exportarPartida,
  guardarImportada,
  importarPartida,
  MAX_CARACTERES_ARCHIVO,
  MOTIVOS_RECHAZO,
  nombreArchivo,
} from './archivo'
import { t } from '../ui/textos'
import { serializarDocumento, sumaDe } from './documento'
import { crearGuardado } from './guardado'
import { AlmacenMemoria } from './memoria'

const inicial = crearEstadoInicial({ semilla: 7 })
const estado: EstadoJuego = { ...inicial, dia: 9, dinero: 1234 }

function documento(extra: Record<string, unknown>, e: unknown = estado): string {
  return JSON.stringify({
    formato: 'raices3d-partida',
    version: 2,
    guardadoEn: 1,
    suma: sumaDe(JSON.stringify(e)),
    estado: e,
    ...extra,
  })
}

describe('exportar e importar', () => {
  it('exportar e importar devuelve el mismo estado', () => {
    const r = importarPartida(exportarPartida(estado, 5))
    expect(r.tipo).toBe('ok')
    if (r.tipo === 'ok') {
      expect(r.estado).toEqual(estado)
      expect(r.resumen).toEqual({ dia: 9, dinero: 1234 })
    }
  })

  it('el archivo exportado es el mismo documento que el guardado', () => {
    expect(exportarPartida(estado, 5)).toBe(serializarDocumento(estado, 5))
  })

  it('el nombre lleva el día de la partida', () => {
    expect(nombreArchivo(estado)).toBe('raices3d-dia-9.json')
  })

  it('mantiene el estado tras un comando (no solo el inicial)', () => {
    const e = aplicarComando(estado, { tipo: 'Pausar' }).estado
    const r = importarPartida(exportarPartida(e, 1))
    expect(r.tipo === 'ok' && r.estado).toEqual(e)
  })
})

describe('archivo inválido se rechaza', () => {
  const motivo = (t: string): string => {
    const r = importarPartida(t)
    return r.tipo === 'rechazado' ? r.motivo : 'ok'
  }

  it('JSON roto', () => expect(motivo('{"formato": ')).toBe('json-roto'))
  it('formato ajeno', () => {
    expect(motivo('[1,2]')).toBe('formato-ajeno')
    expect(motivo('{"formato":"otro"}')).toBe('formato-ajeno')
  })
  it('suma mal', () => expect(motivo(documento({ suma: '00000000' }))).toBe('danado'))
  it('estructura incompleta', () => {
    expect(motivo('{"formato":"raices3d-partida"}')).toBe('danado')
  })
  it('versión futura', () => expect(motivo(documento({ version: 99 }))).toBe('version-futura'))
  it('versión inválida', () => expect(motivo(documento({ version: 0 }))).toBe('estado-invalido'))
  it('estado de otro formato', () => {
    expect(motivo(documento({}, { ...estado, versionFormato: 1 }))).toBe('estado-invalido')
  })
  it('demasiado grande', () => {
    expect(motivo(' '.repeat(MAX_CARACTERES_ARCHIVO + 1))).toBe('demasiado-grande')
  })
})

describe('textos de los motivos', () => {
  it('hay un texto archivo.motivo.<código> para cada motivo', () => {
    for (const m of MOTIVOS_RECHAZO) {
      expect(t(`archivo.motivo.${m}`), m).not.toBe(`archivo.motivo.${m}`)
    }
  })
})

describe('guardarImportada', () => {
  async function conPartida() {
    const almacen = new AlmacenMemoria()
    const guardado = crearGuardado(almacen, () => 1000)
    await guardado.guardar(estado)
    return { almacen, guardado }
  }

  it('un rechazo no toca la partida guardada', async () => {
    const { almacen, guardado } = await conPartida()
    const antes = [...almacen.datos.entries()]
    for (const malo of ['{roto', '[]', documento({ suma: 'x' }), documento({ version: 99 })]) {
      const r = await guardarImportada(guardado, malo)
      expect(r.tipo).toBe('rechazado')
    }
    expect([...almacen.datos.entries()]).toEqual(antes)
    expect((await guardado.cargarPartida()).estado).toEqual(estado)
  })

  it('un archivo válido pasa a ser la partida actual', async () => {
    const { guardado } = await conPartida()
    const otro = { ...estado, dia: 20 }
    const r = await guardarImportada(guardado, exportarPartida(otro, 3))
    expect(r.tipo).toBe('ok')
    expect((await guardado.cargarPartida()).estado).toEqual(otro)
  })
})
