# M07 · Trabajo local sin conexión y preparación del piloto

Incremento local sobre M01–M06. No se publica, no se abre LAN/internet, no se cambia Docker, secretos, proveedores Auth ni controlador de autenticación. No hay PPTX ni módulo siguiente. Los datos del laboratorio son ficticios.

## Evaluación de operaciones

| Operación | Disponible sin conexión | Confirmación / límite |
| --- | --- | --- |
| Visitas y rutas diarias | Copia propia preparada de hasta 7 jornadas y 50 asignaciones; agrupación por jornada/ruta, indicaciones autorizadas. | Es una copia con fecha; no una consulta de permisos en vivo. No se descargan plantillas recurrentes ajenas. |
| Formularios y cantidades | Definición/versiones relevantes, datos propios ya declarados y borradores de respuestas/cantidades. | No se inventan IDs de ejecución. El servidor compara versión y mapea referencias al sincronizar. |
| Llegada y salida | Preparación, motivo, GPS puntual si está disponible y hora declarada del dispositivo. | Nunca confirma check-in/out local. Requiere sesión, permiso y ventana vigentes al recibir. |
| Observaciones e incidencias | Texto local y cola con identificador estable. | Se crea incidencia M04 y seguimiento M05 sólo tras recepción válida. |
| Respuesta a reporte observado | Aclaración/propuesta documental de texto preparada contra la revisión descargada. | Nueva presentación M05 pendiente; no altera ejecución ni aprueba reporte. |
| Fotografías, firmas y anexos | **No se amplían** ni se guardan en IndexedDB/Service Worker. | Se mantienen M04/M05 online y sus reservas/confirmaciones. Sin evidencia exigida el servidor rechaza cierre y conserva el borrador local. |
| Planificación, catálogos, usuarios y decisiones | No se habilitan offline. | Administrador/supervisor conservan sus vistas online; reprogramación, aprobación, revisión GPS y verificación permanecen en M01–M06. |
| Login, recuperación y nueva sesión | No se crean sesiones ni códigos offline. | Se usa el procedimiento existente con conexión. No se guardan credenciales en IndexedDB. |
| Dashboard/mapa | Sin dashboard offline ni nuevas teselas. | No se cachea OSM ni se hace seguimiento continuo. |

## Arquitectura local

### Dos almacenes distintos

1. **CacheStorage de shell público**: Service Worker generado exclusivamente en el build `supabase`; HTML, JS/CSS locales, icono SVG y manifest. No intercepta API/Auth/Storage de Supabase ni teselas; sólo GET de archivos enumerados, mismo origen y sin Authorization. No almacena respuestas con datos de usuarios. La demo no emite ni registra Service Worker.
2. **IndexedDB `mapeo-field-offline-v1`**: `snapshots`, `drafts`, `operations`, `meta`. Instantánea por usuario; índices de propietario para borradores y operaciones. Cada registro incorpora propietario, dispositivo lógico y referencia de trabajo/borrador/operación. El dispositivo es un UUID por origen de navegador, no identidad física ni prueba de posesión.

Operaciones tienen UUID persistente, usuario, dispositivo, tipo, payload fijo, fecha declarada y estado; no se cambia su contenido al reintentar. El servidor vincula el UUID al actor y dispositivo, valida hash de payload y no admite reutilización con contenido diferente. Las operaciones dependientes esperan confirmación de llegada; un conflicto bloquea lo posterior de esa visita o reporte. El orden de dependencias no confía en que el reloj local ordene los registros.

Las escrituras IndexedDB se consideran guardadas sólo al completar la transacción; errores/cuota se muestran y no se sustituyen por memoria ni demo. Cambios en pantalla requieren guardado explícito; se advierte antes de abandonar contenido sin guardar. Poner en cola también guarda el borrador. Los datos no se borran por un fallo de red o una respuesta 4xx.

La copia tiene vigencia local máxima de 24 horas y se bloquea ante retroceso de reloj respecto a su guardado. Una copia vencida no renueva permisos. Máximo 200 operaciones pendientes; se informa el límite. No hay promesa de disponibilidad ilimitada o almacenamiento permanente: [IndexedDB](https://developer.mozilla.org/en-US/docs/Web/API/IndexedDB_API) y [cuotas/evicción](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria).

### Estados

```mermaid
stateDiagram-v2
    [*] --> BorradorGuardado
    BorradorGuardado --> EnCola: preparación explícita
    EnCola --> Enviando: verificar sesión y sincronizar
    Enviando --> Confirmado: recibo efectivo del servidor
    Enviando --> Pendiente: respuesta perdida o conexión incierta
    Pendiente --> Enviando: mismo UUID y contenido
    Enviando --> Revision: versión, ventana o validación
    Enviando --> Rechazado: identidad, sesión o permiso
    Revision --> EnCola: reintento explícito del mismo contenido
    Rechazado --> EnCola: revalidación y reintento explícito
    Revision --> Archivado: conservar contenido sin enviarlo
    Rechazado --> Archivado: conservar contenido sin enviarlo
```

Un rechazo definitivo puede archivarse conservando contenido, y luego prepararse otro borrador con la copia vigente. No hay rebase, cambio de versión ni ampliación de acceso silenciosos. Un envío de confirmación desconocida se reintenta con su mismo UUID; no se archiva como si nunca hubiera ocurrido. El borrado completo local requiere confirmación explícita y advierte que no revierte operaciones que el servidor ya recibió.

### Sincronización controlada

Restablecer `navigator.onLine` sólo cambia el indicador: no prueba que Supabase responda ni vacía la cola. El trabajador pulsa **Verificar y sincronizar pendientes**. No se registra Background Sync, push, tarea programada ni servicio externo.

Antes de preparar la copia y antes de cada envío se comprueban identidad SDK, rol de campo, acceso activo y límite local. La interacción explícita renueva actividad sólo si el servidor lo acepta. Cada RPC vuelve a comprobar actor, sesión y las reglas canónicas de zona, equipo, PDV, visita, versión y autorización excepcional. Si cambia la identidad durante un lote no se envían las operaciones siguientes. Dos pestañas/reintentos siguen protegidos por la idempotencia del servidor; una confirmación ya guardada en IndexedDB no se degrada por otro resultado pendiente.

Si la app se interrumpe con estado «enviando», al volver se puede reintentar el mismo registro. El servidor devuelve el recibo previamente aceptado sin repetir mutaciones. La confirmación y el dato de negocio se guardan en una misma transacción PostgreSQL. Los recibos recientes propios pueden consultarse sin recrear borradores perdidos; lista limitada a 100.

## GPS y fechas

Se captura GPS únicamente por acción del usuario. Se guarda disponibilidad, precisión y hora **declarada por dispositivo**; sin lectura se puede elegir explícitamente «Preparar sin GPS». No se calcula presencia ni cumplimiento desde el reloj local.

La nueva RPC fija `app.m07_offline=true` sólo durante su transacción. Una nueva versión de `private.m04_gps` conserva validaciones de coordenadas, distancia y precisión, pero exige además que no sea una captura offline para declarar `verified=true`. Por eso incluso un punto offline dentro del radio queda **no verificado**, con excepción GPS pendiente y motivo visible en M04. No se modifica ningún evento previo; las llamadas online normales conservan su comportamiento, probado por regresión.

- `declared_at`: instante reclamado por dispositivo, no oficial.
- `received_at`: instante PostgreSQL de recepción, oficial.
- `delta_seconds = round(received_at − declared_at)`; positivo para captura anterior, negativo si el reloj declaró futuro.
- Check-in/out canónicos usan recepción del servidor. No se retrodata la visita con el dato local.
- Coordenadas sólo se guardan en el nuevo evento M04 no verificado; el recibo referencia ese evento y no duplica coordenadas. La auditoría M04 sigue minimizando geodatos.
- Se rechazan instantes no finitos o separados más de 31 días como validación técnica de abuso, sin conceder ventana ni extender lease. El límite local sigue siendo 24 horas.

Aprobar el reporte no verifica GPS. Revisar la excepción conserva la distinción M04 entre excepción aprobada y ubicación verificada.

### Ventanas y resolución explícita

M07 exige ventana vigente de servidor también para sincronizar salida; no usa la hora declarada para saltarla. Si se perdió autorización, cambió planificación/formulario/revisión o terminó la ventana, el borrador queda en revisión/rechazo.

- **Llegada sin ejecución confirmada**: supervisor resuelve en M03 con reprogramación/motivo si corresponde; se descarga contexto vigente y el trabajador revisa/prepara un borrador nuevo. No se prolonga una excepción temporal automáticamente.
- **Salida de visita ya iniciada**: consultar ejecución con conexión en M04 y resolver mediante su cierre online, hora actual y excepción motivada/revisión GPS cuando corresponda. No reescribir el plan congelado ni certificar la salida antigua. La salida M07 rechazada se conserva/archiva explícitamente.
- **Formulario o reporte cambiado**: descargar versión vigente y revisar contenido manualmente; el anterior sigue conservado. Sin aprobación automática ni sustitución de fotos, firmas, GPS o resultados originales.

## Seguridad de sesión y dispositivo

El espacio local es **no confirmado**, separado de las vistas protegidas. Sólo se abre con una lease local de campo obtenida tras autorización online en esa pestaña. Se limita al mínimo entre 24 horas desde confirmación y el vencimiento conocido de actividad. No es token de autorización ni habilita operaciones de servidor. En esta vista se pausa el ciclo de comprobación de las vistas online; al volver se ejecuta el controlador original y, para cualquier envío, se exige autorización real de nuevo. El controlador, los códigos, el proveedor y las políticas de sesión del backend permanecen intactos.

La lease contiene sólo UUID y fechas en sessionStorage, sin credenciales. Los tokens normales siguen únicamente en el mecanismo SDK existente. No se guardan contraseñas, códigos, refresh tokens ni claves privilegiadas en IndexedDB o en una cola.

Salir, detectar cierre SDK, cambiar identidad o recibir denegación de sesión bloquea la vista y purga la instantánea. Los borradores/operaciones se conservan por propietario para reautenticación de la misma identidad, sin mostrarse ni enviarse desde otra cuenta. Un origen nuevo (p. ej. otro puerto) tiene almacenamiento separado. Cerrar completamente una pestaña/app puede perder la sesión de sessionStorage: exige reingreso online; los borradores IndexedDB sobreviven si el navegador no los borró.

No se promete cifrado del disco, protección frente a DevTools/XSS/dispositivo comprometido ni borrado remoto instantáneo. El navegador puede borrar datos; una revocación remota no es detectable sin conexión, pero nunca permite confirmar una operación sin revalidación. En teléfonos compartidos se recomienda borrar explícitamente los datos locales al terminar y usar perfiles de prueba separados. Si desaparece IndexedDB se advierte que el trabajo no confirmado podría haberse perdido y se ofrecen recibos del servidor; no se finge reconstrucción.

## Cambios de servidor

Migraciones nuevas, locales e inmutables:

1. `20261028050000_m07_offline.sql`: tabla privada `offline_receipts`, RLS forzada, auditoría, snapshot propio, receptor transaccional, consulta de recibos y downgrade explícito GPS offline.
2. `20261028051000_m07_plan_lock.sql`: reutiliza locks M03/M04 para leer el plan sin conceder UPDATE al ejecutor.

`offline_receipts` tiene PK actor/operación, dispositivo lógico, FK a perfil/asignación/reporte/GPS, tipo, fechas/diferencia, hash y resultado mínimo. Sin payload/credenciales/coords duplicados. Sólo el rol técnico ejecutor puede insertar/leer la tabla; `authenticated` accede mediante RPC con sesión/rol y ownership. No hay DML directo cliente ni permiso nuevo para modificar planificación. El helper privado de observaciones M05 devuelve sólo las del trabajador autorizado. No se añade lectura amplia de tablas al rol de consultas.

La idempotencia M04/M05 se conserva: UUID estable para operación y clave derivada estable separada para presentar respuesta. Cantidades se mapean por tipo/referencia a IDs reales sólo dentro de la visita; versiones se comparan en servidor. Las respuestas preparan/presentan una revisión M05 en la misma transacción y dejan pendiente su decisión.

Reconstrucción en copia local vacía autorizada: runners de migraciones de aplicación y Storage existentes, en orden y con checksums. No resetear volúmenes del entorno actual. Reversión: nueva migración revisada que deshabilite recepción offline o restaure función previa para nuevas llamadas; no borrar recibos, auditoría ni hechos de ejecución. El frontend anterior puede mantenerse online sin borrar borradores locales.

## Operación y pruebas reproducibles

```sh
npm test
npm run lint
npm run build
npm run build:auth
# Servidor temporal de código estático, sólo en loopback:
npm run preview:auth
# En otra terminal:
MAPEO_M07_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m07-preview.mjs
```

Abrir `http://127.0.0.1:5175/`. Usar los códigos de un solo uso de los archivos 0600 que indica el laboratorio, sin compartirlos. El laboratorio requiere instancia ficticia sin cuentas existentes y limpia sus filas al terminar. Este origen es distinto de `dev:auth` (5174); se prepara una copia nueva aquí, sin importar silenciosamente datos de otro puerto.

1. Campo A → Trabajo sin conexión → Guardar copia autorizada. Esperar confirmación de guardado y shell activo.
2. DevTools Network → Offline. Preparar llegada con GPS sintético o «Preparar sin GPS», guardar/poner en cola. Completar actividad/cantidades/observaciones e incidencia. No usar datos o ubicación reales.
3. Recargar completamente: shell y datos guardados deben seguir disponibles; no debe aparecer visita confirmada/finalizada por preparar una llegada/salida.
4. Restablecer conexión: comprobar que **no** envía solo. Pulsar Verificar y sincronizar. Revisar recibos, excepciones GPS pendientes y errores.
5. Para prueba sin fotografías, declarar «No realizada» con cantidades cero y justificación ficticia. Un cierre con evidencia requerida debe rechazarse hasta completarla en el flujo online existente; no falsificar actividades para el piloto real.
6. Observar reporte como supervisor online; campo prepara respuesta offline y sincroniza una nueva presentación pendiente. Comparar ejecución original e indicadores M06.
7. Cambiar usuario: no deben aparecer copias/borradores del anterior. Probar rechazo de versión/revocación, recarga, pérdida de respuesta y borrado de almacenamiento únicamente en perfil de prueba.
8. Eliminar mis datos locales, cerrar sesión y terminar laboratorio con Enter/Ctrl+C. Esto no revierte registros ya recibidos; el laboratorio elimina sus propios datos ficticios de servidor. Detener preview con Ctrl+C.

Suite servidor:

```sh
MAPEO_M07_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m07.mjs
```

No ejecutar suites con fixtures en paralelo. Resultados: [M07_RESULTADOS.json](M07_RESULTADOS.json), [M07_VERIFICACION.json](M07_VERIFICACION.json). Lista física independiente: [M07_ANDROID_PILOTO.md](M07_ANDROID_PILOTO.md). La recarga offline completa se prueba en build/preview; Vite dev no registra esta caché.

## Archivos y límites del incremento

Nuevos módulos `offline/{types,storage,repository,coordinator,pwa,OfflineWorkspace}`, generador `tools/offline-shell.ts`, dos SQL, pruebas unitarias/servidor/laboratorio y documentos M07. Integraciones en AuthPort/cliente/ruta de campo/shell de aplicación; el controlador Auth original no se modifica. Vite genera shell sólo para build autenticado; package añade `preview:auth`; TypeScript admite extensión .ts explícita del plugin. CSS sólo incorpora reglas M07. Sin dependencias nuevas ni cambios de Docker/secretos/Storage.

Inventario de archivos:

- Frontend nuevo: `src/features/offline/types.ts`, `storage.ts`, `repository.ts`, `coordinator.ts`, `pwa.ts`, `OfflineWorkspace.tsx`.
- Integración existente: `src/features/auth/types.ts`, `client.ts`, `AuthScreen.tsx`, `AuthenticatedApp.tsx`; reglas añadidas al final de `src/styles.css`.
- Build: `tools/offline-shell.ts`, `vite.config.ts`, `tsconfig.json`, script en `package.json`. No se añadieron paquetes.
- Servidor: `supabase/migrations/20261028050000_m07_offline.sql` y `20261028051000_m07_plan_lock.sql`; ambas aplicadas únicamente en la instancia local. Ninguna migración previa modificada.
- Pruebas: `tests/offline.test.ts`, `supabase/tests/m07-fixtures.mjs`, `m07.mjs`, `m07-preview.mjs`.
- Documentación: este documento, `M07_ANDROID_PILOTO.md`, `M07_RESULTADOS.json`, `M07_VERIFICACION.json`; notas de estado en `MODELO_DATOS.md`, `MATRIZ_PERMISOS.md` y `PLAN_IMPLEMENTACION.md`. Las suites anteriores actualizan sus JSON de resultados al ejecutarse.

## Verificación realizada

174 pruebas frontend aprobadas (150 previas y 24 M07), lint y builds demo/autenticado correctos. Regresiones locales M01–M06 y autenticación aprobadas con fixtures ficticias y limpieza posterior. La suite M07 valida receptor real, concurrencia, idempotencia, versiones, revocación, ventana, RLS, auditoría y conservación del GPS online. El registro de aplicación verifica 33 migraciones de aplicación y dos de Storage, con checksums coincidentes.

En Chrome sobre Mac se ejecutó el flujo completo con IndexedDB y Service Worker reales: preparación, desconexión simulada, recarga, sincronización manual, revisión por supervisor e indicadores. Se simuló pérdida de entrega **después de consumir una respuesta HTTP exitosa y comprobar el commit real**: el cliente conservó pendiente el UUID y el reintento no duplicó la visita. Esto distingue una confirmación perdida de una petición que nunca se aplicó. También se verificaron cambio de cuenta, borrado de IndexedDB y lease vencida. Nueve capturas (1440/768/390 px, tres estados) sin desbordamientos ni hallazgos del inspector; no equivale a prueba física móvil. Resultados detallados y limpieza en los JSON enlazados arriba.

Pendientes para piloto: Android físico, acceso de prueba seguro autorizado compatible con las restricciones de loopback, evaluación de volumen/espacio y políticas de uso en equipos compartidos. El entorno actual no es una publicación ni se declara listo para teléfonos por LAN. PPTX sigue independiente y sin plantilla aprobada. No se avanza al siguiente módulo.
