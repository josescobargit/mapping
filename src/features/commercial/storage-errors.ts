export function commercialErrorMessage(error: unknown, fallback = 'No se pudo completar la operación. Reintenta.'): string {
 const name = error && typeof error === 'object' && 'name' in error ? error.name : ''
 if (name === 'QuotaExceededError') return 'No hay espacio suficiente en este dispositivo. No borres los datos de APP MAPEO: conserva los pendientes, libera espacio de otros archivos y reintenta con conexión.'
 if (name === 'SecurityError' || name === 'InvalidStateError') return 'El navegador no permite guardar el respaldo local. Usa una ventana normal con almacenamiento habilitado. Conserva lo que ingresaste y reintenta; la visita aún no está guardada.'
 return error instanceof Error ? error.message : fallback
}
