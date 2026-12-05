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
  // Último aviso publicado sin nadie escuchando (p. ej. al cargar antes de montar la interfaz):
  // se entrega al primer oyente que se suscriba.
  let pendiente: AvisoGuardadoActual | undefined
  return {
    publicar(aviso) {
      if (oyentes.size === 0) {
        pendiente = aviso
        return
      }
      for (const o of [...oyentes]) o(aviso)
    },
    suscribir(oyente) {
      oyentes.add(oyente)
      if (pendiente !== undefined) {
        const aviso = pendiente
        pendiente = undefined
        oyente(aviso)
      }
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
