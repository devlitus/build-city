import type { Comando, EstadoJuego } from '../core'
import type { Ajustes, CanalAjustes } from './ajustes'

/** Tecla que abre y cierra los ajustes en partida (O de «opciones»; Esc ya lo usa el Modo Plano). */
export const TECLA_AJUSTES = 'KeyO'

/** Lo que `enlazarAjustes` necesita de la partida. */
export interface PartidaAjustable {
  readonly almacen: {
    readonly estado: Pick<EstadoJuego, 'pausado' | 'pausarEnPlano'>
    despachar(comando: Comando): unknown
  }
  readonly escena: { aplicarAjustes(ajustes: Ajustes): void }
  /** Suelta el puntero capturado por la cámara (para poder usar el menú). */
  liberarPuntero(): void
}

/**
 * Aplica los ajustes a la partida ahora y en cada cambio: escena (ratón y calidad, sin recargar) y
 * `FijarPausarEnPlano`. Al abrir el panel libera el puntero y pausa el reloj; al cerrarlo, solo
 * reanuda si la pausa la puso el panel. Devuelve la función que lo desengancha.
 */
export function enlazarAjustes(canal: CanalAjustes, partida: PartidaAjustable): () => void {
  let pausadoPorAjustes = false
  let estabaAbierto = canal.abierto
  const aplicar = (): void => {
    const a = canal.valor
    partida.escena.aplicarAjustes(a)
    if (partida.almacen.estado.pausarEnPlano !== a.pausarEnPlano) {
      partida.almacen.despachar({ tipo: 'FijarPausarEnPlano', activo: a.pausarEnPlano })
    }
  }
  aplicar()
  const alCambiar = (): void => {
    aplicar()
    if (canal.abierto === estabaAbierto) return
    estabaAbierto = canal.abierto
    if (canal.abierto) {
      partida.liberarPuntero()
      if (!partida.almacen.estado.pausado) {
        partida.almacen.despachar({ tipo: 'Pausar' })
        pausadoPorAjustes = true
      }
    } else if (pausadoPorAjustes) {
      pausadoPorAjustes = false
      partida.almacen.despachar({ tipo: 'Reanudar' })
    }
  }
  return canal.suscribir(alCambiar)
}

/** ¿Esta tecla abre o cierra los ajustes? Ignora repetición y combinaciones (pura). */
export function esTeclaAjustes(
  tecla: Pick<KeyboardEvent, 'code' | 'repeat' | 'altKey' | 'ctrlKey' | 'metaKey'>,
): boolean {
  return (
    tecla.code === TECLA_AJUSTES &&
    !tecla.repeat &&
    !tecla.altKey &&
    !tecla.ctrlKey &&
    !tecla.metaKey
  )
}

/** Instala la tecla de ajustes (no actúa escribiendo en un campo). Devuelve la función que la quita. */
export function instalarTeclaAjustes(
  canal: CanalAjustes,
  objetivo: Pick<Window, 'addEventListener' | 'removeEventListener'> = window,
): () => void {
  const alPulsar = (e: KeyboardEvent): void => {
    const el = e.target as { tagName?: string; isContentEditable?: boolean } | null
    const etiqueta = el?.tagName?.toUpperCase()
    if (etiqueta === 'INPUT' || etiqueta === 'TEXTAREA' || etiqueta === 'SELECT') return
    if (esTeclaAjustes(e)) canal.alternar()
  }
  objetivo.addEventListener('keydown', alPulsar)
  return () => objetivo.removeEventListener('keydown', alPulsar)
}
