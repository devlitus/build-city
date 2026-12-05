import { useEffect, useRef, useState } from 'preact/hooks'
import type { FuenteDespacho } from './fuente'
import { faseSiguiente, opacidadResumen, type FaseResumen } from './fase-resumen'
import { esCambioDeDia, resumenNoche, type ResumenNoche } from './resumen'
import { t } from './textos'

interface Pantalla {
  readonly fase: FaseResumen
  readonly resumen: ResumenNoche
}

/** Teclas que cierran el resumen (continuar). El resto no llega al juego mientras se muestra. */
const TECLAS_CONTINUAR = new Set(['Enter', 'NumpadEnter', 'KeyE', 'Space'])

const colorLinea = {
  venta: 'var(--ui-acento)',
  'venta-linea': 'var(--ui-apagado)',
  obra: 'var(--ui-texto)',
  listo: 'var(--ui-sube)',
  marchita: 'var(--ui-baja)',
} as const

/**
 * Pantalla del cambio de día (M8-T02): al dormir o desmayarse sube el negro, muestra el resumen de
 * la noche (solo a partir de los eventos del núcleo) y, al continuar, se destapa el amanecer.
 * Mientras se muestra, el reloj y el personaje quedan quietos con `Pausar`/`Reanudar` (solo se
 * reanuda si fue ella quien pausó) y el teclado no llega al juego.
 */
export function ResumenDia({ almacen }: { readonly almacen: FuenteDespacho }) {
  const [pantalla, setPantalla] = useState<Pantalla | undefined>(undefined)
  const [opacidad, setOpacidad] = useState(0)
  const pausadaPorMi = useRef(false)
  const abierta = pantalla !== undefined
  const fase = pantalla?.fase

  useEffect(
    () =>
      almacen.suscribir((n) => {
        if (!n.ok || !esCambioDeDia(n.eventos)) return
        if (!almacen.estado.pausado) {
          pausadaPorMi.current = true
          almacen.despachar({ tipo: 'Pausar' })
        }
        setOpacidad(0)
        setPantalla({ fase: 'entrando', resumen: resumenNoche(n.eventos) })
      }),
    [almacen],
  )

  // Anima el negro de la fase actual y pasa a la siguiente cuando toca.
  useEffect(() => {
    if (fase === undefined) return
    const inicio = performance.now()
    let cuadro = 0
    const paso = (ahora: number) => {
      const s = (ahora - inicio) / 1000
      setOpacidad(opacidadResumen(fase, s))
      const sig = faseSiguiente(fase, s)
      if (sig === null) {
        setPantalla(undefined)
        return
      }
      if (sig !== undefined) {
        setPantalla((p) => (p ? { ...p, fase: sig } : p))
        return
      }
      if (fase !== 'mostrando') cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [fase])

  const continuar = () => {
    if (pantalla?.fase !== 'mostrando') return
    if (pausadaPorMi.current) {
      pausadaPorMi.current = false
      almacen.despachar({ tipo: 'Reanudar' })
    }
    setPantalla({ ...pantalla, fase: 'saliendo' })
  }
  const continuarRef = useRef(continuar)
  continuarRef.current = continuar

  // Mientras está abierta, el teclado es solo suyo (fase de captura: no llega a las demás teclas).
  useEffect(() => {
    if (!abierta) return
    const alPulsar = (e: KeyboardEvent) => {
      e.stopPropagation()
      e.preventDefault()
      if (!e.repeat && TECLAS_CONTINUAR.has(e.code)) continuarRef.current()
    }
    window.addEventListener('keydown', alPulsar, true)
    return () => window.removeEventListener('keydown', alPulsar, true)
  }, [abierta])

  if (pantalla === undefined) return null
  const { resumen } = pantalla
  const mostrando = pantalla.fase === 'mostrando'
  return (
    <div
      role="dialog"
      aria-label={t('resumen.etiqueta')}
      style={{
        position: 'fixed',
        inset: 0,
        background: `color-mix(in srgb, var(--ui-panel) ${Math.round(opacidad * 100)}%, transparent)`,
        pointerEvents: 'auto',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: 'var(--ui-texto)',
        fontFamily: '"Inter", "Segoe UI", system-ui, sans-serif',
        fontSize: '14px',
        userSelect: 'none',
      }}
    >
      {mostrando && (
        <div style={{ minWidth: '320px', maxWidth: '460px' }}>
          <div style={{ fontSize: '22px', fontWeight: 600, color: 'var(--ui-acento)' }}>
            {resumen.desmayo ? t('resumen.tituloDesmayo') : t('resumen.titulo')}
          </div>
          <div style={{ margin: '12px 0' }}>
            {resumen.lineas.length === 0 && (
              <div style={{ color: 'var(--ui-apagado)' }}>{t('resumen.nada')}</div>
            )}
            {resumen.lineas.map((l, i) => (
              <div
                key={i}
                style={{
                  color: colorLinea[l.tipo],
                  padding: '2px 0',
                  marginLeft: l.tipo === 'venta-linea' ? '14px' : 0,
                }}
              >
                {l.texto}
              </div>
            ))}
          </div>
          <button
            type="button"
            onClick={continuar}
            style={{
              padding: '5px 12px',
              borderRadius: '6px',
              border: '1px solid var(--ui-linea)',
              background: 'transparent',
              color: 'var(--ui-texto)',
              cursor: 'pointer',
              font: 'inherit',
            }}
          >
            {t('resumen.continuar')}
          </button>
        </div>
      )}
    </div>
  )
}
