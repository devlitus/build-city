/**
 * Si el panel de la caja de envío está abierto. Es estado de interfaz, no de partida: la entrada
 * (tecla E) lo abre y la UI lo lee. No pasa por el núcleo ni se guarda.
 */
export type OyentePanelCaja = (abierto: boolean) => void

export interface CanalPanelCaja {
  readonly abierto: boolean
  abrir(): void
  cerrar(): void
  alternar(): void
  suscribir(oyente: OyentePanelCaja): () => void
}

export function crearCanalPanelCaja(): CanalPanelCaja {
  let abierto = false
  const oyentes = new Set<OyentePanelCaja>()
  const fijar = (valor: boolean): void => {
    if (valor === abierto) return
    abierto = valor
    for (const o of [...oyentes]) o(abierto)
  }
  return {
    get abierto() {
      return abierto
    },
    abrir: () => fijar(true),
    cerrar: () => fijar(false),
    alternar: () => fijar(!abierto),
    suscribir(oyente) {
      oyentes.add(oyente)
      return () => {
        oyentes.delete(oyente)
      }
    },
  }
}

/** Canal único de la aplicación, compartido por la entrada y la UI. */
export const panelCaja: CanalPanelCaja = crearCanalPanelCaja()
