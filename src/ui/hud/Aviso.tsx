import { useEffect, useState } from 'preact/hooks'
import type { FuenteEstado } from '../fuente'
import type { CanalPanelCaja } from '../../juego/panel-caja'
import { avisoContextual, textoRecogida } from './aviso-contextual'
import { SEGUNDOS_AVISO } from './texto-aviso'

const ESTILO = {
  position: 'fixed',
  left: '50%',
  transform: 'translateX(-50%)',
  padding: '6px 12px',
  borderRadius: '10px',
  border: '1px solid var(--ui-linea)',
  background: 'color-mix(in srgb, var(--ui-panel) 85%, transparent)',
  color: 'var(--ui-texto)',
  fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
  fontSize: '14px',
  pointerEvents: 'none',
  userSelect: 'none',
} as const

/**
 * Aviso contextual (encima de la barra de herramientas) y mensaje flotante al recoger.
 * Solo dibuja: el texto lo deciden `avisoContextual` y `textoRecogida`. El aviso se recalcula en
 * cada notificación del almacén.
 */
export function Aviso({
  almacen,
  caja,
}: {
  readonly almacen: FuenteEstado
  /** Canal del panel de la caja: con el panel abierto el aviso es «E — Cerrar». */
  readonly caja?: Pick<CanalPanelCaja, 'abierto' | 'suscribir'>
}) {
  const [aviso, setAviso] = useState<string | undefined>(() =>
    avisoContextual(almacen.estado, caja?.abierto),
  )
  const [recogida, setRecogida] = useState<string | undefined>(undefined)

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined
    const recalcular = () => setAviso(avisoContextual(almacen.estado, caja?.abierto))
    recalcular()
    const quitarCaja = caja?.suscribir(recalcular)
    const quitar = almacen.suscribir((n) => {
      // Barato y siempre coherente con el comando; Preact no repinta si el texto no cambia.
      recalcular()
      const texto = textoRecogida(n)
      if (texto !== undefined) {
        setRecogida(texto)
        clearTimeout(temporizador)
        temporizador = setTimeout(() => setRecogida(undefined), SEGUNDOS_AVISO * 1000)
      }
    })
    return () => {
      quitar()
      quitarCaja?.()
      clearTimeout(temporizador)
    }
  }, [almacen])

  return (
    <>
      {recogida !== undefined && (
        <div role="status" style={{ ...ESTILO, bottom: '120px', color: 'var(--ui-acento)' }}>
          {recogida}
        </div>
      )}
      {aviso !== undefined && (
        <div role="status" style={{ ...ESTILO, bottom: '82px' }}>
          {aviso}
        </div>
      )}
    </>
  )
}
