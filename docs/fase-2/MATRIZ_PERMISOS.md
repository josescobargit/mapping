# APP MAPEO · Matriz de permisos y diseño RLS

> **M07 vigente (28-10-2026):** espacio local no confirmado exclusivo de campo. Cada envío revalida identidad, sesión y permisos actuales; no amplía zonas, equipos ni ventanas. Recibos con RLS forzada, sin acceso directo cliente; GPS offline requiere revisión. Administradores y supervisores conservan sus vistas online. [Seguridad y resolución de conflictos](M07_IMPLEMENTACION.md).

> **M06 vigente (27-10-2026):** agregados y opciones filtrados en servidor por permiso vigente; campo sólo jornada propia, sin mapa ni coordenadas. Las decisiones permanecen en M03–M05. [Fórmulas, implementación y laboratorio](M06_IMPLEMENTACION.md).

> **M05 vigente (27-10-2026):** supervisor vigente decide reportes/implementaciones ajenos; administradores gestionan cola e incidencias en ámbito sin heredar aprobación documental (D03). Campo responde con anexos y acciones explícitas. Revocación territorial/equipo/PDV efectiva y autoverificación prohibida. [Implementación, pruebas y laboratorio](M05_IMPLEMENTACION.md).

> **M04 vigente (26-10-2026):** trabajador sólo ejecución propia autorizada; supervisor consulta equipo/PDV y decide excepciones GPS; administradores consultan en ámbito y global publica formularios. Storage privado, sin enlaces públicos. Finalizar no aprueba reportes ni verifica implementaciones. [Reglas y pruebas](M04_IMPLEMENTACION.md).

> **M03 vigente (26-10-2026):** global/zonal en ámbito; supervisor sólo equipo y PDV responsables; campo sólo planificación propia. El supervisor puede autorizar una excepción temporal motivada, sin concesión permanente. Contexto del PDV sólo por la visita y su ventana; revocar equipo/responsabilidad/zona lo retira. [Políticas y pruebas](M03_IMPLEMENTACION.md).

> **Reglas efectivas M02 (26-10-2026):** sólo administradores autorizados revisan solicitudes ajenas en su ámbito; supervisor/campo solicitan y consultan las propias. Sólo el global gestiona responsabilidades/concesiones; aprobar no concede acceso automáticamente. Sin cancelación de solicitudes en este incremento. Estas reglas aprobadas prevalecen sobre la propuesta inicial inferior. [RLS y pruebas](M02_IMPLEMENTACION.md).

> **M01 verificado, 26-10-2026:** las reglas aplicables de identidad/territorio/equipo ya tienen RLS, grants y RPC globales probadas por SQL y JWT/Data API. [Implementación y límites](M01_IMPLEMENTACION.md). Las filas de módulos posteriores y el aprovisionamiento Auth de servidor siguen pendientes.

**PROPUESTO, sin políticas implementadas.** Este documento define el comportamiento que deberán demostrar las pruebas futuras. Los filtros y perfiles demo actuales no son mecanismos de seguridad.

## 1. Principios y alcance

Denegación por defecto para `anon`, usuarios sin perfil/acceso completo y usuarios desactivados. Un usuario autenticado no obtiene acceso general por conocer un UUID. El servidor deriva al actor de `auth.uid()` y sus autorizaciones de tablas privadas, no de parámetros `role`, `supervisor_id`, metadata editable o ruta del cliente.

En la propuesta inicial, `admin` global puede gestionar datos globales y autorizaciones; un admin de ámbito zonal sólo gestiona establecimientos/solicitudes de sus zonas y consulta catálogos compartidos. Cambiar identidades, roles, concesiones y catálogos globales exige administrador global. No se añade un rol SQL por trabajador ni un diseñador de permisos dinámicos. El catálogo `roles` es fijo y las reglas se versionan en migraciones.

`admin/supervisor/field` son roles de aplicación, distintos de los roles PostgreSQL `anon/authenticated`. Las políticas de usuario se dirigen a `authenticated` y consultan el rol efectivo en DB; no confían en que el navegador seleccione un rol SQL.

El supervisor necesita **zona autorizada y responsabilidad explícita sobre el local**. Para consultar la ejecución de un trabajador necesita además relación vigente supervisor–trabajador. El personal de campo necesita zona autorizada y propiedad de la asignación/reporte, o una concesión explícita de consulta de local. Compartir zona no concede lectura del trabajo de todos.

## 2. Matriz funcional

«Ámbito» significa que todas las relaciones requeridas pasan la comprobación de servidor. Las filas posteriores a F2 describen obligaciones futuras, no funcionalidades habilitadas por este diseño.

| Recurso / acción | Administrador | Supervisor | Personal de campo | Fase |
| --- | --- | --- | --- | --- |
| Sesión y perfil propio | Consultar; cambiar nombre mediante operación limitada | Igual | Igual | F2 |
| Perfiles de otros | Global: consulta administrativa mínima; zonal: resumen autorizado | Sólo equipo vigente; sin correo/Auth de otros | Sin directorio; sólo datos mínimos de su contexto | F2 |
| Crear cuentas, roles, activación y ámbitos | Sólo global, vía servidor auditado | Denegado | Denegado | F2 |
| Ciudades/zonas | Global administra; zonal consulta asignadas | Consulta asignadas | Consulta asignadas | F2 |
| Cadenas, marcas, productos, materiales compartidos | Global administra; zonal consulta | Consulta autorizada de catálogo | Consulta catálogo activo | F2 |
| Locales | CRUD en ámbito; desactivar, sin borrar historial | Consultar locales bajo responsabilidad; solicitar cambios vía flujo autorizado | Consultar locales concedidos/asignados; no editar maestros | F2 |
| Solicitud de alta de PDV | Revisar en ámbito; autor no decide su propia solicitud | Solicitar; revisar las de su equipo en zonas propias | Crear/consultar propias; cancelar pendiente mediante RPC | F2 |
| Rutas/asignaciones | Crear/reprogramar en ámbito | Crear/reprogramar para equipo y locales autorizados | Sólo consultar propias | F3 |
| Visita extraordinaria | Decidir en ámbito | Decidir solicitud de equipo/local autorizado | Solicitar; no generar asignación ni autoautorizarse | F3 |
| Visita y GPS | Consultar en ámbito; no falsificar eventos | Consultar ejecución de equipo/local; decidir excepción autorizada | Registrar eventos de asignación propia vía RPC | F3 |
| Actividades/reportes/evidencias | Consultar en ámbito; sin alterar contenido ajeno | Consultar en ámbito; puede ser autor sólo si tiene asignación autorizada | Crear/corregir borrador propio y enviar por RPC | F4 |
| Implementaciones | Consultar; operaciones autorizadas mediante historial | Consultar en ámbito, verificar por revisión correspondiente | Reportar dentro de visita autorizada; sin sobrescribir verificación | F4–F5 |
| Aprobar/observar reportes | No se concede aprobación sólo por ser admin; administrar ámbito/cola | Revisor autorizado distinto del autor, sobre versión enviada | Denegado | F5 |
| Incidencias | Consultar/gestionar en ámbito | Gestionar en ámbito | Crear/consultar propias o asignadas autorizadas | F5 |
| Acciones correctivas | Crear/asignar en ámbito | Crear/asignar y verificar cierre en ámbito | Trabajar sólo las asignadas; declarar resolución, sin cierre verificado | F5 |
| Formularios | Global edita/publica versiones | Consultar publicadas e históricas necesarias | Consultar versión autorizada para su actividad | F6 |
| Auditoría | Global consulta minimizada; zonal sólo eventos autorizados | Historial operativo reducido de objetos de su ámbito | Historial propio del producto, no tabla de auditoría | Desde F2 |
| Fotos privadas | Acceso por padre autorizado y política aprobada | Igual en su ámbito | Propias/autorizadas; sin listado general del bucket | F4 |

La capacidad de revisar reportes de un supervisor está pendiente: no se presupone que otro supervisor o un admin pueda hacerlo por defecto. D03/D11 deberán definir un revisor autorizado antes de implementar ese flujo. No se modifica el requisito de revisión humana ni se permite autoaprobación.

## 3. Predicados de autorización conceptuales

Los siguientes son **contratos de diseño**, no funciones ni SQL existentes:

| Predicado | Condición mínima |
| --- | --- |
| `active_actor()` | JWT válido; `auth.uid()` no nulo; acceso activo; perfil coherente; `iat` posterior al corte de tokens; sesión indicada por `session_id` no revocada según el helper privado |
| `global_admin()` | Actor activo, rol `admin`, `scope_mode=global` |
| `zone_allowed(z)` | Global admin o vínculo actual en `user_zones` |
| `supervises(u)` | Actor supervisor; vínculo vigente con `u` y zonas compatibles. Las nuevas asignaciones exigen además destinatario activo; un autor desactivado no borra el historial autorizado de supervisión |
| `responsible_store(s)` | Actor supervisor; vínculo vigente en `supervisor_stores`; zona del local autorizada |
| `can_read_store(s)` | Actor activo y: admin en ámbito; supervisor responsable; o campo con zona y concesión explícita vigente/asignación autorizada |
| `can_read_assignment(a)` | Actor activo y: admin en ámbito; o supervisor responsable del local y del trabajador; o trabajador de la ruta diaria, con zona autorizada |
| `can_review_request(r)` | Admin en zona o supervisor de su solicitante y zona; autor distinto del revisor. Excepción explícita para PDV nuevo sin local todavía |
| `can_read_report(v)` | Ascender versión → reporte → actividad → visita → asignación autorizada; respetar autor y ámbito de la fila |
| `can_review_report(v)` | Supervisor autorizado sobre autor y local; versión enviada sin decisión; actor distinto del autor; contexto/versiones coherentes |

En F2, `can_read_store` usará las concesiones explícitas; no se crearán políticas que consulten tablas de asignaciones aún inexistentes. La migración F3 añadirá ese camino con sus pruebas. Un permiso de consulta de PDV nunca habilita por sí mismo check-in o visita extraordinaria.

`public.my_access()` será una RPC de salida mínima para el propio actor, sin parámetro de usuario: delegará en los helpers privados y devolverá rol/ámbito sólo cuando esté autorizado, o un estado reducido de inactivo/en aprovisionamiento. No expondrá tablas privadas ni un directorio de permisos.

Los helpers privados evitarán recursión RLS al consultar permisos. Si necesitan `SECURITY DEFINER`, tendrán propietario técnico sin login y privilegios acotados, `search_path` fijo/vacío con referencias calificadas, sin SQL dinámico, actor derivado internamente y sin aceptar otro usuario como sustituto del actor. No exponer funciones que respondan consultas arbitrarias sobre toda la tabla de permisos.

## 4. Diseño de políticas por operación

Toda tabla expuesta tendrá RLS activada **en la misma migración** que la crea, antes de conceder acceso. Grants y RLS se complementan: la existencia de una política no revoca privilegios previos. Las políticas permisivas se combinan con OR; se evitará una política general de «usuario autenticado» que anule las restricciones específicas. [Guía RLS de Supabase](https://supabase.com/docs/guides/database/postgres/row-level-security), [semántica PostgreSQL](https://www.postgresql.org/docs/current/ddl-rowsecurity.html).

| Tabla / familia | SELECT propuesto | INSERT / UPDATE / DELETE propuestos |
| --- | --- | --- |
| `profiles` | Actor activo: propio, equipo autorizado o resumen administrativo en ámbito | Sin DML de navegador; RPC limitada para nombre. No puede modificar rol/activación |
| `user_access`, `roles`, `user_zones`, vínculos, concesiones | Sin lectura general de cliente; `my_access` y consultas reducidas | Sólo operaciones privilegiadas específicas, con permiso administrativo actual y auditoría |
| Ciudades/zonas | Actor activo, referencias de su ámbito | RPC admin global; sin cambios de jerarquía territorial con historial abierto sin validación |
| Catálogos compartidos | Actor activo; campo/supervisor sólo activos salvo referencias históricas autorizadas | RPC admin global; desactivación preserva FK y reportes |
| `stores` | `can_read_store(id)` | Sin DML directo; RPC admin en ámbito comprueba columnas, zona anterior/nueva, duplicados y versión |
| `store_requests` | Propias activas/en ámbito o `can_review_request` | Crear/cancelar/decidir mediante RPC. Autor, estado y resultado se asignan en servidor |
| `identity_operations` | Sin Data API de cliente; endpoint admin devuelve estado sanitizado | Sólo servidor, idempotencia y permisos verificados en cada intento |
| `audit_events` | Endpoint/vista reducida autorizada | Sólo trigger/función de confianza; cliente no inserta, actualiza o elimina |
| Futuros hijos operativos | Política explícita de su padre autorizado | Sin transiciones directas: RPC de negocio, constraints y auditoría |

Pseudopolítica de lectura de local: `TO authenticated USING (active_actor() AND can_read_store(id))`. No es DDL para copiar. `INSERT` necesitaría `WITH CHECK` del estado nuevo y `UPDATE` tanto `USING` del antiguo como `WITH CHECK` del nuevo. La propuesta opta por negar DML directo para estas mutaciones y exponer RPC estrechas; RLS por filas no protege columnas como `role`, `reviewed_by` o `status` por sí sola.

Las RPC que elevan privilegios deben comprobar todas esas reglas en su interior, porque un definer o una clave secret pueden omitir RLS. Revocar ejecución por defecto a `PUBLIC/anon` y conceder sólo lo imprescindible. Comprobar un JWT en Edge no vuelve automáticamente autorizada una llamada privilegiada posterior. [Seguridad de funciones](https://supabase.com/docs/guides/database/functions).

No exponer vistas que omitan RLS: usar `security_invoker` cuando la versión PostgreSQL elegida lo soporte, o mantenerlas privadas con acceso controlado. Agregados, conteos, búsquedas y exportaciones deben respetar el mismo ámbito. Las pruebas de RLS no usarán al propietario de tabla o una clave privilegiada como si fuera un usuario normal.

## 5. Integridad, cambios y auditoría

Los endpoints toman identificadores de objetos, no el actor. El servidor valida relaciones contra la base: cambiar `store_id`, `zone_id`, autor, destinatario o FK no debe mover el objeto fuera de ámbito. Un local que cambia de zona afecta responsabilidades y asignaciones; bloquear la operación hasta resolver dependencias activas, con historial, en lugar de conceder acceso por una FK antigua.

Retirar una zona, relación de equipo o local elimina el acceso de supervisión incluso al historial. Campo conserva sólo historia propia que siga dentro de su ámbito autorizado; no hay excepción histórica universal. Si la empresa necesita acceso histórico tras una reasignación territorial deberá aprobarlo por separado. Los hechos ejecutados conservan su contexto; una reasignación posterior no cambia su autor.

Auditar: invitación, rol/activación/ámbito, concesiones, catálogo y local, decisiones de solicitudes y, en fases futuras, asignaciones, excepciones, reportes, revisiones y cierres. La mutación de DB y su evento se confirman juntos. Para Auth externo, registrar intención y resultado por etapas; un fallo no permite afirmar auditoría atómica entre ambos sistemas.

La tabla de auditoría no admite DML de aplicación. No es inmutable frente a un propietario de DB o mantenimiento: controles operativos y respaldos se decidirán antes de producción. Se minimizan diffs; no registrar contraseñas, OTP, JWT, URLs firmadas, contenidos fotográficos o ubicaciones personales innecesarias.

## 6. Fotografías futuras

Bucket privado, paths opacos generados por servidor y vínculo obligatorio a reporte/acción autorizada. Un nombre que incluya un UUID de usuario no concede propiedad. Antes de permitir upload, crear una reserva autorizada; limitar tipo/tamaño y comprobar archivo real antes de marcar `ready`. Denegar sobreescrituras de evidencia enviada y borrado directo; aplicar retención mediante proceso autorizado.

Las políticas de `storage.objects` se vincularán a bucket/path y padre de negocio, con actor activo. No habrá permiso para listar todo el bucket. Descarga autenticada o URL firmada tras comprobación; nunca URL pública. Una URL ya firmada puede seguir utilizable hasta vencer aunque cambie el permiso: si se exige revocación inmediata, preferir descarga controlada con autorización por petición. Duración, conservación y acceso a copias descargadas están pendientes.

Storage distingue buckets privados y control por RLS; nada de esto acredita que la política futura esté ya instalada. [Buckets](https://supabase.com/docs/guides/storage/buckets/fundamentals), [acceso Storage](https://supabase.com/docs/guides/storage/security/access-control).

## 7. Pruebas negativas obligatorias antes de aceptar implementación

Fixtures sintéticos: admin global, admin zonal, supervisores S-A/S-B, campo F-A/F-B/F-C, zonas A/B, dos locales de la misma zona con responsables distintos y un usuario inactivo. F-C comparte zona con F-A pero no equipo/local. Ningún dato real.

| Caso | Resultado exigido |
| --- | --- |
| `anon`, perfil ausente o desactivado con JWT no caducado | Ningún dato de negocio ni mutación |
| F-A solicita asignación/reporte de F-B cambiando UUID | Denegado, sin detalle de existencia |
| S-A consulta local de S-B en la misma zona | Denegado sin responsabilidad explícita |
| S-A tiene al trabajador pero no el local, o local pero no trabajador | Ejecución/reporte denegados |
| Campo tiene concesión de local pero no visita aprobada | Puede consultar lo autorizado; no puede hacer check-in |
| Zonas A/B y retirada de ámbito durante sesión | Sin filtración ni autorización con vínculos caducados |
| Cliente cambia `role`, `active`, ámbito, autor o metadata | Denegado; ningún aumento de privilegios |
| Admin zonal intenta concederse global o editar catálogo global | Denegado |
| Supervisor revisa su propio reporte, versión distinta o de otra zona | Denegado; sin evento de aprobación |
| Carrera de dos revisores / dos aprobaciones de alta | Una decisión válida; conflicto idempotente y auditado |
| Cliente añade/borra auditoría o modifica respuesta enviada | Denegado |
| Acceso directo a Data API/RPC/vista/agregado sin pasar por UI | Misma restricción que la pantalla |
| Fotos futuras de otro padre, lista de bucket o path manipulado | Denegado; probar también token revocado y URL firmada vigente |

Las pruebas deben usar sesiones/JWT reales de roles de aplicación o contexto SQL equivalente comprobado; verificar tanto lecturas vacías como ausencia de efectos en escrituras. La suite actual de 40 pruebas sólo valida la demo. La suite de esta matriz está diseñada, **no ejecutada**.
