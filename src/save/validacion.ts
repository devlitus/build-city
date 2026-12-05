import { VERSION_FORMATO, type EstadoJuego } from '../core'
import { ErrorGuardado, type Documento } from './documento'
import { migrar } from './migraciones'

/**
 * Del documento (ya con forma y suma comprobadas) al estado listo para jugar: migra y comprueba
 * la versión del estado y los campos básicos. Lo usan la carga y la importación, para que ambas
 * acepten y rechacen lo mismo. Lanza `ErrorGuardado`.
 */
export function estadoDeDocumento(documento: Documento): EstadoJuego {
  const estado = migrar(documento.estado, documento.version)
  if (
    estado['versionFormato'] !== VERSION_FORMATO ||
    !Number.isSafeInteger(estado['dia']) ||
    typeof estado['dinero'] !== 'number' ||
    !Number.isFinite(estado['dinero'])
  ) {
    throw new ErrorGuardado('estado-invalido', 'La partida guardada no tiene un formato válido.')
  }
  return estado as unknown as EstadoJuego
}
