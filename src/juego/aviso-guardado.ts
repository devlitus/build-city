/**
 * Aviso sobre el guardado (copia dañada al cargar, fallo al guardar). Es estado de interfaz, no de
 * partida: lo publica la capa de guardado y el HUD lo muestra unos segundos. Guarda la clave del
 * texto (`es.json`) y sus valores, no la frase, para no mezclar textos con lógica.
 */
export interface AvisoGuardadoActual {
  readonly clave: string
  readonly valores: Readonly<Record<string, number>>
}

export type OyenteAvisoGuardado = (aviso: AvisoGuardadoActual) => void

export interface CanalAvisoGuardado {
  publicar(aviso: AvisoGuardadoActual): void
  suscribir(oyente: OyenteAvisoGuardado): () => void
}

export function crearCanalAvisoGuardado(): CanalAvisoGuardado {
  const oyentes = new Set<OyenteAvisoGuardado>()
  return {
    publicar(aviso) {
      for (const o of [...oyentes]) o(aviso)
    },
    suscribir(oyente) {
      oyentes.add(oyente)
      return () => {
        oyentes.delete(oyente)
      }
    },
  }
}

/** Aviso del aviso de carga: qué decir según cuántas copias estaban dañadas (0 = nada). */
export function avisoDeCarga(copiasCorruptas: number): AvisoGuardadoActual | undefined {
  if (copiasCorruptas <= 0) return undefined
  return copiasCorruptas === 1
    ? { clave: 'guardado.copiaCorrupta', valores: {} }
    : { clave: 'guardado.copiasCorruptas', valores: { n: copiasCorruptas } }
}

export const avisoGuardado: CanalAvisoGuardado = crearCanalAvisoGuardado()
