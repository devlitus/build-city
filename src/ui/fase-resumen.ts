import { CONFIG_DESMAYO, type ConfigDesmayo } from './hud/fundido-desmayo'

/**
 * Fases de la pantalla del resumen: sube el negro, se muestra el resumen (hasta que el jugador
 * continúa) y se destapa el amanecer. Los tiempos son los del fundido del desmayo (`data/desmayo.json`).
 */
export type FaseResumen = 'entrando' | 'mostrando' | 'saliendo'

/** Opacidad (0..1) de la capa negra `s` segundos después de empezar la fase. */
export function opacidadResumen(
  fase: FaseResumen,
  s: number,
  c: ConfigDesmayo = CONFIG_DESMAYO,
): number {
  if (fase === 'mostrando') return 1
  if (fase === 'entrando')
    return c.fundidoASegundos <= 0 ? 1 : Math.min(1, Math.max(0, s / c.fundidoASegundos))
  return c.fundidoDeSegundos <= 0 ? 0 : Math.min(1, Math.max(0, 1 - s / c.fundidoDeSegundos))
}

/**
 * Fase a la que se pasa cuando ha transcurrido `s` en la actual: tras subir el negro se muestra
 * el resumen; tras destapar, `null` (se cierra). `mostrando` solo termina al continuar el jugador.
 */
export function faseSiguiente(
  fase: FaseResumen,
  s: number,
  c: ConfigDesmayo = CONFIG_DESMAYO,
): FaseResumen | null | undefined {
  if (fase === 'entrando') return s >= c.fundidoASegundos ? 'mostrando' : undefined
  if (fase === 'saliendo') return s >= c.fundidoDeSegundos ? null : undefined
  return undefined
}
