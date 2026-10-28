# APP MAPEO · Plan de implementación y migraciones

> **M07 implementado localmente (28-10-2026):** trabajo esencial de campo preparado sin red, cola persistente e idempotente y sincronización explícita con confirmación del servidor. Demo e infraestructura conservadas. El piloto físico Android sigue pendiente y necesita un método de acceso autorizado compatible con loopback. [Implementación y laboratorio](M07_IMPLEMENTACION.md) · [Lista física pendiente](M07_ANDROID_PILOTO.md). Sin módulo siguiente.

> **M06 implementado localmente (27-10-2026):** panorama operativo, mapa protagonista para supervisión, capas y alertas enlazadas. Sin seguimiento continuo, cambios de evidencias, PPTX ni M07. [Fórmulas, implementación y laboratorio](M06_IMPLEMENTACION.md).

> **M05 implementado localmente (27-10-2026):** revisión obligatoria, correcciones documentales append-only, verificación independiente y acciones correctivas con plazos configurables. Tres migraciones de aplicación y una de Storage; sin M06. [Implementación, pruebas y laboratorio](M05_IMPLEMENTACION.md).

> **M04 implementado localmente (26-10-2026):** ejecución, GPS puntual/radio por PDV, excepciones, formularios configurables versionados, cantidades, evidencia privada, firma e incidencias. Prevalece el alcance autorizado actual sobre la distribución original por fases. Sin reportes ni módulo siguiente. [Implementación y verificación](M04_IMPLEMENTACION.md).

> **M03 de planificación implementado localmente (26-10-2026):** agenda, rutas diarias/recurrentes, asignaciones, cancelación y excepción temporal por visita. La autorización actual sustituye la numeración antigua del plan. Sin ejecución ni avance al siguiente módulo. [Implementación y pruebas](M03_IMPLEMENTACION.md).

> **M02 implementado localmente (26-10-2026):** la autorización actual incluye cadenas, PDV, responsabilidades/concesiones y solicitudes con revisión administrativa. Sustituye la distribución antigua de esas tareas entre M02/M03/M04; marcas/productos/materiales quedan fuera de este incremento. No se ejecuta el resto de M03. [Implementación, pruebas y laboratorio](M02_IMPLEMENTACION.md).

> **Incremento de acceso local completado:** cliente SDK, sesión, guardas e ingreso/salida por código de un solo uso; se preserva demo. La elección explícita de códigos reemplaza T10 por contraseña en este entorno. No se ejecutan M02 ni recuperación. [Estado y comandos](ACCESO_LOCAL.md).

> **Actualización M01, 26-10-2026:** T03/T04 completados localmente. La autorización más reciente incorpora también supervisión de trabajadores y RPC DB de autorización global en M01. M03 conserva sólo responsabilidades sobre establecimientos y concesiones pendientes de M02; M04 conserva solicitudes y aprovisionamiento Auth de servidor. Estado y pruebas: [M01_IMPLEMENTACION](M01_IMPLEMENTACION.md). El plan original siguiente se conserva como antecedente; no autoriza M02.

**PLAN PROPUESTO, NO EJECUTADO.** Aprobar este documento no aplica SQL ni crea infraestructura. Cada tarea futura dejará cambios revisables, pruebas pertinentes y un resultado verificable. La tarea actual termina con los seis Markdown.

## 1. Primer incremento recomendado

Después de aprobar arquitectura, resolver entorno local, ámbito de administradores y jerarquía de responsabilidades. Preparar primero el núcleo de identidad/territorio, auditoría y políticas de denegación. Validar RLS con identidades sintéticas antes de conectar pantallas a datos persistentes. No empezar por reemplazar todos los mocks o conectar un dashboard a una clave privilegiada.

Aceptación final de F2: login/salida/recuperación y administración de cuentas controlados; catálogos base, PDV y solicitudes persistentes en desarrollo; acceso permitido/prohibido probado entre roles, equipos y zonas; frontend conservado; módulos posteriores aún pendientes. Una aprobación de F2 no autoriza uso con personal real ni despliegue.

## 2. Backlog pequeño y verificable

| ID | Tarea futura | Dependencias | Criterio de aceptación / evidencia |
| --- | --- | --- | --- |
| T01 | Registrar aprobación y decisiones bloqueantes D01–D09 aplicables | Revisión de los seis documentos | Alcance F2, responsable de administración y reglas de ámbitos explícitos; decisiones pendientes sin valores inventados |
| T02 | Comprobar/preparar runtime Supabase local y correo de pruebas | T01, permiso de instalación/entorno | Versiones fijadas; servicios exclusivamente locales; ninguna cuenta remota, dato real o envío externo |
| T03 | Redactar lote M01: identidad, territorio y auditoría | T01–T02 | SQL, grants, RLS, helpers y pruebas revisables **sin aplicarlos todavía**; secretos ausentes |
| T04 | Revisar y aplicar M01 sólo a DB local desechable | Aprobación del lote T03 | Desde vacío se reconstruye; Auth sintético sin acceso inicial; auditoría y denegación por defecto comprobadas |
| T05 | Redactar M02 de catálogos/PDV y M03 de responsabilidades | T04 | Tablas, FK, índices y políticas sin referencias a tablas futuras; duplicados y coordenadas incompletas documentados |
| T06 | Revisar/aplicar M02–M03 y probar ámbitos | Aprobación de T05 | Admin global/zonal, dos supervisores y tres trabajadores; cruce de zona/equipo/local denegado por API y SQL |
| T07 | Introducir SDK y cliente único del navegador | T06, autorización de dependencia | Sólo `@supabase/supabase-js` necesario; clave pública; sin secretos en bundle, logs o repositorio; demo no inicializa conexión |
| T08 | Definir repositorios/DTO y adaptar lectura de catálogos/PDV | T07 | Componentes existentes consumen contratos; relaciones SQL mapeadas; consulta paginada con vacío/error/carga reales |
| T09 | Implementar proveedor de sesión y guardas | T07 | No montar datos antes de autorización; ruta manipulada no eleva rol; listener único/cancelable; salida limpia datos |
| T10 | Implementar acceso correo/contraseña y sesión expirada | T09 | Ingreso válido/inválido, refresh y error de red probados; ninguna credencial fija; recuperación no simula éxito |
| T11 | Redactar M04 y función de aprovisionamiento idempotente | T04, T09–T10 | API administrativa comprueba rol actual; fila de operación y trazabilidad; Auth Admin sólo servidor; no elevación vía metadata |
| T12 | Probar altas, desactivación y reactivación locales | Revisión de T11 | Fallo intermedio no activa cuenta; JWT vigente de inactivo denegado; token antiguo no recupera acceso al reactivar; último admin protegido |
| T13 | Implementar y probar invitación/recuperación acordadas | T12, D05–D06 | OTP o callback aprobado funciona con router; códigos vencidos/reutilizados/tipo inválido denegados; correo sólo capturado localmente |
| T14 | Implementar operaciones de catálogos autorizados | T08, T12 | Sólo admin global modifica catálogo compartido; desactivación preserva referencias; actor/motivo/versión auditados |
| T15 | Implementar alta/edición/desactivación de PDV | T06, T08, T14 | Admin en ámbito; cambios de zona/versión validados; carreras y candidatos a duplicado tratados sin revelar otra zona |
| T16 | Solicitud de PDV y decisión transaccional | T11–T15 | Campo sólo propias; supervisor sólo equipo/zona; sin autoaprobación; reintento no duplica local ni decisión; local existente puede vincularse |
| T17 | Separar builds demo y persistente, con indicadores honestos | T08–T16 | Mocks sólo en demo; sin fallback ante caída; ninguna métrica operativa ficticia presentada como persistente; acciones futuras deshabilitadas |
| T18 | Regresión, documentación y revisión final de F2 | T04–T17 | 40 pruebas actuales conservadas; nuevas suites positivas/negativas aprobadas; build/lint; móvil/tablet/escritorio; limitaciones y migraciones documentadas |

Tareas con efectos en entornos remotos o producción quedan fuera de esta lista. Si una tarea resulta demasiado amplia, dividirla manteniendo el mismo criterio de aceptación, sin ampliar alcance.

## 3. Lotes de migración versionada propuestos

Los siguientes son nombres conceptuales de archivos futuros; **no existen archivos `.sql` creados en esta entrega**. Usar timestamp UTC real al redactarlos, único y ordenado, por ejemplo `<UTC>_core_identity_scope.sql`.

| Lote | Contenido | Condición segura al terminar |
| --- | --- | --- |
| M01 `core_identity_scope` | **Aplicado localmente:** perfil, roles/acceso, ciudades/zonas, `user_zones`, `supervisor_workers`, auditoría, helpers, bootstrap inactivo y RPC globales | RLS/grants mínimos; nuevas identidades inactivas; mutaciones sólo RPC global; matriz SQL/JWT verificada |
| M02 `catalogs_stores` | Cadenas, marcas, productos, materiales, locales, FK/índices; PostGIS sólo si D08 lo aprueba | Locales sin DML o lectura general de cliente; no conceder acceso hasta completar M03 |
| M03 `responsibilities_and_store_api` | Responsabilidad sobre locales, concesiones de campo y políticas/RPC de PDV; equipo de trabajadores ya en M01 | Ámbitos evaluables sin tablas F3; casos de la misma zona con distinto responsable denegados |
| M04 `requests_identity_operations` | Solicitudes PDV, operaciones de identidad, funciones de decisión/provisión, auditoría y concurrencia | Decisiones idempotentes; ninguna operación sensible depende de una clave pública como prueba de admin |
| M05 y siguientes | Ajustes revisados tras pruebas/mediciones, sin crear módulos posteriores | No modificar migraciones ya aplicadas; añadir nueva migración con explicación |

Cada lote incluirá en su revisión las funciones, triggers, privilegios por columna/función y políticas necesarias. No aplicar primero una tabla abierta para «poner RLS después». Si una política necesita una entidad de un lote posterior, mantener acceso denegado hasta ese lote; no crear referencias inválidas o una política permisiva provisional.

Las identidades Auth de prueba se aprovisionarán por API/fixtures locales con credenciales aleatorias de ejecución; no mediante inserts manuales en `auth.users`, passwords fijos en seed o copias de producción. El seed de negocio contendrá sólo datos sintéticos sin secretos. Auth, Storage y extensiones administradas requieren respetar su ciclo de vida y versión.

## 4. Revisión, aplicación y recuperación

1. Guardar propuesta SQL en Git con motivo, impacto de datos, dependencia, cambios RLS y prueba negativa. Revisar diff antes de ejecutar.
2. Aplicar al entorno local elegido explícitamente; verificar identidad/URL del destino y usuario de mantenimiento fuera de los argumentos/logs que puedan revelar secretos.
3. Reconstruir desde cero y probar también actualización desde el lote anterior con fixtures. Un reset destructivo sólo se acepta en la DB local marcada como desechable; jamás en producción.
4. Verificar catálogo de políticas/grants, ejecución de funciones, índices, constraints y plan de consultas bajo actores normales. `service_role`/secret/propietario no demuestra aislamiento de usuario.
5. Generar tipos TypeScript desde el esquema local validado y revisar su diff. Los tipos no sustituyen validación de entrada, RLS o coherencia entre FK.
6. Una vez aplicado un archivo, no editarlo ni borrarlo para esconder cambios. Preferir migración correctiva hacia adelante; un rollback destructivo puede perder datos.
7. Futuro cambio de producción: expansión compatible → backfill verificable → cambio de lectores/escritores → retirada posterior. Aprobar respaldo/restauración y ventana de mantenimiento antes de cualquier cambio irreversible.

La CLI mantiene historial de migraciones y permite gestionar entornos separados; los comandos exactos se fijarán según la versión instalada en la tarea autorizada. No se ejecutan aquí `supabase start`, `db reset`, `db push`, `link`, generación contra un proyecto remoto ni despliegues. [Migraciones Supabase](https://supabase.com/docs/guides/deployment/database-migrations).

## 5. Configuración y secretos

| Entorno futuro | Datos / infraestructura | Reglas |
| --- | --- | --- |
| Demo actual | Fixtures en bundle, sin backend | Mantener marca DEMO, sin crear cliente persistente |
| Desarrollo local | Auth/PG/correo sintéticos locales | Herramientas instaladas sólo tras autorización; credenciales efímeras fuera de Git |
| Desarrollo remoto, opcional | Proyecto separado con sólo fixtures | Requiere aprobación de cuenta, región, costo y correo; no copia de producción |
| Producción, futura | Proyecto, usuarios, Storage y secretos independientes | Aprobación de despliegue/datos reales/privacidad, backups y plan operativo; no se crea en F2 por defecto |

Frontend futuro: URL y clave publishable públicas; sólo los nombres vacíos en `.env.example` cuando corresponda. Credenciales secret de servidor, DB y CLI sólo en el almacén de secretos del entorno; sin prefijo `VITE_`, sin archivos versionados, capturas ni cuerpos de error. Revisar bundle y artefactos antes de distribuir. La aplicación no debe intentar usar la clave antigua vacía si falla la configuración nueva.

## 6. Estrategia de pruebas

| Nivel | Qué debe probarse | Cuándo |
| --- | --- | --- |
| Unitario/contratos | DTO, UUID/fechas, selección de modo, errores sin filtración, sesión/cancelación, estados de carga/vacío | Con cada adaptador/hook |
| Componentes | Layout y nombres existentes, acceso denegado, sesión inicial, no mostrar métricas demo en persistente | Con conexión progresiva de vistas |
| PostgreSQL/RLS | Matriz por rol/zona/equipo/local; cada SELECT/INSERT/UPDATE/DELETE permitido y prohibido; columnas y funciones | Antes de integrar escrituras de UI |
| Integración API | JWT real, RPC directa, metadata manipulada, vistas/agregados, carreras, revocación y reintentos | Cada lote autorizado |
| Auth | Invitación, correo local, recuperación, vencimiento, reactivación y fallo parcial de aprovisionamiento | Antes de aceptar T13 |
| Regresión UX | Teclado, móvil/tablet/escritorio, vacíos/errores, formularios futuros deshabilitados | T17–T18 |

Para SQL se propone el runner de pruebas de DB de Supabase/pgTAP en local; evaluar herramientas disponibles antes de instalar nada adicional. Registrar efectos finales, no sólo códigos HTTP: un `UPDATE` sin filas puede no lanzar error y aun así debe comprobarse que no afectó datos. Probar índices y límites de consulta sin inventar un volumen de producción confirmado.

Las pruebas RLS futuras deben detectar permisos incorrectos aunque alguien elimine una guarda React. Fixtures mínimos y adversariales definidos en [MATRIZ_PERMISOS](MATRIZ_PERMISOS.md). Evidencias/fotos, GPS, formularios publicados y reportes históricos se probarán en las fases que los implementen.

## 7. Verificación de la tarea documental actual

Ejecutado: revisión de fuentes del repositorio y documentación pública oficial; `npm test` con **40/40 aprobadas** como línea base. No se instalaron dependencias ni se ejecutaron herramientas Supabase. Comprobados mediante hashes: **37 archivos preexistentes sin cambios**. Comprobación documental: exactamente los seis Markdown pedidos, 11 enlaces internos resueltos, bloques delimitados, 45 entidades de inventario representadas entre tres diagramas ER y un diagrama adicional de arquitectura; 18 tareas y 12 decisiones identificadas. La comprobación de Mermaid es estructural básica, no una validación del motor de renderizado.

No se declara build nuevo, RLS probada, migración aplicada, Mermaid renderizado ni autenticación funcional por haber escrito un diseño. Las restricciones y relaciones se revisan documentalmente; la aprobación habilitaría preparar el primer lote revisable, no afirmar que ya funciona.

## 8. Fuera de fase 2

No crear aún tablas de rutas, asignaciones, visitas/GPS, reportes/evidencias, versiones de formularios, implementaciones o acciones correctivas. No Storage, Realtime, mapas reales, exportaciones, piloto Android o datos de trabajadores reales. Tampoco migrar toda la aplicación o cambiar de router/stack. Esas dependencias se diseñaron en el [modelo](MODELO_DATOS.md) para incorporarlas después con aprobación por fase.
