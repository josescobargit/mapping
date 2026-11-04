# APP MAPEO — Aceptación funcional RC2

Esta rama conserva la versión `20261103-functional-rc2` validada en un banco local nuevo y aislado. Guardar o enviar esta rama no autoriza un despliegue, aplicar migraciones en cloud ni habilitar trabajadores reales.

## Cambios

- Administración de identidades ficticias desde la interfaz: alta inactiva, asignación explícita de rol y territorio, supervisión, suspensión/desactivación y entrega privada de acceso individual de un solo uso.
- Backend administrativo compartido entre el adaptador local y el Worker. La clave privilegiada se obtiene exclusivamente del entorno del servidor. Se comprueban sesión, administrador global vigente, origen e intención auditable antes de aprovisionar.
- Mapa autenticado con cartografía OpenStreetMap local de Quito y Guayaquil. Los establecimientos y las actividades se consultan con el alcance autorizado en Supabase; la geometría pública se conserva separada de la información operativa.
- Tres migraciones aditivas de lectura y etiquetado, sin cambiar las políticas RLS existentes ni convertir Storage en público.
- Conservación de las correcciones de compatibilidad de autenticación, fotografías y Service Worker. La caché no incorpora Auth, REST, Storage ni información privada.

El formulario de aceptación exige nombres iniciados por `Prueba ` y correos `.invalid` o `.test`. Crear una identidad no la activa ni emite automáticamente un código. El administrador debe guardar rol, territorio y estado, indicar el motivo y renovar el acceso individual. No se incluyen contraseñas ni códigos compartidos.

## Evidencia ya ejecutada

El resumen no secreto está en [verification-summary.json](verification-summary.json). Las comprobaciones se ejecutaron contra el banco `mapeo-functional-20261103`, con Chrome y WebKit, sin invocar Supabase cloud.

- 164 comprobaciones automatizadas aprobadas: alta, permisos, planificación, ejecución, fotografías privadas, observación, respuesta, aprobación, mapa y controles negativos.
- Una comprobación de desconexión quedó bloqueada por el emulador WebKit; el cierre y recuperación reales del servicio frontal del banco aislado sí se comprobaron por separado. Esto no valida un teléfono físico.
- El reinicio conservó los conteos y SHA256 de 47 tablas y cuatro archivos privados; después se comprobó el ingreso de los tres perfiles y la consulta del reporte aprobado.
- Los eventos GPS técnicos permanecen expresamente no verificados. No se acredita presencia física.

Las capturas, identificadores de pruebas, sesiones y archivos privados permanecen fuera de Git. `source-integrity.json` permite contrastar los archivos copiados de la versión validada. Las pruebas no se han repetido mediante un despliegue desde esta rama.

## Ejecución y seguridad

El código requiere las versiones de Node y paquetes fijadas en `package.json` y `package-lock.json`. `npm run build` verifica TypeScript y compila la interfaz. El modo `functional-trial` exige el origen loopback explícito; no utiliza la configuración de producción como alternativa automática.

`tools/functional-trial.py` y `tools/functional-context.mjs` restringen las operaciones al banco local identificado, con volúmenes independientes y único enlace del host `127.0.0.1:5203`. No ejecutar el aprovisionamiento en un banco que contenga usuarios o datos previos. La configuración generada y los secretos se guardan bajo `.local/`, excluida de Git.

Antes de publicar se requiere autorización para las tres migraciones `2026110301*`, el secreto del Worker `SUPABASE_SERVICE_KEY` exclusivamente en el servidor y el paquete frontend revisado. Es necesario preservar la versión publicada anterior y el respaldo restaurable. El Worker de aceptación está restringido al proyecto autorizado; no sirve como configuración de un entorno operativo nuevo.

## Cartografía y licencia

Los archivos públicos de `public/cartography/cities/` y el catálogo de `cartography/cities-manifest.json` se obtuvieron mediante consultas acotadas a Overpass. La cobertura corresponde a los cantones de Quito y Guayaquil y a las capas indicadas en esas consultas; no es un servicio de rutas ni seguimiento GPS. Se conservan atribución a OpenStreetMap y licencia ODbL 1.0 en `public/`.

Las consultas originales y metadatos no secretos están en `cartography/cities-source/`. Las respuestas completas `quito.json` y `guayaquil.json` son insumos regenerables y no se versionan. `tools/prepare-city-cartography.py` procesa esos insumos locales, sin conexión de red ni bibliotecas adicionales. Los GeoJSON necesarios para ejecutar la interfaz sí están versionados. No se consultan proveedores cartográficos externos durante el uso del mapa.

## Pendientes para operación real

Se requieren aceptación HTTPS autorizada, GPS/cámara/galería y conectividad en Android e iPhone físicos, respaldo externo cifrado con restauración comprobada y un entorno operativo limpio separado de QA. No se garantiza una jornada completa offline ni la recuperación de formularios online que no se hayan guardado. Esta entrega no declara aptitud para campo y no habilita cuentas reales.
