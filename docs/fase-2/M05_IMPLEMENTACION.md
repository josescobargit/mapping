# M05 · Revisión de reportes, implementaciones e incidencias

Implementado exclusivamente en Supabase local. No incluye M06. Este documento describe el esquema efectivo; prevalece sobre el diseño futuro anterior cuando difiere del incremento autorizado.

## Funcionalidad y decisiones

- Cada visita finalizada genera automáticamente **un reporte por visita** y una presentación original pendiente; las actividades de implementación generan verificaciones independientes. El backfill de visitas finalizadas es idempotente. No se copia el contenido de ejecución: se referencia M04 y se consulta mediante `m04_detail()`.
- Bandeja con fechas, estado, zona, trabajador, supervisor vigente, PDV y actividad. Intervalos máximos de 93 días y páginas de 25 resultados autorizados. Detalle de formularios originales, observaciones, firmas/fotos privadas, GPS, incidencias y comparación de cantidades previstas/ejecutadas.
- Supervisor vigente del equipo y PDV aprueba u observa, con motivo, una sola vez por presentación. La regla D03 sigue vigente: administrar la cola no concede aprobación documental a administradores globales o zonales.
- Campo responde a observaciones del reporte o de su implementación mediante aclaración o propuesta documental. Preparar fija texto, motivo, autor y presentación base; se agregan fotos privadas y se presenta. El envío crea una nueva cabeza pendiente y reinicia la verificación documental de implementaciones. Las decisiones anteriores permanecen. Una propuesta no cambia retroactivamente cómo ocurrió la ejecución.
- Un borrador es privado para su autor. Si deja de corresponder a la presentación vigente no puede recibir nuevas evidencias ni enviarse; puede abandonarse. Los borradores abandonados permanecen en el historial del autor. No se sustituyen originales ni se eliminan evidencias presentadas.
- Aprobar reporte, verificar documentalmente implementación, resultado operativo completo/parcial/no realizado y revisar excepción GPS son condiciones distintas. Verificar una implementación parcial no la convierte en completa ni modifica cantidades. Aprobar no modifica eventos o excepciones GPS.
- Se reutiliza cada incidencia original M04 mediante un expediente de seguimiento: clasificación, prioridad versionada, responsable, vencimiento, acciones y cierre verificado. No se reescribe su descripción original.
- No existían horas comerciales aprobadas para prioridades. El global configura versiones inmutables (baja/normal/alta/crítica), sin SLA precargado. El límite técnico es 1–8760 horas transcurridas. La selección inicial calcula vencimiento desde el servidor; cambiar explícitamente prioridad recalcula el plazo de la incidencia y acciones abiertas, conservando versiones e historial. Publicar una política nueva por sí solo no extiende plazos anteriores. Los ensayos utilizan plazos exclusivamente ficticios.
- Alertas de incidencias/acciones vencidas calculadas en el servidor y filtros de pendientes de clasificar. No hay notificaciones externas ni dashboard gerencial.

## Estados y transiciones

| Objeto | Flujo efectivo |
| --- | --- |
| Reporte | Visita finalizada → pendiente → aprobado u observado. Respuesta a observación → nueva presentación pendiente. |
| Implementación documental | Pendiente → verificada u observada; nueva presentación del reporte → pendiente. No cambia el resultado operativo. |
| Anexo / resolución | Preparado e inmutable → presentado o abandonado. Sólo se adjuntan fotografías mientras sea borrador vigente autorizado. |
| Acción | Asignada → en curso → resolución presentada → cierre verificado u observada. Observada admite otra resolución. Cancelación motivada conserva historial. |
| Incidencia | Abierta → en atención → resolución pendiente de verificar → cerrada. Estados intermedios derivados de sus acciones. Cierre exige al menos una acción verificada y ninguna pendiente. |

Cierre de acción y de incidencia no pueden verificar una corrección propia. Las resoluciones requieren al menos una imagen lista y ninguna carga pendiente. Las decisiones y los contenidos presentados son inmutables también ante `UPDATE` SQL; DML cliente no está concedido.

## Modelo efectivo

| Tabla | Relaciones y propósito |
| --- | --- |
| `reports` | `visit_id` único; referencia a presentación vigente, estado y versión. |
| `report_revisions` | Reporte, presentación anterior, autor, texto/motivo y sellos de presentación/abandono. Número único por reporte. |
| `report_reviews` | Una decisión por presentación; revisor, motivo y fecha de servidor. |
| `implementation_verifications` | Una por actividad de implementación; reporte y presentación evaluada, estado documental. |
| `implementation_reviews` | Una decisión por verificación/presentación, con revisor y motivo. |
| `incident_priority_versions` | Código, etiqueta, horas y autor; versiones inmutables. |
| `incident_cases` | Incidencia M04 única; prioridad, responsable, vencimiento, clasificación, estado y cierre. |
| `corrective_actions` | Expediente, responsable explícito, instrucciones, vencimiento, estado, versión y resolución vigente. |
| `action_submissions` | Acción, resolución anterior, autor, declaración/motivo y sellos de presentación/abandono. |
| `action_reviews` | Una decisión por resolución; verificador distinto del autor/responsable. |
| `private.review_operations` | Idempotencia por actor/UUID, hash del payload y resultado. Sin contenido sensible duplicado. |

`evidence` incorpora dos FK opcionales: `report_revision_id` y `action_submission_id`. Una restricción exige exactamente un padre entre actividad M04, presentación de reporte y resolución de acción. Las evidencias M04 conservan su padre original. FK restrictivas e índices de relación/consulta; no se agregan catálogos comerciales, visitas nuevas ni inventario físico de implementaciones.

```mermaid
erDiagram
    visits ||--|| reports : finalizada
    reports ||--|{ report_revisions : presentaciones
    report_revisions ||--o| report_reviews : decision
    report_revisions o|--o{ report_revisions : anterior
    reports ||--o{ implementation_verifications : verificacion_independiente
    activity_executions ||--o| implementation_verifications : implementacion
    implementation_verifications ||--o{ implementation_reviews : decisiones
    report_revisions ||--o{ implementation_reviews : presentacion
    execution_incidents ||--|| incident_cases : seguimiento
    incident_priority_versions o|--o{ incident_cases : plazo
    incident_cases ||--o{ corrective_actions : acciones
    corrective_actions ||--o{ action_submissions : resoluciones
    action_submissions ||--o| action_reviews : decision
    action_submissions o|--o{ action_submissions : anterior
    activity_executions o|--o{ evidence : original
    report_revisions o|--o{ evidence : complemento
    action_submissions o|--o{ evidence : resolucion
```

## Seguridad efectiva

RLS habilitada y forzada en las 11 tablas nuevas. `authenticated` tiene SELECT sometido a políticas y EXECUTE de RPC autorizadas, sin INSERT/UPDATE/DELETE. `anon` no obtiene acceso. El rol técnico `mapeo_reviewer` es NOLOGIN, sin BYPASSRLS ni administración de identidades; su escritura se limita a M05 y a evidencias con padre M05. Sólo lee las tablas canónicas de ejecución. Funciones con `search_path=''`, referencias calificadas y privilegios explícitos; membresías temporales de migración se devuelven a INHERIT/SET false.

| Actor | Consulta | Decisión / gestión |
| --- | --- | --- |
| Global | Reportes, implementaciones, incidencias y acciones. | Prioridades y seguimiento; verifica correcciones ajenas. No aprueba reportes por ser administrador. |
| Zonal | Su ámbito territorial vigente. | Seguimiento y correcciones ajenas de su zona. Sin modificar identidad/roles ni aprobar reportes. |
| Supervisor | Equipo y PDV actualmente responsables, con territorio vigente. | Reportes/implementaciones ajenos y seguimiento de incidencias en ámbito. |
| Campo | Sus reportes/incidencias; acciones propias explícitamente delegadas y territorialmente válidas. | Responde observaciones y resuelve acciones autorizadas. No revisa, clasifica ni verifica cierres. |

Cambiar equipo, responsabilidad sobre PDV o territorio retira inmediatamente la consulta/revisión histórica del supervisor anterior. El nuevo requiere todas las relaciones vigentes; el historial no concede permisos. Administradores consultan según ámbito actual. Una acción delegada habilita instrucciones, PDV, plazo y sus anexos al responsable territorialmente autorizado, **sin abrir el reporte, la incidencia ni los GPS de otro trabajador**. Reasignar retira el acceso del anterior; una acción cancelada queda histórica y no admite nuevas resoluciones. Desactivar o revocar sesión bloquea consultas, mutaciones y archivos.

Auditoría reutiliza M01 con actor, instante, motivo, cambios y request ID. RPC toman los locks de autorización existentes antes del lock M05; usan transacción, versión o presentación esperada, decisiones únicas y claves idempotentes con hash. Una carrera no admite dos decisiones terminales. Las RPC comprueban ámbito antes de devolver detalles o errores sobre entidades ajenas.

Storage reutiliza el bucket privado `mapeo-evidence`, sin cambiar su configuración. Cuatro políticas adicionales restringen lectura, inserción, eliminación de cargas no presentadas y consulta técnica de metadatos a padres M05 autorizados. No hay UPDATE/sobrescritura de objetos, URLs públicas ni service keys en el navegador. Rutas UUID, 12 imágenes por anexo, JPEG/PNG/WebP hasta 10 MiB; confirmación contrasta MIME y bytes contra Storage. Cliente reutiliza la normalización M04 a JPEG, máximo 2048 px y sin metadatos originales. Captura es opcional, no hay carga GPS continua.

## Migraciones y reconstrucción

Aplicadas sólo mediante los runners locales existentes, con checksums y transacciones:

1. `20261027200000_m05_reviews.sql`: esquema, integridad, RLS/RPC, triggers, backfill y auditoría.
2. `20261027201000_m05_query_api.sql`: consultas autorizadas, bandejas y detalles reutilizando M04.
3. `20261027202000_m05_workflow_guards.sql`: presentación de capacidades de verificación/cierre y sincronización de vencimientos de acciones al repriorizar.
4. Storage: `20261027200500_m05_private_attachments.sql`.

```sh
node supabase/scripts/migrate-local.mjs
node supabase/scripts/migrate-storage-local.mjs
```

Los runners verifican localhost/instancia esperada y omiten checksums ya aplicados. Reconstrucción: sobre una instancia local independiente vacía y previamente autorizada, ejecutar primero las migraciones M01–M05 ordenadas con esos mismos runners. No vaciar ni recrear los volúmenes existentes. Las migraciones anteriores permanecen inmutables; futuras correcciones requieren otro archivo. No hay down destructivo automático: antes de revertir se respalda la instancia local; se restaura una copia independiente o se prepara una migración correctiva que preserve reportes, resoluciones, decisiones y archivos. Volver al frontend previo deja datos M05 intactos pero interrumpe la gestión de su cola; no elimina triggers ni historia.

## Pruebas y laboratorio reproducible

No ejecutar suites de fixtures en paralelo. Todas exigen autorización explícita por variable, instancia local verificada y limpieza `finally`. El helper de limpieza M04 elimina primero los derivados M05 de sus propias identidades ficticias para respetar las FK nuevas; no elimina datos ajenos. Resultados y comprobaciones finales en [M05_RESULTADOS.json](M05_RESULTADOS.json) y [M05_VERIFICACION.json](M05_VERIFICACION.json).

```sh
MAPEO_M05_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m05.mjs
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

Laboratorio manual, sólo con instancia de prueba sin cuentas existentes:

```sh
npm run dev:auth
# En otra terminal, desde la raíz del proyecto:
MAPEO_M05_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m05-preview.mjs
```

Abrir `http://127.0.0.1:5174/`. El laboratorio genera cuentas desechables y archivos de códigos de un solo uso con permiso 0600, nunca imprime credenciales. Mantener su terminal abierta. Para cambiar usuario, cerrar sesión y usar el código del otro archivo; si ya fue consumido, generar otro con el comando del operador que muestra el laboratorio.

1. Global → Incidencias: registrar un plazo **ficticio** (p. ej. alta, 2 horas).
2. `supervisorA` → Reportes: observar el de `fieldA`, indicando motivo.
3. `fieldA` → su reporte: preparar aclaración/propuesta, adjuntar la imagen sintética indicada y presentar nueva versión.
4. `supervisorA`: aprobar nueva presentación y verificar independientemente la implementación parcial. Comparar datos y fotos originales: no cambian.
5. Supervisor → incidencia: clasificar, elegir prioridad/responsable y crear acción para `fieldOther`.
6. `fieldOther` → Acciones: preparar resolución, adjuntar imagen sintética y presentar. No puede consultar el reporte ajeno.
7. Supervisor: verificar cierre de acción y luego de incidencia, ambos con motivo. Probar otra zona mediante `zonalB`.
8. Enter o Ctrl+C en la terminal del laboratorio elimina cuentas, sesiones, archivos, reportes, acciones y sus datos ficticios. No cerrar forzosamente el proceso durante la limpieza. Demo sigue en `http://127.0.0.1:5173/` con su entrada independiente.

## Archivos y límites

Nuevos: tres migraciones SQL, una migración de políticas Storage, `supabase/tests/m05{,-fixtures,-cleanup,-preview}.mjs`, `src/features/reviews/{types.ts,repository.ts,ReviewWorkspace.tsx}`, `tests/reviews.test.tsx` y documentación/resultados M05.

Integraciones: `auth/types.ts`, `auth/client.ts`, `auth/AuthenticatedApp.tsx`, `auth/AuthScreen.tsx` incorporan repositorio, rutas y entradas autorizadas usando la sesión existente. `execution/ExecutionWorkspace.tsx` sólo exporta el visor privado reutilizado y acota su interfaz de repositorio; no cambia formularios originales. `src/styles.css` añade estilos M05 locales. `tests/execution.test.tsx` actualiza la ruta prohibida de regresión porque reportes ya está autorizado. `m04-fixtures.mjs` coordina limpieza de sus nuevos derivados. Los JSON de regresión se actualizan con los resultados ejecutados.

Verificación ejecutada: M05 SQL/API/Storage y todas las regresiones M01/Auth/M02/M03/M04 aprobadas; frontend **135/135** (119 anteriores y 16 nuevas), lint y ambos builds correctos. Chrome completó observación → respuesta con foto → nueva revisión aprobada, verificación documental parcial independiente, acción delegada → resolución con foto → cierre de acción e incidencia y denegación zonal. Doce capturas completas a 1440/768/390 px, sin desbordamiento ni FAIL del inspector. Una advertencia de espacio libre del shell existente de escritorio se conserva para respetar el diseño aprobado. Las pruebas comparan hash de las tablas originales M04 antes/después de operaciones M05. Se comprobaron RLS forzada, checksums y limpieza final en la verificación JSON enlazada.

No se modifican infraestructura, secretos, controlador/procedimiento de autenticación, migraciones anteriores, dependencias, datos demo ni registros originales de ejecución. No se crean cuentas definitivas. No hay M06, notificaciones externas, offline, mapas analíticos o dashboard gerencial. SLA usa horas transcurridas, no calendarios laborales; la organización aún debe definir sus plazos reales. Verificar documentalmente no certifica presencia física de inventario. La prueba responsive en Chrome no sustituye validación de cámara/accesibilidad en dispositivos físicos antes de producción.
