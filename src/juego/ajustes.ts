import * as v from 'valibot'
import ajustesJson from '../../data/ajustes.json'
import calidadJson from '../../data/calidad.json'

const fraccion = v.pipe(v.number(), v.finite(), v.minValue(0), v.maxValue(1))
const estrictoPositivo = v.pipe(v.number(), v.finite(), v.gtValue(0))

const esquemaNivel = v.object({
  sombras: v.object({
    activas: v.boolean(),
    mapa: v.pipe(v.number(), v.integer(), v.minValue(64)),
  }),
  /** Factor sobre la niebla y el plano lejano de la cámara. */
  distancia: estrictoPositivo,
  /** Fracción de matas de hierba que se dibujan. */
  densidadHierba: fraccion,
  /** Metros a los que se dibuja la hierba. */
  radioHierba: estrictoPositivo,
})

/** Esquema de `data/calidad.json`: un nivel por nombre. */
export const esquemaCalidad = v.object({
  bajo: esquemaNivel,
  medio: esquemaNivel,
  alto: esquemaNivel,
})

export type NivelCalidad = keyof v.InferOutput<typeof esquemaCalidad>
export type ConfigCalidad = v.InferOutput<typeof esquemaNivel>

export const NIVELES_CALIDAD: readonly NivelCalidad[] = ['bajo', 'medio', 'alto']

/** Ajustes del jugador (aparte de la partida). */
export interface Ajustes {
  /** Factor sobre la sensibilidad base del ratón (1 = la de `data/camara.json`). */
  readonly sensibilidad: number
  readonly invertirRaton: boolean
  readonly calidad: NivelCalidad
  /** 0–1. Se guarda aunque aún no haya sonido. */
  readonly volumen: number
  readonly pausarEnPlano: boolean
}

const esquemaAjustesDatos = v.object({
  defecto: v.object({
    sensibilidad: estrictoPositivo,
    invertirRaton: v.boolean(),
    calidad: v.picklist(NIVELES_CALIDAD),
    volumen: fraccion,
    pausarEnPlano: v.boolean(),
  }),
  sensibilidad: v.object({ min: estrictoPositivo, max: estrictoPositivo }),
})

function validar<T>(esquema: v.GenericSchema<unknown, T>, json: unknown, nombre: string): T {
  const r = v.safeParse(esquema, json)
  if (!r.success)
    throw new Error(`${nombre} inválido: ${r.issues.map((i) => i.message).join('; ')}`)
  return r.output
}

/** Valida un JSON de calidad; lanza si no cumple el esquema. */
export function cargarCalidad(json: unknown): Readonly<Record<NivelCalidad, ConfigCalidad>> {
  return validar(esquemaCalidad, json, 'Calidad')
}

const DATOS_AJUSTES = validar(esquemaAjustesDatos, ajustesJson, 'Ajustes')
const CALIDADES = cargarCalidad(calidadJson)

/** Ajustes por defecto (de `data/ajustes.json`). */
export const AJUSTES_POR_DEFECTO: Ajustes = DATOS_AJUSTES.defecto
/** Límites de la sensibilidad (factor). */
export const LIMITES_SENSIBILIDAD = DATOS_AJUSTES.sensibilidad

/** Configuración gráfica de un nivel de calidad. */
export function configuracionCalidad(nivel: NivelCalidad): ConfigCalidad {
  return CALIDADES[nivel]
}

const esNivel = (x: unknown): x is NivelCalidad =>
  typeof x === 'string' && (NIVELES_CALIDAD as readonly string[]).includes(x)

function numero(x: unknown, defecto: number, min: number, max: number): number {
  if (typeof x !== 'number' || !Number.isFinite(x)) return defecto
  return Math.min(max, Math.max(min, x))
}

/**
 * Convierte cualquier valor en unos ajustes válidos (pura): lo que falta o tiene el tipo
 * equivocado toma el valor por defecto y los números fuera de rango se limitan.
 */
export function normalizarAjustes(crudo: unknown): Ajustes {
  const d = AJUSTES_POR_DEFECTO
  const o: Record<string, unknown> =
    typeof crudo === 'object' && crudo !== null ? (crudo as Record<string, unknown>) : {}
  return {
    sensibilidad: numero(
      o.sensibilidad,
      d.sensibilidad,
      LIMITES_SENSIBILIDAD.min,
      LIMITES_SENSIBILIDAD.max,
    ),
    invertirRaton: typeof o.invertirRaton === 'boolean' ? o.invertirRaton : d.invertirRaton,
    calidad: esNivel(o.calidad) ? o.calidad : d.calidad,
    volumen: numero(o.volumen, d.volumen, 0, 1),
    pausarEnPlano: typeof o.pausarEnPlano === 'boolean' ? o.pausarEnPlano : d.pausarEnPlano,
  }
}

/** Clave de `localStorage` de los ajustes (distinta de la de la partida). */
export const CLAVE_AJUSTES = 'raices3d.ajustes'

/** Lo mínimo que se usa de `Storage`. */
export interface Almacenamiento {
  getItem(clave: string): string | null
  setItem(clave: string, valor: string): void
}

/** Lee los ajustes guardados; por defecto si falta, está dañado o el almacenamiento falla. */
export function leerAjustes(almacenamiento: Almacenamiento | undefined): Ajustes {
  try {
    const texto = almacenamiento?.getItem(CLAVE_AJUSTES)
    if (!texto) return AJUSTES_POR_DEFECTO
    return normalizarAjustes(JSON.parse(texto) as unknown)
  } catch {
    return AJUSTES_POR_DEFECTO
  }
}

/** Guarda los ajustes; ignora los fallos (cuota, modo privado). Devuelve si se guardó. */
export function guardarAjustes(almacenamiento: Almacenamiento | undefined, a: Ajustes): boolean {
  try {
    almacenamiento?.setItem(CLAVE_AJUSTES, JSON.stringify(a))
    return almacenamiento !== undefined
  } catch {
    return false
  }
}

export type OyenteAjustes = () => void

/** Estado de los ajustes y de si el panel está abierto; la UI y la partida se suscriben. */
export interface CanalAjustes {
  readonly valor: Ajustes
  readonly abierto: boolean
  /** Cambia ajustes (se normalizan y se guardan). */
  fijar(parcial: Partial<Ajustes>): void
  abrir(): void
  cerrar(): void
  alternar(): void
  suscribir(oyente: OyenteAjustes): () => void
}

export function crearCanalAjustes(almacenamiento?: Almacenamiento): CanalAjustes {
  let valor = leerAjustes(almacenamiento)
  let abierto = false
  const oyentes = new Set<OyenteAjustes>()
  const avisar = (): void => {
    for (const o of [...oyentes]) o()
  }
  const poner = (a: boolean): void => {
    if (a === abierto) return
    abierto = a
    avisar()
  }
  return {
    get valor() {
      return valor
    },
    get abierto() {
      return abierto
    },
    fijar(parcial) {
      valor = normalizarAjustes({ ...valor, ...parcial })
      guardarAjustes(almacenamiento, valor)
      avisar()
    },
    abrir: () => poner(true),
    cerrar: () => poner(false),
    alternar: () => poner(!abierto),
    suscribir(oyente) {
      oyentes.add(oyente)
      return () => {
        oyentes.delete(oyente)
      }
    },
  }
}

function almacenamientoLocal(): Almacenamiento | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage
  } catch {
    return undefined
  }
}

/** Sensibilidad real del ratón (rad/px): la base de `data/camara.json` por el factor del jugador. */
export function sensibilidadEfectiva(base: number, factor: number): number {
  return base * factor
}

/** Movimiento vertical del ratón tras aplicar la inversión (pura). */
export function movimientoVertical(dy: number, invertir: boolean): number {
  return invertir ? -dy : dy
}

/** Canal único de la aplicación, con `localStorage`. */
export const canalAjustes: CanalAjustes = crearCanalAjustes(almacenamientoLocal())
