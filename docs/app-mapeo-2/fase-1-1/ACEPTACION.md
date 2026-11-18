# APP MAPEO 2.0 · Aceptación técnica de Fase 1.1

Fecha: 2026-11-08, America/Guayaquil. Resultado: **integración funcional verificada en laboratorio Supabase real aislado; no apta todavía para uso en campo**. GPS y cámara físicos no han sido probados.

Se auditó el módulo comercial, sus contratos, cola, sincronizador, repositorio, migraciones, Storage y el informe histórico `../ENTREGA_FASE_1.md`. La limitación de aquella entrega —PGlite con fixtures de Auth/Storage— queda cubierta aquí mediante servicios reales. Este informe complementa la entrega anterior y conserva su alcance histórico.

## Aislamiento y estado final

Trabajo exclusivamente en `codex/app-mapeo-2-fase-1`, worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-1`. HEAD conservado: `c7787e0ec415e6d357f1d3a8d4936f53378b618e`. Cambios locales sin commit, push ni despliegue cloud. No se implementaron mapa ni dashboard comerciales.

| Recurso | Evidencia |
| --- | --- |
| Checkout principal | HEAD `44ea862cdca5f5dd78646b9a62933f55fd75c4ef`, árbol limpio antes y después. |
| RC2 | HEAD `1e208e7e4fb5e273274bb129d126c92a5a95ce55`, árbol limpio antes y después. |
| Docker existente | Docker Desktop permanece detenido; contexto predeterminado `desktop-linux` sin cambiar. |
| VM nueva | Lima 2.3.0, VZ, Ubuntu 26.04 ARM64; 3 CPU, 4 GiB RAM, disco virtual de 24 GiB. `LIMA_HOME` privado, sin montar home ni usar sus claves SSH. |
| Motor independiente | Nombre `lima-lab`, ID `4abbac66-f601-4383-addf-724b9fa8e712`. Estaba sin contenedores ni volúmenes antes de aprovisionar. |
| Proyecto nuevo | `mapeo11-3c9426464603`, cuatro volúmenes propios: base, configuración de base, objetos y correo ficticio. |
| Datos actuales | 4 cuentas ficticias `@example.invalid`, 6 elementos de catálogo, 12 farmacias, 37 visitas, 14 fotos confirmadas, ninguna foto pendiente. Incluye ejecuciones diagnósticas y finales. |
| Persistencia | 40 migraciones de aplicación y 3 de Storage aplicadas; repetir el migrador no reaplica ni cambia checksums. |
| Entorno final | VM encendida, cinco servicios `running/healthy`; pasarela local activa en `http://127.0.0.1:5211`. Navegadores de prueba cerrados. |

Los cinco servicios son PostgreSQL `17.6.1.136`, GoTrue `2.197.0`, PostgREST `14.18`, Storage `1.81.0` y Mailpit `1.31.3`, fijados por digest. La versión del servidor SQL es PostgreSQL 17.6. Los digests completos y el estado de cada servicio están en [VERIFICACION.json](VERIFICACION.json).

Puertos TCP de Supabase publicados únicamente en loopback: Auth `55431`, REST `55432`, Storage `55433`, PostgreSQL `55434`, Mailpit `55435`. La interfaz usa exclusivamente su propia pasarela `5211`, del mismo origen. Lima administra además su transporte local de VM. No se inició ningún stack anterior, no se reutilizaron bases, usuarios, contraseñas, claves API, sesiones ni volúmenes previos. Solo se monta de lectura el código SQL de inicialización del repositorio.

Los secretos nuevos, correos de prueba, códigos temporales, configuración Compose, discos y respaldos están en el directorio privado e ignorado `.local/l11-20261108` del checkout principal. Directorio `0700`; archivos de secretos y respaldos `0600`. No están incluidos en esta entrega. El cliente recibe la clave anónima pública de este laboratorio; ninguna clave privilegiada entra al bundle.

## Errores detectados y corregidos

1. **Permisos comerciales insuficientes en Supabase real.** `postgres` de Supabase tiene BYPASSRLS pero no es superusuario. La concesión original de helpers del rol `mapeo_authz` no surtía efecto bajo su membresía de mantenimiento sin herencia. Auth funcionaba, pero las RPC comerciales devolvían `42501: permission denied for function active_actor`. Se añadió `20261108010000_commercial_authz_grants.sql`: habilita la membresía dentro de la transacción para conceder solamente los dos helpers necesarios y restaura INHERIT/SET desactivados. La prueba real inspecciona todas las concesiones y confirma que `mapeo_commercial` sigue sin LOGIN, SUPERUSER ni BYPASSRLS. No se reescribieron migraciones históricas; se aplicó exclusivamente a esta base nueva.
2. **Foto ya confirmada bloqueaba un reintento tras perder el acuse.** Storage rechazaba correctamente un segundo INSERT sobre una foto `ready`, pero el cliente no reconocía esa recuperación y dejaba el envío en error. El repositorio consulta la reserva de esa visita: omite fotos ya confirmadas; ante un envío ambiguo exige confirmación de metadatos/propiedad por backend. Conserva la foto local hasta el acuse completo de la visita. Se mantienen bucket privado, `upsert:false` y políticas existentes. Hay tres regresiones unitarias y una prueba con subida real y pérdida deliberada de la respuesta final.
3. **Pasarela del laboratorio incompleta.** Se añadió el reenvío de `Accept` para conservar las respuestas `.single()` de PostgREST y la resolución de la página HTML auxiliar sin extensión, necesaria para instalar el service worker. Las respuestas no se simulan; se transmiten a los servicios reales. Se comprobaron después recarga offline, sincronización e historial con imagen descargada.

Las primeras ejecuciones diagnósticas fallaron antes de estas correcciones. También se ajustaron selectores de pruebas para usar los nombres accesibles de los controles; el formulario conservaba correctamente sus valores. Los logs entregados corresponden a las últimas ejecuciones completas y correctas.

## Matriz de aceptación

| Comprobación | Resultado y límite |
| --- | --- |
| Migraciones y propietario Storage | Todas aplicadas a PostgreSQL 17 real. Storage se migra como `supabase_storage_admin`, sin superusuario. Ledger y permisos efectivos verificados. |
| Auth real | Cuatro cuentas creadas mediante API Auth administrativa; códigos de un solo uso consumidos por GoTrue. PostgREST reconoce impulsador A/B, supervisor y administrador. Anónimo y JWT alterado rechazados. |
| Registro completo por interfaz | Alta de farmacia con cadena, provincia/ciudad/referencia, GPS simulado de 51 m y confirmación, sabor revisado con disponibilidad explícita, dos actividades, observación categorizada y PNG sintético. Guardado y acuse reales. |
| Continuidad del formulario | Regresar al paso anterior conserva disponibilidad, comentario, actividades y foto. No hay disponibilidad preseleccionada. |
| Historial y foto privada | Consulta propia real, detalle de visita, producto/actividad/observación y carga de imagen por URL firmada. Descarga con bytes comparados por SHA-256. |
| Impulsador | Sin lectura de coordenadas maestras, visitas/revisiones/historial/fotos ajenas ni escritura directa del maestro. Ruta `#/field/mapa` denegada en navegador, sin Leaflet. La búsqueda devuelve la proyección mínima nacional. |
| Supervisor / administrador | Lectura nacional comercial sin zonas heredadas, incluidos archivos privados mediante su sesión. No registran visitas de campo. Solo administrador modifica catálogo. Verificado mediante HTTP; no se creó una interfaz comercial de oficina. |
| Revocación | JWT existente pierde consultas comerciales y descarga/firma autenticada de fotos en Storage. URLs firmadas ya emitidas siguen siendo capacidades temporales hasta expirar; el cliente solicita 60 segundos. También se probó vencimiento de un enlace de 1 segundo. |
| Integridad de visitas | Backend rechaza GPS ausente/no confirmado y visita sin producto ni actividad. Transacción para varios sabores/actividades. Marcas de captura, registro y recepción diferenciadas. |
| Catálogo y farmacias | Producto no revisado conserva su historia; propuesta Otro no modifica catálogo. Farmacias cercanas siguen independientes. Ficha sin GPS válida y permanece sin punto maestro tras otra visita. |
| GPS maestro | Segunda visita desde navegador con coordenadas simuladas lejanas conserva el maestro original. Repetido por API y comprobado tras reiniciar VM. |
| Emergencia sin conexión | Corte de red del navegador, guardado IndexedDB de visita + Blob, ausencia del registro en servidor mientras está offline y recarga real mediante service worker. El UUID permanece igual. |
| Reconexión | Evento de conexión recupera autorización y sincroniza automáticamente con aplicación abierta. Se confirma exactamente una visita y una foto `ready`, sin productos inventados. |
| Identidad del dispositivo | Pendiente A guardado offline; logout y login B en el mismo contexto no lo muestran ni envían. Volver a A sincroniza el mismo UUID una sola vez. |
| Idempotencia y respuesta perdida | Dos solicitudes concurrentes con mismo UUID producen una visita; contenido diferente se rechaza. Pérdida del acuse posterior a subir foto real se recupera sin duplicar visita ni archivo. |
| Recuperación del entorno | Detener servicios, apagar/encender VM y levantar el mismo proyecto conserva 37 visitas, 14 fotos, ubicaciones y checksums. Descarga privada posterior con SHA-256 idéntico. |

## Ejecuciones y evidencias

- **261 pruebas del proyecto** en 16 archivos: [log](logs/unit-tests.txt).
- **18 pruebas HTTP/SQL reales**, sin mocks de Auth/PostgREST/Storage: [log](logs/api-tests.txt).
- **3 escenarios completos de navegador**, Chrome headless con contexto nuevo, viewport 390 × 844: [log](logs/browser-tests.txt).
- **Lint: 0 errores, 0 advertencias**: [log](logs/lint.txt).
- **Cuatro compilaciones correctas**: [production](logs/build-main.txt), [supabase](logs/build-auth.txt), [commercial-preview](logs/build-preview.txt) y [commercial-lab](logs/build-lab.txt). Se conservan avisos existentes de tamaño de bundle e importación de cartografía en los builds autenticados; no son fallos de compilación.

Capturas del navegador con datos exclusivamente ficticios:

- [GPS simulado y confirmación](evidencias/online-gps.png).
- [Cierre antes de guardar](evidencias/online-before-save.png).
- [Historial real con fotografía privada sintética](evidencias/online-history-private-photo.png).
- [Pendiente offline](evidencias/offline-pending.png), [persistencia tras recargar](evidencias/offline-after-reload.png) y [recuperación automática](evidencias/offline-recovered.png).
- [Mapa de campo denegado](evidencias/field-map-denied.png) y [pendiente recuperado por su propietario](evidencias/identity-restored.png).

[VERIFICACION.json](VERIFICACION.json) contiene casos, tiempos, IDs ficticios comprobables, versión SQL, inventario, hashes de capturas/logs, respaldos y resultado del reinicio. Los logs HTTP privados guardan solo servicio, método y código de respuesta; no registran tokens, parámetros ni cuerpos.

## Recuperación y reproducción

El procedimiento operativo está en [tools/commercial-lab/README.md](../../../tools/commercial-lab/README.md). Todos los comandos Docker usan un socket explícito, validan el ID del motor y el proyecto; el migrador exige además la marca del laboratorio y checksums compatibles. Los scripts rechazan overrides `DOCKER_HOST`/`DOCKER_CONTEXT`. No utilizar `supabase/scripts/*local*` para este ensayo: pertenecen a otros destinos.

Respaldos privados creados antes del reinicio: `accepted-lab-backup.sql` y `accepted-lab-objects.tar`, con sus hashes en `VERIFICACION.json`. Contienen únicamente datos ficticios, pero el dump incluye información Auth y debe permanecer privado. Se probó recuperación conservando volúmenes; **la restauración desde estos archivos hacia otro motor no fue ensayada**. No se entrega una restauración destructiva automatizada. Si se pierden los volúmenes, conservar el directorio privado y preparar otro laboratorio nuevo antes de restaurar o repetir fixtures/pruebas.

Para recuperar trabajo de campo pendiente: conservar el mismo navegador y origen, recuperar conexión, ingresar con la cuenta propietaria y esperar `Sincronizado`. Si falla el envío, reintentar con el mismo UUID; no editar el registro sellado, generar otro ID ni borrar IndexedDB/cachés. El lease local exige una autorización previa vigente y el catálogo preparado. La sincronización automática requiere la aplicación abierta; no se promete envío con la aplicación cerrada.

## Pendientes y límites de aceptación

1. **Android físico con GPS y cámara:** permisos concedidos/denegados, ubicación precisa/aproximada, capturas reales, errores de cámara y formatos/tamaños del teléfono. Las coordenadas aquí fueron emuladas; adjuntar un PNG no valida cámara ni precisión física.
2. **Contingencia física/PWA:** pérdida de señal real, suspensión, cierre y reapertura, reinicio del teléfono, ahorro de energía y presión/cuota de almacenamiento. La prueba automatizada corta la red de Chrome y recarga la misma pestaña; no cubre todo el ciclo de vida móvil. Borrar datos del navegador puede perder pendientes locales.
3. **Restauración de respaldos** en otro entorno vacío y pruebas de recuperación ante pérdida de disco.
4. **Piloto operativo posterior:** cuentas/autenticación definitivas, catálogo aprobado, política de corrección/cancelación y prueba de carga. El acceso temporal por código permanece limitado al ensayo; no se sustituyó la autenticación de operación.

La aceptación de laboratorio no habilita uso en campo. El siguiente paso es ejecutar y documentar las pruebas físicas con datos ficticios, sin conectar este ensayo a ambientes existentes.
