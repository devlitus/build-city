import { crearEstadoInicial, type EstadoJuego } from './core'
import { canalAjustes } from './juego/ajustes'
import { enlazarAjustes, instalarTeclaAjustes } from './juego/enlazar-ajustes'
import { crearAlmacen } from './juego/almacen'
import { iniciarBucle } from './juego/bucle'
import { CONFIG_BUCLE } from './juego/config-bucle'
import { panelCaja } from './juego/panel-caja'
import {
  crearTeclas,
  instalarAccionE,
  direccionRelativa,
  instalarEleccionHerramienta,
  instalarEntrada,
  instalarUsoHerramienta,
} from './juego/entrada'
import { instalarTeclasHerramientaPlano, herramientaPlano } from './juego/herramienta-plano'
import { enlazarConstruccion } from './juego/colocacion'
import { enlazarEdicion } from './juego/edicion-plano'
import { edificioElegido } from './juego/edificio-elegido'
import { instalarEleccionSemilla } from './juego/semillas'
import { instalarTeclaModo } from './juego/modo'
import { instalarTeclasTiempo } from './juego/tiempo'
import { avisoGuardado } from './juego/aviso-guardado'
import {
  CLAVE_CONTINUAR_AL_RECARGAR,
  crearControlArchivo,
  descargarJson,
} from './juego/archivo-partida'
import { cargarPartida, guardadoDelNavegador, hayPartida } from './juego/partida'
import { instalarAutoguardado } from './save/autoguardado'
import { montarTitulo, montarUi } from './ui/montar'
import type { CamaraDepuracion } from './world/camaras/depuracion'
import { crearEscena } from './world/escena'

/** Semilla provisional de la nueva partida hasta que exista la elección de semilla. */
const SEMILLA_PROVISIONAL = 1

/**
 * Crea la partida (almacén, escena, entrada, interfaz y bucle) a partir de un estado. Se llama al
 * elegir en el título, no antes: hasta entonces no hay escena ni bucle.
 */
function iniciarPartida(contenedor: HTMLElement, estado: EstadoJuego): void {
  const almacen = crearAlmacen(estado)
  const escena = crearEscena(contenedor, almacen)

  // Guarda al dormir o desmayarse, fuera del despacho del comando (no bloquea el juego).
  instalarAutoguardado(almacen, guardadoDelNavegador(), () =>
    avisoGuardado.publicar({ clave: 'guardado.fallo', valores: {} }),
  )
  const { dibujar, camara, renderer } = escena

  let contarFps: (() => void) | undefined
  if (import.meta.env.DEV) {
    void import('./world/contador-fps').then((m) => {
      contarFps = m.crearContadorFps(contenedor, renderer.info)
    })
  }

  // Solo desarrollo: F8 mejora la regadera (provisional hasta M8), F7 llena la granja
  // y F9 llena el valle de vallas y caminos.
  if (import.meta.env.DEV) {
    void import('./juego/depuracion-regadera').then((m) => m.instalarAtajoRegadera(almacen))
    void import('./juego/depuracion').then((m) => m.instalarAtajosDepuracion(almacen))
    void import('./juego/depuracion-vallas').then((m) => m.instalarAtajoVallasCaminos(almacen))
  }

  // Con F2 manda la cámara libre de depuración: la de tercera persona se detiene y WASD solo
  // mueve la cámara libre (el personaje se queda quieto).
  let camaraLibre: CamaraDepuracion | undefined
  let ultimo = performance.now()
  if (import.meta.env.DEV) {
    void import('./world/camaras/depuracion').then((m) => {
      camaraLibre = m.crearCamaraDepuracion(camara, renderer.domElement)
    })
  }

  // Se guarda para quitar el oyente al volver al menú (aún sin usar).
  const quitarTeclasTiempo = instalarTeclasTiempo(almacen)
  void quitarTeclasTiempo
  instalarEleccionHerramienta(almacen)
  instalarEleccionSemilla(almacen)
  instalarUsoHerramienta(
    almacen,
    renderer.domElement,
    () => document.pointerLockElement === renderer.domElement,
    window,
    () => panelCaja.abierto,
  )
  // Caja de envío: E la abre junto a ella (liberando el ratón); capturar el ratón la cierra.
  instalarAccionE(almacen, panelCaja, () => document.exitPointerLock())
  document.addEventListener('pointerlockchange', () => {
    if (document.pointerLockElement) panelCaja.cerrar()
  })
  instalarTeclaModo(almacen)
  instalarTeclaAjustes(canalAjustes)
  instalarTeclasHerramientaPlano(almacen)
  enlazarConstruccion(edificioElegido, herramientaPlano)
  enlazarEdicion(herramientaPlano)
  const teclas = crearTeclas()
  instalarEntrada(window, teclas)
  const ui = document.getElementById('ui')
  if (ui) {
    montarUi(
      ui,
      almacen,
      crearControlArchivo({
        guardado: guardadoDelNavegador(),
        estadoActual: () => almacen.estado,
        ahora: () => Date.now(),
        descargar: descargarJson,
        // Reiniciar en caliente exigiría desmontar escena, bucle y oyentes (aún sin teardown):
        // se recarga la página y el título continúa solo con la partida recién guardada.
        alAplicar: () => {
          sessionStorage.setItem(CLAVE_CONTINUAR_AL_RECARGAR, '1')
          location.reload()
        },
      }),
    )
  }
  enlazarAjustes(canalAjustes, {
    almacen,
    escena,
    liberarPuntero: () => {
      if (document.pointerLockElement) document.exitPointerLock()
    },
  })

  iniciarBucle({
    almacen,
    // En cada paso fijo: guarda la posición previa (para interpolar) y envía el movimiento.
    alPaso: () => {
      escena.marcarPaso()
      if (camaraLibre?.activa || canalAjustes.abierto) return
      const { dx, dy } = direccionRelativa(teclas, escena.yawCamara())
      if (dx === 0 && dy === 0) return
      almacen.despachar({
        tipo: 'MoverPersonaje',
        dx,
        dy,
        ms: CONFIG_BUCLE.pasoFijoMs,
        corre: teclas.correr,
      })
    },
    dibujar: (alfa) => {
      const ahora = performance.now()
      escena.fijarCamaraSeguimiento(!camaraLibre?.activa)
      camaraLibre?.actualizar((ahora - ultimo) / 1000)
      ultimo = ahora
      dibujar(alfa)
      contarFps?.()
    },
  })
}

/** Carga la partida guardada; si falla avisa y devuelve `undefined` (el título sigue). */
async function cargarOAvisar(): Promise<EstadoJuego | undefined> {
  try {
    return await cargarPartida()
  } catch {
    avisoGuardado.publicar({ clave: 'guardado.falloCarga', valores: {} })
    return undefined
  }
}

async function arrancar(contenedor: HTMLElement): Promise<void> {
  Object.assign(contenedor.style, { position: 'fixed', inset: '0' })
  const ui = document.getElementById('ui')
  const empezar = (estado: EstadoJuego): void => {
    iniciarPartida(contenedor, estado)
  }
  const nueva = (): void => empezar(crearEstadoInicial({ semilla: SEMILLA_PROVISIONAL }))
  if (!ui) {
    nueva()
    return
  }

  // Tras importar una partida en juego se recarga la página: se continúa sin pasar por el título.
  if (sessionStorage.getItem(CLAVE_CONTINUAR_AL_RECARGAR) !== null) {
    sessionStorage.removeItem(CLAVE_CONTINUAR_AL_RECARGAR)
    const estado = await cargarOAvisar()
    if (estado) {
      empezar(estado)
      return
    }
  }

  const puedeContinuar = await hayPartida()
  const continuar = (estado: EstadoJuego): void => {
    quitarTitulo()
    canalAjustes.cerrar()
    empezar(estado)
  }
  const quitarTitulo = montarTitulo(
    ui,
    {
      puedeContinuar,
      alContinuar: () => {
        void cargarOAvisar().then((estado) => {
          if (estado) continuar(estado)
        })
      },
      alNuevaPartida: () => {
        quitarTitulo()
        nueva()
      },
    },
    crearControlArchivo({
      guardado: guardadoDelNavegador(),
      ahora: () => Date.now(),
      descargar: descargarJson,
      alAplicar: continuar,
    }),
  )
}

const contenedor = document.getElementById('juego')
if (contenedor) void arrancar(contenedor)
