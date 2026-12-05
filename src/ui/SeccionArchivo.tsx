import { useState } from 'preact/hooks'
import type { EstadoJuego } from '../core'
import type { ControlArchivo } from '../juego/archivo-partida'
import type { ResumenPartida } from '../save/archivo'
import { t } from './textos'

const FUENTE = '"Inter", "Segoe UI", system-ui, sans-serif'

const estiloBoton = {
  padding: '6px 14px',
  borderRadius: '8px',
  border: '1px solid var(--ui-linea)',
  background: 'var(--ui-panel)',
  color: 'var(--ui-texto)',
  fontFamily: FUENTE,
  cursor: 'pointer',
} as const

interface Pendiente {
  readonly estado: EstadoJuego
  readonly resumen: ResumenPartida
}

/**
 * Exportar e importar partida (dentro de Ajustes). Importar valida el archivo, muestra un resumen
 * y pide confirmación antes de sustituir la partida; un archivo inválido solo muestra el motivo.
 */
export function SeccionArchivo({ control }: { readonly control: ControlArchivo }) {
  const [pendiente, setPendiente] = useState<Pendiente | undefined>(undefined)
  const [error, setError] = useState<string | undefined>(undefined)
  const [ocupado, setOcupado] = useState(false)

  const alElegir = async (e: Event): Promise<void> => {
    const entrada = e.currentTarget as HTMLInputElement
    const archivo = entrada.files?.[0]
    entrada.value = '' // permite volver a elegir el mismo archivo
    setPendiente(undefined)
    setError(undefined)
    if (!archivo) return
    if (archivo.size > control.maxCaracteres * 4) {
      setError(t('archivo.motivo.demasiado-grande'))
      return
    }
    let texto: string
    try {
      texto = await archivo.text()
    } catch {
      setError(t('archivo.motivo.ilegible'))
      return
    }
    const r = control.validar(texto)
    if (r.tipo === 'ok') setPendiente({ estado: r.estado, resumen: r.resumen })
    else setError(t(`archivo.motivo.${r.motivo}`))
  }

  const confirmar = async (): Promise<void> => {
    if (!pendiente) return
    setOcupado(true)
    try {
      await control.aplicar(pendiente.estado)
    } catch {
      setError(t('archivo.falloGuardar'))
      setPendiente(undefined)
      setOcupado(false)
    }
  }

  return (
    <div
      style={{ margin: '4px 0 16px', paddingTop: '12px', borderTop: '1px solid var(--ui-linea)' }}
    >
      <div style={{ marginBottom: '8px' }}>{t('archivo.titulo')}</div>
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        {control.exportar && (
          <button type="button" style={estiloBoton} onClick={() => control.exportar?.()}>
            {t('archivo.exportar')}
          </button>
        )}
        <label style={estiloBoton}>
          {t('archivo.importar')}
          <input
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={(e) => void alElegir(e)}
          />
        </label>
      </div>
      {error !== undefined && (
        <p role="alert" style={{ margin: '10px 0 0', color: 'var(--ui-alerta)' }}>
          {error}
        </p>
      )}
      {pendiente && (
        <div
          role="alertdialog"
          style={{
            marginTop: '10px',
            padding: '10px 12px',
            borderRadius: '8px',
            border: '1px solid var(--ui-alerta)',
          }}
        >
          <p style={{ margin: '0 0 6px' }}>
            {t('archivo.resumen', { dia: pendiente.resumen.dia, dinero: pendiente.resumen.dinero })}
          </p>
          <p style={{ margin: '0 0 10px', color: 'var(--ui-apagado)' }}>
            {t('archivo.advertencia')}
          </p>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button
              type="button"
              disabled={ocupado}
              style={{ ...estiloBoton, background: 'var(--ui-acento)', color: 'var(--ui-panel)' }}
              onClick={() => void confirmar()}
            >
              {t('archivo.confirmar')}
            </button>
            <button
              type="button"
              disabled={ocupado}
              style={estiloBoton}
              onClick={() => setPendiente(undefined)}
            >
              {t('archivo.cancelar')}
            </button>
          </div>
        </div>
      )}
    </div>
  )
}
