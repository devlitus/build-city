import { useEffect, useState } from 'preact/hooks'
import type { CanalAvisoGuardado } from '../../juego/aviso-guardado'
import { t } from '../textos'
import { SEGUNDOS_AVISO } from './texto-aviso'

/** Aviso del guardado (copia dañada, fallo al guardar) en la parte alta del HUD, unos segundos. */
export function AvisoGuardado({ canal }: { readonly canal: CanalAvisoGuardado }) {
  const [texto, setTexto] = useState<string | undefined>(undefined)

  useEffect(() => {
    let temporizador: ReturnType<typeof setTimeout> | undefined
    const quitar = canal.suscribir((aviso) => {
      setTexto(t(aviso.clave, aviso.valores))
      clearTimeout(temporizador)
      temporizador = setTimeout(() => setTexto(undefined), SEGUNDOS_AVISO * 1000 * 2)
    })
    return () => {
      quitar()
      clearTimeout(temporizador)
    }
  }, [canal])

  if (texto === undefined) return null
  return (
    <div
      role="alert"
      style={{
        position: 'fixed',
        top: '58px',
        left: '50%',
        transform: 'translateX(-50%)',
        padding: '8px 14px',
        borderRadius: '10px',
        border: '1px solid var(--ui-alerta)',
        background: 'color-mix(in srgb, var(--ui-panel) 85%, transparent)',
        color: 'var(--ui-texto)',
        fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
        fontSize: '14px',
        pointerEvents: 'none',
        userSelect: 'none',
      }}
    >
      {texto}
    </div>
  )
}
