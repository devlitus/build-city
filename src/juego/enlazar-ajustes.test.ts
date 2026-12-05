import { describe, expect, it } from 'vitest'
import type { Comando } from '../core'
import { crearCanalAjustes, type Ajustes } from './ajustes'
import { enlazarAjustes, esTeclaAjustes, instalarTeclaAjustes } from './enlazar-ajustes'

function partida(pausado = false, pausarEnPlano = true) {
  const comandos: Comando[] = []
  const aplicados: Ajustes[] = []
  const estado = { pausado, pausarEnPlano }
  const resultado = {
    comandos,
    aplicados,
    liberado: 0,
    partida: {
      almacen: {
        estado,
        despachar: (c: Comando) => {
          comandos.push(c)
          if (c.tipo === 'Pausar') estado.pausado = true
          if (c.tipo === 'Reanudar') estado.pausado = false
          if (c.tipo === 'FijarPausarEnPlano') estado.pausarEnPlano = c.activo
        },
      },
      escena: { aplicarAjustes: (a: Ajustes) => void aplicados.push(a) },
      liberarPuntero: () => void resultado.liberado++,
    },
  }
  return resultado
}

describe('enlazarAjustes', () => {
  it('aplica los ajustes a la escena al enlazar y al cambiar la calidad, sin recargar', () => {
    const p = partida()
    const canal = crearCanalAjustes()
    enlazarAjustes(canal, p.partida)
    expect(p.aplicados).toHaveLength(1)
    canal.fijar({ calidad: 'bajo' })
    expect(p.aplicados.at(-1)?.calidad).toBe('bajo')
  })

  it('envía FijarPausarEnPlano solo cuando el ajuste difiere del estado', () => {
    const p = partida(false, true)
    const canal = crearCanalAjustes()
    enlazarAjustes(canal, p.partida)
    expect(p.comandos).toEqual([])
    canal.fijar({ pausarEnPlano: false })
    expect(p.comandos).toEqual([{ tipo: 'FijarPausarEnPlano', activo: false }])
  })

  it('abrir libera el puntero y pausa; cerrar reanuda solo si pausó el panel', () => {
    const p = partida(false)
    const canal = crearCanalAjustes()
    enlazarAjustes(canal, p.partida)
    canal.abrir()
    expect(p.liberado).toBe(1)
    expect(p.comandos).toEqual([{ tipo: 'Pausar' }])
    canal.cerrar()
    expect(p.comandos.at(-1)).toEqual({ tipo: 'Reanudar' })

    const q = partida(true)
    const c2 = crearCanalAjustes()
    enlazarAjustes(c2, q.partida)
    c2.abrir()
    c2.cerrar()
    expect(q.comandos).toEqual([])
  })
})

describe('tecla de ajustes', () => {
  const tecla = (code: string, extra = {}) => ({
    code,
    repeat: false,
    altKey: false,
    ctrlKey: false,
    metaKey: false,
    ...extra,
  })

  it('O abre y cierra; Esc no se usa y se ignora la repetición', () => {
    expect(esTeclaAjustes(tecla('KeyO'))).toBe(true)
    expect(esTeclaAjustes(tecla('Escape'))).toBe(false)
    expect(esTeclaAjustes(tecla('KeyO', { repeat: true }))).toBe(false)
    expect(esTeclaAjustes(tecla('KeyO', { ctrlKey: true }))).toBe(false)
  })

  it('el oyente alterna el panel', () => {
    let oyente: ((e: KeyboardEvent) => void) | undefined
    const objetivo = {
      addEventListener: (_: string, f: unknown) => {
        oyente = f as (e: KeyboardEvent) => void
      },
      removeEventListener: () => undefined,
    }
    const canal = crearCanalAjustes()
    instalarTeclaAjustes(canal, objetivo)
    oyente?.({ ...tecla('KeyO'), target: null } as unknown as KeyboardEvent)
    expect(canal.abierto).toBe(true)
  })
})
