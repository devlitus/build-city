import type { CanalAjustes } from '../juego/ajustes'
import { t } from './textos'

export interface PropiedadesTitulo {
  /** ¿Hay una partida guardada que continuar? */
  readonly puedeContinuar: boolean
  readonly alNuevaPartida: () => void
  readonly alContinuar: () => void
  readonly canalAjustes: CanalAjustes
}

const FUENTE = '"Inter", "Segoe UI", system-ui, sans-serif'

function Boton({
  texto,
  alPulsar,
  principal = false,
  desactivado = false,
}: {
  readonly texto: string
  readonly alPulsar: () => void
  readonly principal?: boolean
  readonly desactivado?: boolean
}) {
  return (
    <button
      type="button"
      disabled={desactivado}
      onClick={alPulsar}
      style={{
        minWidth: '220px',
        padding: '12px 20px',
        borderRadius: '10px',
        border: '1px solid var(--ui-linea)',
        background: principal ? 'var(--ui-acento)' : 'var(--ui-panel)',
        color: principal ? 'var(--ui-panel)' : 'var(--ui-texto)',
        fontFamily: FUENTE,
        fontSize: '16px',
        fontWeight: 600,
        cursor: desactivado ? 'not-allowed' : 'pointer',
        opacity: desactivado ? 0.45 : 1,
      }}
    >
      {texto}
    </button>
  )
}

/** Pantalla de título: nueva partida, continuar (si hay guardado) y ajustes. Solo dibuja. */
export function Titulo({
  puedeContinuar,
  alNuevaPartida,
  alContinuar,
  canalAjustes,
}: PropiedadesTitulo) {
  return (
    <div
      style={{
        position: 'fixed',
        inset: '0',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        gap: '12px',
        background: 'var(--ui-panel)',
        color: 'var(--ui-texto)',
        fontFamily: FUENTE,
        pointerEvents: 'auto',
        userSelect: 'none',
      }}
    >
      <h1 style={{ margin: 0, fontSize: '56px', color: 'var(--ui-acento)' }}>
        {t('titulo.nombre')}
      </h1>
      <p style={{ margin: '0 0 28px', color: 'var(--ui-apagado)' }}>{t('titulo.subtitulo')}</p>
      <Boton principal texto={t('titulo.nuevaPartida')} alPulsar={alNuevaPartida} />
      {puedeContinuar && <Boton texto={t('titulo.continuar')} alPulsar={alContinuar} />}
      <Boton texto={t('titulo.ajustes')} alPulsar={() => canalAjustes.abrir()} />
    </div>
  )
}
