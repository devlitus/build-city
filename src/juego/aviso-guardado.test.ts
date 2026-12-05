import { describe, expect, it, vi } from 'vitest'
import { crearCanalAvisoGuardado } from './aviso-guardado'

const aviso = { clave: 'guardado.fallo', valores: {} }

describe('canal de avisos del guardado', () => {
  it('entrega al primer oyente el aviso publicado antes de que hubiera ninguno', () => {
    const canal = crearCanalAvisoGuardado()
    canal.publicar(aviso)
    const oyente = vi.fn()
    canal.suscribir(oyente)
    expect(oyente).toHaveBeenCalledWith(aviso)
  })

  it('el aviso retenido se entrega una sola vez', () => {
    const canal = crearCanalAvisoGuardado()
    canal.publicar(aviso)
    canal.suscribir(vi.fn())
    const segundo = vi.fn()
    canal.suscribir(segundo)
    expect(segundo).not.toHaveBeenCalled()
  })

  it('con oyentes, publica directamente y no retiene nada', () => {
    const canal = crearCanalAvisoGuardado()
    const a = vi.fn()
    const quitar = canal.suscribir(a)
    canal.publicar(aviso)
    expect(a).toHaveBeenCalledWith(aviso)
    quitar()
    const b = vi.fn()
    canal.suscribir(b)
    expect(b).not.toHaveBeenCalled()
  })
})
