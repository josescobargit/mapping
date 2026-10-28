# M04 — Ejecución de visitas

> **Revalidado el 27-10-2026:** M04 ya estaba implementado; se reutilizó sin cambios de interfaz o esquema. Pasan 119 pruebas frontend, lint, builds y suites M01/Auth/M02/M03/M04. Se corrigió únicamente el filtro de fecha de la suite M04 para usar el día operativo de Guayaquil en lugar del día UTC. La verificación de navegador del 26-10-2026 se conserva como antecedente. Resultados actualizados en `M04_VERIFICACION.json`.

Incremento local sobre M01/Auth/M02/M03. No añade reportes, aprobación de ejecución, mapas analíticos ni módulos siguientes. Reutiliza Auth, roles, ámbitos, responsables, PDV, tareas, shell y componentes existentes. No cambia Docker Compose, secretos, configuraciones globales, dependencias ni datos demo.

## Implementación y decisiones

### Inicio, GPS y cierre

El trabajador inicia sólo una asignación propia `planned`, con sesión válida, trabajador/PDV activos, zona autorizada, concesión ordinaria o excepción M03 vigente y dentro de `[window_start,window_end)`. Supervisor y administradores no inician en nombre del trabajador. Una visita por asignación y una entrada/salida GPS por visita; bloqueo compartido con M01/M02/M03, claves de operación y comprobaciones repetidas impiden carreras/duplicados.

El servidor registra horas oficiales, calcula distancia esférica (Haversine) contra las coordenadas congeladas y aplica el radio del PDV: **150 m inicialmente**, configurable por administrador global/zonal en ámbito (límite técnico 1–10000 m). Las visitas iniciadas conservan radio/coordenadas originales. No se ejecuta geocodificación ni seguimiento continuo.

La UI explica la lectura y sólo llama `getCurrentPosition` tras pulsar «Solicitar GPS puntual», con alta precisión, sin posición cacheada y timeout de 12 s. Registra precisión reportada y disponibilidad `ok/denied/unavailable/timeout`, sin inventar coordenadas. El cliente no suministra hora oficial, actor ni verificación.

Para declarar GPS normal se exige `distancia + precisión <= radio`. Esta regla conservadora evita considerar verificada una lectura cuya incertidumbre excede el perímetro. Fuera de radio, precisión insuficiente, GPS denegado/ausente o PDV sin coordenadas requieren motivo; se registra el evento disponible y una excepción pendiente. Aprobar una excepción **no cambia `gps_events.verified` a verdadero**. La revisión del supervisor correspondiente, con equipo/PDV/territorio vigentes, es terminal y auditada; el trabajador no se autoaprueba y administradores consultan sin suplantar al supervisor.

Check-out valida todas las actividades, campos, cantidades, justificaciones y evidencias realmente cargadas antes de confirmar estado y hora. Actividad parcial/no realizada e incidencia no impiden finalizar cuando se cumplen requisitos y motivos. No realizada exige cantidades cero; diferencias respecto al plan requieren justificación por línea. La ubicación de salida también se solicita puntualmente. Se conserva el historial y se impiden ediciones tras finalizar.

La edición de ejecución/carga sólo se permite durante la ventana y con permisos vigentes. Para evitar una visita iniciada atrapada al terminar la ventana, se admite **sólo el cierre tardío** del contenido ya guardado, con motivo y excepción pendiente de revisión; no abre edición, no prolonga una excepción M03 ni habilita el PDV maestro. Revocación de sesión, zona, concesión ordinaria o condiciones de la excepción impide operaciones. No se transforma un cierre en aprobación de reporte o implementación.

### Plan y formularios congelados

Al check-in se conserva trabajador, PDV, zona, nombre/dirección/coordenadas, radio, ventana, fecha, notas y versión de asignación. Las tareas quedan enlazadas por FK y bloqueadas frente a modificación en M03. Cada actividad selecciona la última versión publicada compatible con su tipo; si falta una, el inicio falla sin dejar visita parcial. Publicar otra versión no modifica una ejecución existente.

El global publica versiones desde **Formularios**, mediante editor sin JSON/código: texto/responsable, número, confirmación, selección y firma. Cada campo tiene clave estable y obligatoriedad por resultado (`complete/partial/not_done`); opciones y límites se validan en servidor. Fotografías mínimas antes/después se configuran por versión. Para no realizada esos mínimos no aplican, pero sí la justificación, cantidades cero y campos explícitamente obligatorios para ese resultado. No se acepta una definición incompatible con el máximo de archivos.

Las líneas de producto/material tienen referencia provisional, descripción, unidad y cantidad prevista. Se copian a filas canónicas de la actividad al iniciar; se registran ejecutado y motivo de diferencia, sin mezclar unidades ni duplicarlas en respuestas JSON. Las referencias están preparadas para una asociación posterior con catálogos, **no constituyen catálogos comerciales definitivos**. Los datos de laboratorio son ficticios. En M03 no existía un plan de cantidades por producto: aquí las líneas previstas provienen de la definición versionada de actividad, quedan visibles al administrador al publicarla y se congelan al inicio; planificar cantidades específicas por asignación será una ampliación posterior explícita.

Guardar actividad conserva un borrador de ejecución y resultado declarado; el check-out realiza la validación terminal de requisitos. No existe aprobación de reporte. Las firmas se trazan con consentimiento en canvas y se guardan como imagen privada asociada a la actividad; no se presentan como firma criptográfica. La versión publicada es inmutable y las respuestas se validan contra sus claves/tipos, incluida la firma efectivamente cargada en esa misma actividad.

### Evidencias e incidencias

Bucket local **`mapeo-evidence` privado**, creado mediante Storage API. JPEG/PNG/WebP; máximo técnico 10 MiB por archivo y 12 evidencias por actividad (incluye reservas pendientes). Las fotografías seleccionadas/capturadas se decodifican y normalizan a JPEG de hasta 2048 px en el navegador, eliminando EXIF y nombre original. La firma usa PNG. Las validaciones de servidor verifican MIME/tamaño en metadatos reales de Storage contra la reserva; no se afirma inspección antimalware o autenticidad física de una imagen.

Flujo: reservar UUID/path en servidor → cargar sin sobrescribir → confirmar metadatos → `ready`. Sólo `ready` cumple requisitos. Una reserva fallida no se considera evidencia. La UI ofrece comprobar una carga interrumpida o descartarla: borrar el objeto incompleto mediante API y marcar su reserva `failed`. No se permite cerrar con reservas pendientes. Los archivos listos se conservan, sin edición/sobrescritura/borrado por cliente. Path generado por servidor: `visita/actividad/evidencia`, nunca rutas o padres confiados al navegador.

La lectura usa descarga autenticada por petición y Blob URL revocada al desmontar la vista; no genera enlaces públicos ni URL firmadas persistentes. Una sesión/permiso revocado deniega nuevas descargas. Una copia ya descargada no puede revocarse físicamente; no se promete DRM. Archivos pendientes requieren autor y visita editable para escritura/limpieza, y las evidencias listas requieren acceso efectivo a la ejecución para lectura.

Incidencias se registran por el trabajador en su visita/actividad con fecha/autor de servidor y trazabilidad. Se muestran a supervisión/admin en ámbito y se conservan al finalizar. No añade gestión de acciones correctivas ni aprobación/cierre de incidencias de un módulo futuro.

## Modelo y permisos

| Entidad | Propósito y relaciones |
| --- | --- |
| `form_templates` | Una identidad por tipo de actividad; administración global |
| `form_versions` | Definición publicada inmutable, número por plantilla, autor y fecha |
| `visits` | Asignación única FK, trabajador/PDV/zona FK congelados, snapshot, entrada/salida y estado de ejecución |
| `activity_executions` | Tarea M03 única FK, visita y versión de formulario FK, resultado, respuestas y versión optimista |
| `activity_quantities` | Producto/material provisional, unidad y plan congelados; ejecutado y motivos |
| `gps_events` | GPS puntual de entrada/salida, disponibilidad, precisión, distancia, verificación y hora servidor |
| `gps_exceptions` | Evento GPS único FK, motivo, revisión terminal y revisor/fecha/decisión |
| `execution_incidents` | Visita y actividad opcional coherente, descripción, autor y hora |
| `evidence` | Actividad/autor FK, tipo antes/después/otra/firma, path único, MIME, bytes, estado de carga y horas |
| `private.execution_operations` | Actor/clave únicos, huella del payload y resultado para idempotencia sin duplicar GPS/respuestas personales |
| `private.m04_storage_migrations` | Ledger de checksum de las migraciones de políticas Storage |

También se añade `stores.gps_radius_m`. FK restrictivas, índices de ámbito/autor/visita, unicidades y constraints. Las nueve tablas públicas y el registro de operaciones tienen RLS habilitada y forzada; también el ledger técnico privado. Cliente sólo `SELECT` con RLS y RPC; sin DML directo. El rol técnico `mapeo_executor` es `NOLOGIN`, sin `BYPASSRLS` ni administración de roles, con privilegios explícitos y `search_path` fijo.

```mermaid
erDiagram
  ASSIGNMENTS ||--o| VISITS : ejecuta
  ASSIGNMENT_ITEMS ||--o| ACTIVITY_EXECUTIONS : concreta
  VISITS ||--|{ ACTIVITY_EXECUTIONS : contiene
  FORM_TEMPLATES ||--o{ FORM_VERSIONS : publica
  FORM_VERSIONS ||--o{ ACTIVITY_EXECUTIONS : congela
  ACTIVITY_EXECUTIONS ||--o{ ACTIVITY_QUANTITIES : compara
  ACTIVITY_EXECUTIONS ||--o{ EVIDENCE : conserva
  VISITS ||--|{ GPS_EVENTS : registra
  GPS_EVENTS ||--o| GPS_EXCEPTIONS : revisa
  VISITS ||--o{ EXECUTION_INCIDENTS : registra
```

Global consulta todo, zonal sólo zona de ejecución congelada; supervisor necesita equipo vigente, PDV responsable y zona; trabajador sólo propias dentro de su zona. El historial propio congelado no abre el maestro actual del PDV. Nuevas escrituras vuelven a comprobar permisos/asignación/ventana; finalizadas son sólo lectura. Revocar relaciones retira consulta de supervisión incluso al historial, siguiendo la matriz existente.

Se reutiliza auditoría transaccional con actor, motivo, antes/después y correlación. GPS conserva sus datos en la tabla canónica; auditoría evita duplicar coordenadas/precisión y snapshot geográfico. El ledger de reintentos usa SHA-256. El historial de UI incluye inicio, actividad, cantidades, carga, incidencia, decisiones GPS y cierre. El propietario DB/mantenimiento local sigue siendo un actor de confianza; no se afirma inmutabilidad contra el administrador del motor.

## Migraciones, Storage y compatibilidad

Aplicar desde la raíz, exclusivamente en el entorno local existente:

```sh
node supabase/scripts/migrate-local.mjs
node supabase/scripts/migrate-storage-local.mjs
```

El primer runner aplica las migraciones de aplicación versionadas y rechaza checksums alterados. El segundo aplica `supabase/storage/20261026200500_m04_private_evidence.sql` y verifica el bucket privado. Ledger propio en transacción, sin SQL manual sobre `storage.objects`/archivos. Las políticas de `storage.objects` permiten sólo reservas/ejecuciones autorizadas; no hay política de actualización ni apertura pública.

Storage pertenece a `supabase_storage_admin`, no al usuario de migración habitual. El instalador usa ese **propietario ya existente** vía TCP interno y el secreto local existente leído en memoria/transmitido por stdin, sin imprimirlo o cambiarlo. No modifica Compose, imágenes, puertos, contraseñas, permisos del Mac ni archivos globales. El grant técnico del ledger pertenece al esquema de APP MAPEO, no a infraestructura del host.

Las correcciones detectadas en pruebas se añadieron como migraciones nuevas, sin reescribir aplicadas: proyección explícita de idempotencia M02 al ampliar PDV; permisos mínimos de helper/columnas generadas; referencias/alias PL/pgSQL; validación de definiciones, respuestas, cargas, contexto e historial. Las nueve migraciones de M01–M03 conservan sus checksums originales.

La agenda M03 consulta por RLS el estado de ejecución para mostrar iniciada/finalizada y retirar controles de edición de un plan congelado; la DB lo impide también mediante trigger. No depende del estado enviado por el cliente.

Reconstrucción: ejecutar ambos runners, en ese orden, sobre un Supabase **local desechable ya provisionado y vacío**. No requiere seeds de negocio. No ejecutar reset ni borrar volúmenes actuales. Reversión funcional: retirar el acceso a M04 conservando tablas, archivos, política privada e historial. Una reversión de esquema/datos requiere respaldo y migración compensatoria revisada; no incluye borrado automático.

## Verificación reproducible

```sh
MAPEO_M04_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m04.mjs
MAPEO_M03_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m03.mjs
MAPEO_M02_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m02.mjs
MAPEO_M01_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/run-local.mjs
MAPEO_AUTH_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/auth-access.mjs
npm test
npm run lint
npm run build
npm run build:auth
```

Los runners exigen instancia sin cuentas y sólo crean aliases `.invalid`, planes, formularios, coordenadas e imágenes ficticios. Usan JWT reales y API Storage real, no mocks de permisos. Limpian archivos por Storage API antes de borrar sus metadatos/fixtures; verifican ausencia de cuentas/sesiones al finalizar. No ejecutar suites/laboratorios concurrentes.

Resultados en `M04_RESULTADOS.json` y `M04_VERIFICACION.json`, con regresiones M01/Auth/M02/M03. Frontend: 119 pruebas (95 anteriores + 24 M04). Chrome con GPS simulado y fotografías/firma sintéticas, a 1440/768/390 px; capturas/inspector locales en `.taste-skill/m04/`. Se distingue esa simulación de una validación física de GPS/cámara Android.

## Probar desde la aplicación

```sh
npm run dev:auth
MAPEO_M04_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m04-preview.mjs
```

Usar terminales separadas. Abrir [acceso autenticado](http://127.0.0.1:5174/). El laboratorio muestra archivos `0600` excluidos de Git con códigos de ocho perfiles ficticios. Copiar sólo `code`; cada uno se consume una vez. El operador y el bootstrap existentes no cambian.

1. Global → Formularios: crear/copiar definición, configurar campos/fotos/firmas/líneas provisionales y publicar. En Ejecución puede configurar radio de un PDV autorizado; las visitas ya iniciadas no cambian.
2. `fieldA` → Agenda → Ejecución de su visita ordinaria → solicitar lectura puntual → check-in. Usar sólo datos/imágenes ficticios: el laboratorio facilita un PNG sintético. No autorizar ubicación real en este laboratorio; simularla explícitamente en DevTools o denegar GPS y justificar una excepción ficticia.
3. Completar actividad y cantidades. Elegir tipo antes/después y capturar/seleccionar fotografías. Si se exige firma, trazar una firma ficticia y guardarla; se puede vincular una firma privada ya cargada en esa actividad. Guardar actividad; registrar incidencia si corresponde.
4. Solicitar GPS de salida → Preparar check-out → Confirmar. Comprobar validaciones si faltan campos, diferencias justificadas, firma o fotos; actividad parcial/no realizada debe tener motivos. La finalizada queda de sólo lectura.
5. `fieldOther` tiene una asignación excepcional M03 sin concesión permanente; sólo puede iniciar dentro de la ventana con las condiciones vigentes. No obtiene el catálogo del PDV.
6. Supervisor A → Ejecución → filtro GPS pendiente → consultar actividades/evidencias/incidencias y decidir excepciones con motivo. Aprobada/rechazada siguen visibles separadas de GPS verificado.
7. `fieldB`/zonal B verifican aislamiento de zona B frente a A; trabajador no dispone de escritura ajena ni revisión. Probar también sesión revocada, reintento y cargas pendientes.

El laboratorio cubre el día local hasta 23:59 y trae formularios ficticios publicados, sin cuentas definitivas. **Mantener terminal abierta: Enter o Ctrl+C elimina sus evidencias, ejecuciones, planes, identidades, sesiones y códigos**. No usar `kill -9`; si el motor cae, revisar limpieza antes de repetir. El bucket/políticas persisten como configuración del módulo, sin archivos de prueba.

## Archivos y pendientes

Nuevos: `src/features/execution/{types.ts,repository.ts,ExecutionWorkspace.tsx}`, migraciones `*_m04_*.sql`, política versionada en `supabase/storage/`, instalador `supabase/scripts/migrate-storage-local.mjs`, runners `supabase/tests/m04*.mjs` y `tests/execution.test.tsx`. Integración en Auth (`types`, `client`, `AuthenticatedApp`, `AuthScreen`), planificación (`types`, `repository`, `PlanningWorkspace`), tipo persistente `stores/types.ts`, estilos M04 añadidos al final y documentación/resultados Fase 2.

Pendientes fuera del incremento: catálogos comerciales y cantidades específicas por asignación; aprobación de reportes/implementaciones; resolución/correctivas de incidencias; mapas analíticos; offline; política productiva de retención/respaldos/borrado, consentimiento y gestión de dispositivos. La firma no acredita identidad jurídica y GPS de navegador no ofrece atestación antifraude; no se han prometido esas capacidades. No se crean servicios externos para resolverlo.

La adaptación Android se verifica en viewport móvil de Chrome; falta prueba en teléfono físico. La infraestructura sigue sólo en loopback del Mac, por lo que cualquier acceso de un teléfono requerirá un mecanismo seguro previamente autorizado. No se abren puertos/LAN ni se instala nada para ello. No se avanza al siguiente módulo.
