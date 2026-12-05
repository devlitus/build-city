import { useEffect, useState } from 'preact/hooks'
import {
  LIMITES_SENSIBILIDAD,
  NIVELES_CALIDAD,
  type Ajustes as DatosAjustes,
  type CanalAjustes,
} from '../juego/ajustes'
import type { ControlArchivo } from '../juego/archivo-partida'
import { SeccionArchivo } from './SeccionArchivo'
import { t } from './textos'

const FUENTE = '"Inter", "Segoe UI", system-ui, sans-serif'

function Fila({ children }: { readonly children: preact.ComponentChildren }) {
  return (
    <label style={{ display: 'flex', flexDirection: 'column', gap: '6px', marginBottom: '14px' }}>
      {children}
    </label>
  )
}

/**
 * Panel de ajustes (sobre el título o la partida). Solo dibuja y envía los cambios al canal, que
 * los guarda y los aplica a la partida. Colores: variables `--ui-*`.
 */
export function Ajustes({
  canal,
  archivo,
}: {
  readonly canal: CanalAjustes
  /** Exportar e importar partida; sin él, el panel no los ofrece. */
  readonly archivo?: ControlArchivo | undefined
}) {
  const [, volverADibujar] = useState(0)
  useEffect(() => canal.suscribir(() => volverADibujar((n) => n + 1)), [canal])

  if (!canal.abierto) return null
  const a: DatosAjustes = canal.valor
  const cerrar = (): void => canal.cerrar()

  return (
    <div
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      ref={(el) => el?.focus()}
      aria-label={t('ajustes.titulo')}
      onKeyDown={(e) => {
        // Esc y O cierran el panel sin que el Modo Plano los reciba.
        if (e.code === 'Escape' || e.code === 'KeyO') {
          e.stopPropagation()
          cerrar()
        }
      }}
      style={{
        position: 'fixed',
        inset: '0',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'color-mix(in srgb, var(--ui-panel) 55%, transparent)',
        pointerEvents: 'auto',
        fontFamily: FUENTE,
        color: 'var(--ui-texto)',
        zIndex: 20,
      }}
    >
      <div
        style={{
          width: '380px',
          padding: '22px 24px',
          borderRadius: '12px',
          border: '1px solid var(--ui-linea)',
          background: 'var(--ui-panel)',
        }}
      >
        <h2 style={{ margin: '0 0 16px', fontSize: '20px', color: 'var(--ui-acento)' }}>
          {t('ajustes.titulo')}
        </h2>
        <Fila>
          <span>
            {t('ajustes.sensibilidad')}: {a.sensibilidad.toFixed(2)}×
          </span>
          <input
            type="range"
            min={LIMITES_SENSIBILIDAD.min}
            max={LIMITES_SENSIBILIDAD.max}
            step={0.05}
            value={a.sensibilidad}
            onInput={(e) => canal.fijar({ sensibilidad: Number(e.currentTarget.value) })}
          />
        </Fila>
        <Fila>
          <span>
            <input
              type="checkbox"
              checked={a.invertirRaton}
              onChange={(e) => canal.fijar({ invertirRaton: e.currentTarget.checked })}
            />{' '}
            {t('ajustes.invertirRaton')}
          </span>
        </Fila>
        <Fila>
          <span>{t('ajustes.calidad')}</span>
          <select
            value={a.calidad}
            onChange={(e) =>
              canal.fijar({ calidad: e.currentTarget.value as DatosAjustes['calidad'] })
            }
          >
            {NIVELES_CALIDAD.map((n) => (
              <option key={n} value={n}>
                {t(`ajustes.calidadNivel.${n}`)}
              </option>
            ))}
          </select>
          <small style={{ color: 'var(--ui-apagado)' }}>{t('ajustes.calidadAyuda')}</small>
        </Fila>
        <Fila>
          <span>
            {t('ajustes.volumen')}: {Math.round(a.volumen * 100)} %
          </span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={a.volumen}
            onInput={(e) => canal.fijar({ volumen: Number(e.currentTarget.value) })}
          />
        </Fila>
        <Fila>
          <span>
            <input
              type="checkbox"
              checked={a.pausarEnPlano}
              onChange={(e) => canal.fijar({ pausarEnPlano: e.currentTarget.checked })}
            />{' '}
            {t('ajustes.pausarEnPlano')}
          </span>
        </Fila>
        {archivo && <SeccionArchivo control={archivo} />}
        <button
          type="button"
          onClick={cerrar}
          style={{
            padding: '8px 18px',
            borderRadius: '8px',
            border: '1px solid var(--ui-linea)',
            background: 'var(--ui-acento)',
            color: 'var(--ui-panel)',
            fontFamily: FUENTE,
            fontWeight: 600,
            cursor: 'pointer',
          }}
        >
          {t('ajustes.cerrar')}
        </button>
      </div>
    </div>
  )
}
