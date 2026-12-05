import { CONFIG_TIEMPO } from '../core'
import { ErrorGuardado, VERSION_DOCUMENTO } from './documento'

type Bruto = Record<string, unknown>

/** Migración `n → n+1`: recibe el estado de la versión n y devuelve el de la n+1 (sin mutar). */
export type Migracion = (estado: Bruto) => Bruto

/**
 * Registro de migraciones: la clave es la versión de origen. Para subir `VERSION_DOCUMENTO`,
 * añade aquí la entrada `n → n+1`; `guardado.test.ts` comprueba que no falta ninguna.
 */
export const MIGRACIONES: Readonly<Record<number, Migracion>> = {
  // v1 → v2 (plantilla): completa los campos opcionales con su valor por defecto. El campo
  // `caja` (M8-T01) es opcional con «ausente = vacía», así que no hace falta tocarlo.
  1: (estado) => {
    const casillas = typeof estado['zonas'] === 'string' ? estado['zonas'].length : 0
    return {
      ...estado,
      versionFormato: 12, // literal: el formato del estado en v2, no el vigente
      pausarEnPlano: estado['pausarEnPlano'] ?? CONFIG_TIEMPO.pausarEnPlano,
      nivelRegadera: estado['nivelRegadera'] ?? 1,
      caminos: estado['caminos'] ?? '.'.repeat(casillas),
      vallas: estado['vallas'] ?? '.'.repeat(casillas),
    }
  },
}

/** Lleva el estado de la versión `desde` a la `hasta` encadenando migraciones. */
export function migrar(
  estado: unknown,
  desde: number,
  hasta: number = VERSION_DOCUMENTO,
  registro: Readonly<Record<number, Migracion>> = MIGRACIONES,
): Bruto {
  if (!Number.isInteger(desde) || desde < 1 || desde > hasta) {
    throw new ErrorGuardado(
      'version-desconocida',
      `La partida es de una versión desconocida (${desde}); esta versión del juego llega hasta la ${hasta}.`,
    )
  }
  if (typeof estado !== 'object' || estado === null) {
    throw new ErrorGuardado('estado-invalido', 'La partida guardada no contiene un estado válido.')
  }
  let actual = estado as Bruto
  for (let v = desde; v < hasta; v++) {
    const paso = registro[v]
    if (paso === undefined) {
      throw new ErrorGuardado(
        'migracion-ausente',
        `Falta la migración de la versión ${v} a la ${v + 1}.`,
      )
    }
    actual = paso(actual)
  }
  return actual
}
