# APP MAPEO · Modelo relacional propuesto

> **M07 vigente (28-10-2026):** copia mínima de trabajo y borradores en IndexedDB; recibos privados de sincronización con actor/dispositivo/UUID y tiempos separados. M04/M05 conservan los hechos oficiales; GPS offline siempre no verificado. Dos migraciones nuevas, sin reescribir las anteriores. [Modelo efectivo y pruebas](M07_IMPLEMENTACION.md).

> **M06 vigente (27-10-2026):** dashboard de lectura y mapa Leaflet sobre entidades M01–M05, sin tablas ni copias nuevas; métricas por jornada y ubicación sólo de PDV autorizados. [Fórmulas, implementación y laboratorio](M06_IMPLEMENTACION.md).

> **M05 vigente (27-10-2026):** un reporte por visita finalizada; presentaciones y decisiones inmutables, verificación documental independiente por implementación y seguimiento de incidencias M04 mediante acciones. No se duplican ni corrigen retrospectivamente datos de ejecución. [Implementación, pruebas y laboratorio](M05_IMPLEMENTACION.md).

> **Estado M04 (26-10-2026):** ejecución/tareas/ cantidades, formularios versionados, GPS/excepciones, incidencias y evidencias aplicados; radio inicial 150 m configurable, plan congelado al inicio. Sin catálogos comerciales definitivos ni reportes. [Modelo efectivo](M04_IMPLEMENTACION.md).

> **Estado M03 (26-10-2026):** plantillas/paradas, rutas diarias, asignaciones/tareas previstas y registro privado de idempotencia aplicados. Sin tablas de ejecución. Ventanas del mismo día en Guayaquil, contexto excepcional limitado por visita y vigencia. [Modelo efectivo](M03_IMPLEMENTACION.md).

> **Estado M02 (26-10-2026):** cadenas, PDV, responsabilidades, concesiones y solicitudes aplicados. Ciudad derivada de zona; latitud/longitud opcionales sin PostGIS; estados pendiente/aprobada/rechazada. El diseño futuro inferior se conserva como antecedente. [Esquema efectivo y decisiones](M02_IMPLEMENTACION.md).

> **Estado M01:** perfil, roles, acceso, ciudades/zonas, ámbitos, supervisor–trabajador y auditoría ya implementados localmente. Ver [M01_IMPLEMENTACION](M01_IMPLEMENTACION.md). Las demás entidades permanecen propuestas; no se crearon establecimientos u otros módulos.

**PROPUESTO, no es SQL ejecutable.** Las tablas «F2» se prepararían después de aprobación; las demás son dependencias futuras. No se ha creado ninguna tabla. PostgreSQL será la fuente de verdad; Auth y Storage mantienen sus esquemas administrados.

## 1. Convenciones e invariantes

- UUID para entidades de negocio; `created_at timestamptz` del servidor y, cuando corresponda, `updated_at`, `created_by`, `row_version` para concurrencia optimista. Puentes usan PK compuesta cuando no necesitan historial propio. Excepción: catálogo estático de roles con código estable como PK.
- Relaciones por FK; nombres, correos, SKU y direcciones no son identidades de usuario o establecimiento. Índices en FK y claves usadas por RLS.
- Eventos UTC; fechas de servicio y recurrencia interpretadas explícitamente en `America/Guayaquil`. Ventanas concretas como inicio/fin `timestamptz`, no cadenas libres.
- Una organización por proyecto, propuesta D01. No se promete aislamiento multiempresa con el modelo actual. Marcas y cadenas no son tenants.
- No duplicar correo/contraseña de Auth ni estado de autorización en metadata del usuario. Catálogos se desactivan; no se borran filas referenciadas por historial. FK históricas con eliminación restringida.
- FKs evitan referencias inexistentes; RPC/constraints adicionales deben comprobar que las relaciones pertenecen al mismo local, versión y ámbito. RLS por sí sola no valida toda esa integridad.

## 2. Identidad, autorización y territorio · F2

| Entidad y esquema | Campos principales propuestos | Relación / integridad |
| --- | --- | --- |
| `auth.users` (administrado) | Identidad Auth | No recrear ni modificar con SQL de aplicación |
| `public.profiles` | `id`, `full_name`, timestamps | `id` PK y FK Auth; nombre público mínimo para usuarios autorizados. Sin correo ni rol editable |
| `private.roles` | `code`, `label` | Códigos fijos `admin/supervisor/field`; permisos definidos en matriz versionada. No editor dinámico de permisos en F2 |
| `private.user_access` | `user_id`, `role_code`, `active`, `scope_mode`, `tokens_valid_after` | PK/FK perfil; un rol por usuario. `scope_mode=zones/global`; global sólo para admin. Inactivo por defecto |
| `public.cities` | `id`, `code`, `name`, `active` | Código único; Quito y Guayaquil como referencias iniciales |
| `public.zones` | `id`, `city_id`, `code`, `name`, `active` | Ciudad 1:N zonas; código único por ciudad |
| `private.user_zones` | `user_id`, `zone_id` | PK compuesta, ámbitos territoriales explícitos; retirar vínculo se audita |
| `private.supervisor_workers` | `id`, `supervisor_id`, `worker_id`, `assigned_at`, `revoked_at` | Ambos FK perfil. Sin autorrelación; roles válidos comprobados en servidor. Propuesta: un supervisor primario vigente por trabajador, con unicidad parcial cuando `revoked_at` es nulo |
| `private.supervisor_stores` | `id`, `supervisor_id`, `store_id`, `assigned_at`, `revoked_at` | Responsabilidad explícita por establecimiento; pareja vigente única. No se deriva sólo de compartir ciudad |
| `private.store_access_grants` | `id`, `user_id`, `store_id`, `reason`, `expires_at?`, `revoked_at`, `granted_by` | Acceso de campo a un PDV autorizado fuera de una asignación concreta; no contiene agenda ni concede derecho a check-in. Pareja vigente sin duplicados |
| `private.identity_operations` | `id`, `idempotency_key`, `requested_by`, `target_user_id?`, `operation`, `status`, `error_code?`, timestamps | Seguimiento durable de altas/bloqueos/reintentos Auth. Datos de invitación mínimos, protegidos y sujetos a retención. Nunca contraseñas, OTP o tokens |

`user_access` es la única autoridad de rol/activación. `user_zones` limita territorio; los vínculos de equipo y local limitan responsabilidades dentro de él. Un cambio de zona no asigna automáticamente un equipo o establecimiento. El acceso de campo en F2 se concede explícitamente por `store_access_grants`; cuando existan asignaciones, éstas podrán otorgar acceso adicional durante su vigencia. No es una copia provisional de `assignments`: autoriza consulta, sin fecha de visita ni actividades.

La responsabilidad primaria única es una recomendación pendiente (D02), no una decisión confirmada. Se conserva historial cerrando vínculos, no sobrescribiendo silenciosamente al supervisor. Delegaciones múltiples o supervisión entre supervisores requieren reglas explícitas posteriores.

## 3. Catálogos, establecimientos y solicitudes · F2

| Entidad | Campos principales propuestos | Relación / integridad |
| --- | --- | --- |
| `public.chains` | `id`, `name`, `normalized_name`, `active` | Cadena 1:N establecimientos; normalización para búsqueda, no PK por nombre |
| `public.brands` | `id`, `name`, `active` | Marca 1:N productos |
| `public.products` | `id`, `brand_id`, `sku?`, `name`, `unit`, `active` | FK marca; propuesta SKU único cuando existe, confirmar política/códigos reales antes de carga |
| `public.materials` | `id`, `name`, `unit`, `active` | Materiales independientes de productos; marca sólo si el negocio la exige más adelante |
| `public.stores` | `id`, `zone_id`, `chain_id?`, `name`, `address`, `normalized_name`, `normalized_address`, `location?`, `active`, `row_version` | Ciudad se deriva de zona. Punto `geography(Point,4326)` con GiST cuando PostGIS se apruebe. Una sede existe una vez y acumula visitas/implementaciones |
| `public.store_requests` | `id`, `requested_by`, `zone_id`, `chain_id?`, `proposed_fields`, `status`, `reviewed_by?`, `reviewed_at?`, `reason?`, `store_id?`, `idempotency_key` | `pending/approved/rejected/cancelled`; JSON sólo como propuesta validada/versionada, no datos maestros. Decisión terminal con revisor/motivo; aprobación vincula una única sede nueva o existente |
| `private.audit_events` | `id`, `actor_id?`, `entity_name`, `entity_id`, `action`, `changes`, `reason?`, `request_id`, `occurred_at` | Historial de servidor append-only. `actor_id` FK perfil, nulo sólo para sistema identificado. Objetivo polimórfico controlado por funciones; `entity_id` no es una FK universal |

En F2 de desarrollo se recomienda permitir local sin coordenadas, explícitamente incompleto, sin inventar una ubicación válida. En fases de visitas se impedirá registro GPS contra un PDV sin coordenadas y política validadas. La solicitud puede capturar coordenadas manuales si se incluyen y validan; no se implementa lectura GPS en F2.

Duplicados: candidatos por cadena, nombre/dirección normalizados y proximidad si ambos puntos existen. Sin umbral espacial aprobado no se declara automática la coincidencia. La revisión humana puede vincular la solicitud a un local existente. No imponer unicidad absoluta de nombre/dirección/proximidad: puede haber locales legítimos coincidentes. Una clave comercial única sólo será restricción dura si la empresa confirma su semántica. La aprobación será transaccional e idempotente, con reconsulta/bloqueo frente a aprobaciones concurrentes; los posibles duplicados fuera de ámbito se remiten a admin sin exponerlos al solicitante.

La propuesta de una solicitud es un documento histórico, por eso puede conservar nombre/dirección originales aunque después cambie el local. No es una segunda tabla de establecimientos. Una aprobación de local en una zona propia no concede automáticamente responsabilidad al supervisor revisor; esa responsabilidad se otorga expresamente. La aprobación por un administrador puede conceder acceso de consulta al solicitante con motivo auditado, si sigue autorizado en la zona.

## 4. Rutas, planificación y visitas · F3

| Entidad | Campos principales propuestos | Relación / integridad |
| --- | --- | --- |
| `public.route_templates` | `id`, `name`, `owner_id`, `recurrence_rule`, `timezone`, `active`, `row_version` | Plantilla recurrente; regla validada, sin optimización automática |
| `public.route_template_stops` | `id`, `template_id`, `store_id`, `sequence`, `window_start_local`, `window_end_local` | Paradas y ventanas locales de plantilla; orden único por plantilla |
| `public.route_template_items` | `id`, `stop_id`, `activity_type`, `material_id?`, `planned_material_quantity?`, `notes` | Actividades esperadas de cada parada recurrente |
| `public.route_template_item_products` | `template_item_id`, `product_id`, `planned_quantity` | Productos/cantidades del plan recurrente; la generación concreta una copia independiente en la asignación diaria |
| `public.route_runs` | `id`, `template_id?`, `field_user_id`, `service_date`, `planned_by`, `idempotency_key` | Ruta diaria concreta, manual si no tiene plantilla. Generación recurrente sin duplicar plantilla/trabajador/fecha; resumen de estado derivado de asignaciones |
| `public.assignments` | `id`, `route_run_id`, `store_id`, `sequence`, `window_start`, `window_end`, `status`, `assigned_by`, `row_version` | Ventana concreta inicio < fin. El trabajador se deriva de la ruta diaria; todos los locales requieren ámbito autorizado |
| `public.assignment_items` | `id`, `assignment_id`, `activity_type`, `material_id?`, `planned_material_quantity?`, `notes` | Múltiples tareas por asignación; tipo entre los cinco confirmados; cantidad material no negativa si corresponde |
| `public.assignment_item_products` | `assignment_item_id`, `product_id`, `planned_quantity` | PK compuesta; cantidades planificadas no negativas y unidad coherente |
| `public.extra_visit_requests` | `id`, `requester_id`, `store_id`, `reason`, `status`, `reviewed_by?`, `decided_at?`, `assignment_id?` | Aprobación genera/vincula asignación; nunca autoriza visita sólo cambiando estado desde cliente |
| `public.visits` | `id`, `assignment_id`, `status`, `checkin_at?`, `checkout_at?` | Propuesta: una ejecución por asignación, `assignment_id` único. Sin duplicar trabajador/local; reintento de red idempotente |
| `public.gps_events` | `id`, `visit_id`, `kind`, `location?`, `accuracy_m?`, `distance_m?`, `device_time?`, `server_received_at`, `validation_status` | Append-only; evento check-in/out, lectura fallida diferenciada de coordenada válida |
| `public.gps_exceptions` | `id`, `visit_id`, `gps_event_id?`, `reason`, `status`, `reviewed_by?`, `reviewed_at?`, `decision_notes?` | Excepción justificada separada de `gps_valid`; no transforma un fallo en lectura validada |

La ruta diaria contiene al trabajador y la fecha de servicio; la asignación contiene local y ventanas concretas; la visita contiene la ejecución. Esta normalización sustituye las copias de `field_user_id/store_id/planned_date` del modelo lógico inicial. Se obtienen por join en DTO/API. Tras iniciar una visita se congelan trabajador, local, tareas y cantidades del plan asociado; replanificar trabajo no ejecutado se audita, y corregir contexto ejecutado exige un procedimiento versionado, nunca mover su historial a otro local.

Las plantillas pueden cambiar sin reescribir rutas diarias ya generadas. La parada de plantilla no es la autoridad de una visita histórica. Restricciones iniciales propuestas: ventanas dentro de la fecha de servicio local y sin cruces de medianoche hasta decisión D10; comprobar superposiciones evidentes por trabajador en servidor. Más de una ejecución válida por asignación exige nueva decisión/modelo, no eliminar la unicidad por conveniencia.

## 5. Actividades, implementaciones, reportes y formularios · F4–F6

| Entidad | Campos principales propuestos | Relación / integridad |
| --- | --- | --- |
| `public.activities` | `id`, `visit_id`, `assignment_item_id?`, `implementation_id?`, `activity_type`, `created_by` | Actividad ligada a visita; implementación opcional persistente en el mismo local. La tarea pertenece a la asignación de esa visita |
| `public.implementations` | `id`, `store_id`, `brand_id?`, timestamps | Identidad persistente; el estado operativo está en su revisión vigente |
| `public.implementation_revisions` | `id`, `implementation_id`, `revision_number`, `status`, `material_id?`, `material_quantity?`, `installed_at?`, `created_by` | Único implementación/número; nueva versión ante cambio de ejecución relevante; contenido histórico inmutable |
| `public.implementation_products` | `implementation_revision_id`, `product_id`, `quantity` | Cantidad declarada para esa versión persistente; no sobrescribe cantidades planificadas |
| `public.reports` | `id`, `activity_id` | Relación 1:1 con actividad; identidad estable del reporte, sin estado paralelo |
| `public.report_revisions` | `id`, `report_id`, `revision_number`, `form_version_id?`, `implementation_revision_id?`, `actual_material_quantity?`, `material_missing_reason?`, `notes`, `submitted_at?`, `created_by` | Único reporte/número; borrador editable sólo por autor autorizado; contenido bloqueado al enviar |
| `public.report_products` | `report_revision_id`, `product_id`, `actual_quantity`, `missing_reason?` | PK compuesta; ejecutado por versión del reporte. Plan se consulta en asignación congelada, sin otra copia mutable |
| `public.reviews` | `id`, `report_revision_id`, `reviewer_id`, `decision`, `notes?`, `reviewed_at` | Una decisión terminal por revisión propuesta; `approved/observed`. Observación exige comentario; no autorrevisión; append-only |
| `public.form_templates` | `id`, `name`, `activity_type`, `active`, `created_by` | Identidad de plantilla |
| `public.form_versions` | `id`, `template_id`, `version_number`, `status`, `published_at?` | Único plantilla/número; `draft/published/archived`; estructura publicada inmutable |
| `public.form_fields` | `id`, `version_id`, `field_key`, `label`, `type`, `required`, `config`, `condition?`, `sort_order` | Clave única por versión; tipos y condiciones permitidos validados en servidor |
| `public.form_answers` | `report_revision_id`, `field_id`, `value` | PK compuesta; FK compuesta/trigger asegura que el campo pertenece a la versión del reporte; valor validado por tipo |

Normalizaciones respecto al documento 03 original:

1. `report_revisions` cumple también la función de la anterior `form_submissions`; no se crea una segunda entidad de envío con otro estado. Los campos variables se guardan en `form_answers`; datos de producto/cantidad canónicos viven en `report_products`, sin duplicarlos en respuestas JSON.
2. `activities.status` del frontend es un DTO: borrador si la versión vigente no está enviada, enviada si no tiene decisión, observada/aprobada según su revisión. Una observación permite nueva versión de corrección; no se reescribe la respuesta histórica. No se puede crear otra revisión para esconder un envío aún pendiente; cambios de un aprobado requieren apertura explícita y auditada.
3. `implementations.status` se deriva de su última revisión. Un reporte enlaza la **versión exacta** de implementación que describe; una aprobación antigua no verifica una nueva versión. «Instalada y verificada» exige versión vigente instalada y reporte aplicable aprobado. Una implementación parcial puede tener un reporte aprobado y seguir siendo parcial: el resultado y la revisión no se fusionan.
4. Auditoría explica quién cambió qué; versiones preservan el contenido reproducible. No se usa un diff genérico como única copia de un formulario, implementación o reporte histórico.

Al enviar implementación, se validan por cada revisión vinculada: cantidades, faltantes justificados y fotos antes/después efectivamente cargadas. No basta un nombre de archivo, URL o placeholder. `form_version_id` puede estar vacío sólo en borrador inicial si aún no se eligió plantilla; antes de enviar será obligatorio y deberá ser publicada/autorizada. Una plantilla archivada mantiene legibles los reportes anteriores.

Tipo de actividad, tarea asignada y plantilla deben ser compatibles; una actividad extraordinaria o implementación no planificada exige el contexto/permisos aprobados para ese flujo. Cantidades de productos y materiales conservan su propia unidad, sin sumar unidades heterogéneas como un único cumplimiento. Las columnas canónicas de cantidades no se repiten en `form_answers`.

## 6. Incidencias, acciones y evidencias · F4–F5

| Entidad | Campos principales propuestos | Relación / integridad |
| --- | --- | --- |
| `public.incidents` | `id`, `store_id`, `report_revision_id?`, `implementation_revision_id?`, `priority`, `status`, `description`, `created_by` | Local obligatorio permite incidencias independientes; si hay origen, debe corresponder al mismo local |
| `public.corrective_actions` | `id`, `incident_id`, `assignee_id`, `priority`, `due_at`, `status`, `created_by`, `closed_by?`, `closed_at?` | Creadas/asignadas por supervisor/admin; trabajador declara resolución, supervisor verifica cierre. Responsables dentro de ámbito |
| `public.evidence` | `id`, `report_revision_id?`, `corrective_action_id?`, `kind`, `bucket_id`, `object_path`, `uploaded_by`, `captured_at?`, `uploaded_at?`, `mime_type`, `byte_size`, `upload_status` | Exactamente un padre: versión de reporte o acción correctiva. Múltiples archivos por padre; bucket/ruta únicos. `before/after/other`; archivos privados |

Evidencia de reporte obtiene actividad e implementación por FK, evitando tres enlaces que puedan contradecirse. Estado de carga `pending/ready/rejected`; sólo `ready` cuenta. Las firmas/fotos y GPS son datos sujetos a política de privacidad, no datos públicos de catálogo. No guardar URLs firmadas: se generan cuando se autoriza una descarga. No escribir manualmente registros en `storage.objects`; la API de Storage administra los objetos.

Una alerta es una proyección de condiciones pendientes, no otra copia de la incidencia ni una acción correctiva automática. Si más adelante se necesitan entrega de notificaciones y deduplicación, se diseñará su registro técnico en esa fase; no se agrega un canal externo en F2.

## 7. Estados y transiciones que deben preservarse

| Agregado | Estados | Autoridad y restricciones |
| --- | --- | --- |
| Asignación | `planned/rescheduled/cancelled/completed/missed` | Supervisor/admin; `completed` no significa aprobación de reporte |
| Visita | `planned/checked_in/checkout_pending/finished/exception_pending/cancelled` | RPC de eventos valida plan, GPS y formulario; no cliente directo |
| Reporte, estado derivado | `draft/submitted/observed/approved` | Autor envía; revisor distinto decide sobre versión exacta |
| Implementación | `pending/in_progress/partial/installed/maintenance/removed` | Revisión nueva; verificación independiente y vinculada a versión |
| Incidencia | `open/in_progress/resolved_pending_verification/closed` | Cierre verificado; declaración de campo no cierra |
| Acción correctiva, propuesto | `assigned/in_progress/resolved_pending_verification/closed/cancelled` | Asignación/cancelación por supervisor/admin; cierre supervisado |

Las transiciones definitivas se aprobarán en sus fases. F2 no implementa check-in, aprobación de reportes ni acciones correctivas.

## 8. Diagramas ER por dominio

Las entidades compartidas se repiten entre diagramas para mantenerlos legibles. Los enlaces representan FK funcionales principales; se omiten las FK repetitivas de autor/timestamps. Las opcionalidades exactas están en las tablas anteriores. Prefijos de esquema documentados arriba; `AUTH_USERS` es administrada.

```mermaid
erDiagram
    AUTH_USERS ||--o| PROFILES : identidad
    PROFILES ||--o| USER_ACCESS : autorizacion
    ROLES ||--o{ USER_ACCESS : rol
    PROFILES ||--o{ USER_ZONES : alcance
    ZONES ||--o{ USER_ZONES : territorio
    CITIES ||--o{ ZONES : contiene
    PROFILES ||--o{ SUPERVISOR_WORKERS : supervisor
    PROFILES ||--o{ SUPERVISOR_WORKERS : trabajador
    PROFILES ||--o{ SUPERVISOR_STORES : responsable
    STORES ||--o{ SUPERVISOR_STORES : responsabilidad
    PROFILES ||--o{ STORE_ACCESS_GRANTS : consulta_campo
    STORES ||--o{ STORE_ACCESS_GRANTS : acceso
    ZONES ||--o{ STORES : ubica
    CHAINS o|--o{ STORES : agrupa
    BRANDS ||--o{ PRODUCTS : ofrece
    PROFILES ||--o{ STORE_REQUESTS : solicita
    ZONES ||--o{ STORE_REQUESTS : zona_propuesta
    CHAINS o|--o{ STORE_REQUESTS : cadena_propuesta
    STORES o|--o{ STORE_REQUESTS : resultado
    PROFILES ||--o{ IDENTITY_OPERATIONS : solicita_operacion
    PROFILES o|--o{ AUDIT_EVENTS : actor
```

```mermaid
erDiagram
    PROFILES ||--o{ ROUTE_TEMPLATES : planifica
    ROUTE_TEMPLATES ||--o{ ROUTE_TEMPLATE_STOPS : paradas
    STORES ||--o{ ROUTE_TEMPLATE_STOPS : destino
    ROUTE_TEMPLATE_STOPS ||--o{ ROUTE_TEMPLATE_ITEMS : actividades
    MATERIALS o|--o{ ROUTE_TEMPLATE_ITEMS : material
    ROUTE_TEMPLATE_ITEMS ||--o{ ROUTE_TEMPLATE_ITEM_PRODUCTS : plan_recurrente
    PRODUCTS ||--o{ ROUTE_TEMPLATE_ITEM_PRODUCTS : producto
    ROUTE_TEMPLATES o|--o{ ROUTE_RUNS : origina
    PROFILES ||--o{ ROUTE_RUNS : trabajador
    ROUTE_RUNS ||--o{ ASSIGNMENTS : jornada
    STORES ||--o{ ASSIGNMENTS : destino
    ASSIGNMENTS ||--o{ ASSIGNMENT_ITEMS : tareas
    MATERIALS o|--o{ ASSIGNMENT_ITEMS : material
    ASSIGNMENT_ITEMS ||--o{ ASSIGNMENT_ITEM_PRODUCTS : plan
    PRODUCTS ||--o{ ASSIGNMENT_ITEM_PRODUCTS : producto
    PROFILES ||--o{ EXTRA_VISIT_REQUESTS : solicita
    STORES ||--o{ EXTRA_VISIT_REQUESTS : destino
    ASSIGNMENTS o|--o| EXTRA_VISIT_REQUESTS : autorizada_como
    ASSIGNMENTS ||--o| VISITS : ejecucion
    VISITS ||--o{ GPS_EVENTS : eventos
    VISITS ||--o{ GPS_EXCEPTIONS : excepciones
    GPS_EVENTS o|--o{ GPS_EXCEPTIONS : lectura
```

```mermaid
erDiagram
    VISITS ||--o{ ACTIVITIES : contiene
    ASSIGNMENT_ITEMS o|--o{ ACTIVITIES : tarea
    STORES ||--o{ IMPLEMENTATIONS : mantiene
    BRANDS o|--o{ IMPLEMENTATIONS : marca
    IMPLEMENTATIONS o|--o{ ACTIVITIES : objeto
    IMPLEMENTATIONS ||--o{ IMPLEMENTATION_REVISIONS : historial
    MATERIALS o|--o{ IMPLEMENTATION_REVISIONS : material
    IMPLEMENTATION_REVISIONS ||--o{ IMPLEMENTATION_PRODUCTS : detalle
    PRODUCTS ||--o{ IMPLEMENTATION_PRODUCTS : producto
    ACTIVITIES ||--o| REPORTS : reporte
    REPORTS ||--o{ REPORT_REVISIONS : versiones
    IMPLEMENTATION_REVISIONS o|--o{ REPORT_REVISIONS : version_reportada
    REPORT_REVISIONS ||--o{ REPORT_PRODUCTS : cantidades
    PRODUCTS ||--o{ REPORT_PRODUCTS : producto
    FORM_TEMPLATES ||--o{ FORM_VERSIONS : versiona
    FORM_VERSIONS ||--o{ FORM_FIELDS : preguntas
    FORM_VERSIONS o|--o{ REPORT_REVISIONS : plantilla
    REPORT_REVISIONS ||--o{ FORM_ANSWERS : respuestas
    FORM_FIELDS ||--o{ FORM_ANSWERS : campo
    REPORT_REVISIONS ||--o| REVIEWS : decision
    PROFILES ||--o{ REVIEWS : revisor
    STORES ||--o{ INCIDENTS : local
    REPORT_REVISIONS o|--o{ INCIDENTS : origen
    IMPLEMENTATION_REVISIONS o|--o{ INCIDENTS : objeto
    INCIDENTS ||--o{ CORRECTIVE_ACTIONS : acciones
    PROFILES ||--o{ CORRECTIVE_ACTIONS : responsable
    REPORT_REVISIONS o|--o{ EVIDENCE : archivos_reporte
    CORRECTIVE_ACTIONS o|--o{ EVIDENCE : archivos_resolucion
```

## 9. Índices, concurrencia y dependencias

Prioritarios: `profiles(id)`, `user_access(user_id)`, `user_zones(user_id,zone_id)` y reverso, vínculos vigentes por supervisor/trabajador/local, `stores(zone_id,active)`, FK de catálogos y normalizaciones de búsqueda, `store_requests(requested_by,status)` y `(zone_id,status)`. Índice espacial sólo si se incorpora PostGIS. Índices de FK/contexto y colas se añadirán con cada módulo futuro, no por anticipado en F2.

Las operaciones sensibles bloquearán filas o exigirán `row_version`, transacción y clave idempotente ligada a actor, operación y huella del contenido. Repetir clave con distinto contenido produce conflicto; no devuelve resultados de otro actor. Restricciones definitivas e índices se revisarán con las migraciones, incluyendo carreras entre revocación de ámbito y mutación. Claves únicas/FK pueden revelar existencia a través de errores: responder con conflictos sanitizados, sin detalles de otra zona.

Orden de dependencias: Auth administrado → perfil/roles/acceso y ciudades/zonas → catálogos/locales → vínculos de ámbito/solicitudes → rutas/asignaciones → visitas → actividades/implementaciones/formularios → reportes/evidencias → revisiones/incidencias/acciones. Auditoría se incorpora desde la primera tabla de negocio.

El modelo es más amplio que el lote F2. El [plan](PLAN_IMPLEMENTACION.md) define exactamente qué crear primero y qué permanece diseñado pero sin implementar.
