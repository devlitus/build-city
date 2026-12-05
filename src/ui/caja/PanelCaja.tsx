import { useEffect, useState } from 'preact/hooks'
import type { ObjetoId } from '../../core/inventario'
import type { CanalPanelCaja } from '../../juego/panel-caja'
import type { FuenteDespacho } from '../fuente'
import { formatearMonedas } from '../hud/formato'
import { t } from '../textos'
import { datosPanelCaja } from './panel-caja'

const monedas = (n: number) => t('caja.monedas', { n: formatearMonedas(n) })

const estiloBoton = {
  padding: '3px 8px',
  borderRadius: '6px',
  border: '1px solid var(--ui-linea)',
  background: 'transparent',
  color: 'var(--ui-texto)',
  cursor: 'pointer',
  font: 'inherit',
} as const

const estiloFila = {
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '3px 0',
} as const

/**
 * Panel de la caja de envío (M8-T01): lo que llevas, lo depositado y el total previsto. Se abre
 * con E junto a la caja (canal `panelCaja`) y se cierra con E, Esc o el botón. Solo envía los
 * comandos `DepositarEnCaja` y `RetirarDeCaja`.
 */
export function PanelCaja({
  almacen,
  canal,
}: {
  readonly almacen: FuenteDespacho
  readonly canal: CanalPanelCaja
}) {
  const [abierto, setAbierto] = useState(canal.abierto)
  const [, refrescar] = useState(0)
  const [error, setError] = useState<string | undefined>(undefined)

  useEffect(
    () =>
      canal.suscribir((a) => {
        setAbierto(a)
        setError(undefined)
      }),
    [canal],
  )
  useEffect(() => almacen.suscribir(() => refrescar((n) => n + 1)), [almacen])

  if (!abierto) return null
  const d = datosPanelCaja(almacen.estado)

  const mover = (tipo: 'DepositarEnCaja' | 'RetirarDeCaja', objeto: ObjetoId, cantidad: number) => {
    const r = almacen.despachar({ tipo, objeto, cantidad }) as
      { ok: boolean; error?: string } | undefined
    setError(r && !r.ok && r.error ? r.error : undefined)
  }
  const textoError = (e: string) => {
    const clave = `caja.error.${e}`
    const texto = t(clave)
    return texto === clave ? undefined : texto
  }

  return (
    <div
      role="dialog"
      aria-label={t('caja.etiqueta')}
      style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '420px',
        padding: '14px 16px',
        borderRadius: '10px',
        border: '1px solid var(--ui-linea)',
        background: 'color-mix(in srgb, var(--ui-panel) 94%, transparent)',
        color: 'var(--ui-texto)',
        fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
        fontSize: '13px',
        pointerEvents: 'auto',
        userSelect: 'none',
      }}
    >
      <div style={{ fontSize: '16px', fontWeight: 600 }}>{t('caja.titulo')}</div>
      <div style={{ color: 'var(--ui-apagado)', margin: '2px 0 10px' }}>{t('caja.ayuda')}</div>

      <div style={{ fontWeight: 600 }}>{t('caja.enMano')}</div>
      {d.enMano.length === 0 && (
        <div style={{ color: 'var(--ui-apagado)' }}>{t('caja.vacioMano')}</div>
      )}
      {d.enMano.map((p) => (
        <div key={p.objeto} style={estiloFila}>
          <span style={{ flex: 1 }}>
            {t(`objetos.${p.objeto}`)} ×{p.cantidad}
          </span>
          <span style={{ color: 'var(--ui-apagado)' }}>
            {t('caja.precio', { precio: formatearMonedas(p.precio) })}
          </span>
          <button
            type="button"
            style={estiloBoton}
            onClick={() => mover('DepositarEnCaja', p.objeto, 1)}
          >
            {t('caja.depositar')} {t('caja.uno')}
          </button>
          <button
            type="button"
            style={estiloBoton}
            onClick={() => mover('DepositarEnCaja', p.objeto, p.cantidad)}
          >
            {t('caja.todo')}
          </button>
        </div>
      ))}

      <div style={{ fontWeight: 600, marginTop: '10px' }}>{t('caja.depositado')}</div>
      {d.depositado.length === 0 && (
        <div style={{ color: 'var(--ui-apagado)' }}>{t('caja.vacioCaja')}</div>
      )}
      {d.depositado.map((l) => (
        <div key={l.objeto} style={estiloFila}>
          <span style={{ flex: 1 }}>{t(`objetos.${l.objeto}`)}</span>
          <span style={{ color: 'var(--ui-acento)' }}>
            {t('caja.linea', {
              cantidad: l.cantidad,
              precio: formatearMonedas(l.precio),
              subtotal: formatearMonedas(l.subtotal),
            })}
          </span>
          <button
            type="button"
            style={estiloBoton}
            onClick={() => mover('RetirarDeCaja', l.objeto, 1)}
          >
            {t('caja.retirar')} {t('caja.uno')}
          </button>
          <button
            type="button"
            style={estiloBoton}
            onClick={() => mover('RetirarDeCaja', l.objeto, l.cantidad)}
          >
            {t('caja.todo')}
          </button>
        </div>
      ))}

      <div style={{ marginTop: '10px', color: 'var(--ui-acento)', fontWeight: 600 }}>
        {t('caja.total')}: {monedas(d.total)}
      </div>
      {error !== undefined && textoError(error) !== undefined && (
        <div role="alert" style={{ color: 'var(--ui-alerta)', marginTop: '6px' }}>
          {textoError(error)}
        </div>
      )}
      <div style={{ display: 'flex', marginTop: '10px' }}>
        <button
          type="button"
          style={{ ...estiloBoton, marginLeft: 'auto' }}
          onClick={() => canal.cerrar()}
        >
          {t('caja.cerrar')}
        </button>
      </div>
    </div>
  )
}
