# M06 · Dashboard y mapa de supervisión

Implementado sólo en Supabase local, reutilizando M01–M05. No hay tablas nuevas de negocio, materializaciones, tareas en segundo plano, cambios de Storage, seguimiento continuo ni M07.

## Vistas y navegación

La entrada autenticada existente muestra ahora Panorama operativo (administración), Mapa de supervisión (supervisores) o Mi jornada (campo). Se conserva el shell, la sesión de códigos y la demostración independiente. El supervisor tiene mapa y alertas juntos; los indicadores compactos separan estado operativo, decisión documental y GPS. Campo tiene próxima visita/actividades, resumen propio y enlaces a sus módulos, sin mapa general ni coordenadas en la respuesta API.

El período predeterminado es hoy en `America/Guayaquil`, con rango máximo de 93 días. Se filtra por jornada programada, ciudad, zona, cadena o independientes, PDV, trabajador, supervisor vigente, estado operativo y tipo de actividad. Los filtros territoriales/de equipo se despliegan a demanda. Las opciones contienen hasta 200 entradas autorizadas, ordenadas; trabajadores y supervisores corresponden al período. Los filtros se conservan en memoria durante las verificaciones de sesión y se limpian al cerrar/bloquear el acceso.

### Cohorte común y referencias temporales

- La unidad de visita es **una asignación M03**, con `window_start` dentro del intervalo local desde 00:00 del primer día hasta 00:00 posterior al último. `route_runs.service_date` identifica la jornada; las ventanas M03 usan esa misma zona horaria. No se agrupa por fecha de aprobación ni por fecha de check-out.
- Antes de contar se exige `m04_read(visit_id)` si ya existe ejecución; en otro caso `m03_read(assignment_id)`. No se deriva permiso de un contador ni de una relación antigua.
- Reportes, implementaciones, incidencias, acciones y GPS corresponden a esas asignaciones seleccionadas. El filtro de actividad selecciona asignaciones que la contienen; cantidades de implementaciones cuentan sólo actividades de implementación y se excluyen cuando se filtra otra actividad. Incidencias generales de visita se conservan; las vinculadas a una actividad deben coincidir con el filtro.
- Cada respuesta usa un único `as_of=statement_timestamp()` y una instantánea consistente de lectura. Los vencimientos se comparan con ese instante, no con el reloj del navegador.
- Las fechas de referencia de alertas no cambian la cohorte: fin de ventana para visita vencida; inicio de jornada para reportes, implementaciones y actividad no realizada (no su antigüedad); plazo o creación original para incidencia; plazo para acción; instante de consulta, rotulado «Pendiente a», para GPS pendiente (no fecha de captura). Los datos son estado **actual** del período seleccionado, no una reconstrucción del estado que tenían en una fecha pasada.
- Zona de ejecución: congelada en M04; para planificación sin ejecución: zona actual del PDV. Cadena y ciudad/zona del catálogo del mapa son actuales. Si el PDV cambió de ámbito y su ubicación actual no está autorizada, los hechos históricos permitidos siguen contando, pero se listan sin ubicación autorizada. No se toma GPS del trabajador como sustituto.

## Fórmulas

Todas las cuentas son enteros de entidades únicas dentro de la cohorte y su permiso vigente; nunca se suman filas multiplicadas por joins de fotos o formularios.

| Indicador | Fórmula / exclusión |
| --- | --- |
| Visitas totales | Número de asignaciones seleccionadas, incluidas canceladas. |
| Programadas / pendientes | Asignaciones sin ejecución y no canceladas. Son nombres del mismo conjunto, no cantidades sumables. Incluyen futuras. |
| En curso | Existe visita M04 `checked_in`. |
| Finalizadas | Existe visita M04 `finished`. No exige reporte aprobado. |
| Canceladas | Sin ejecución y asignación `cancelled`. La ejecución existente prevalece ante un registro inconsistente; los RPC M03 ya impiden cancelar una ejecución iniciada. |
| Vencidas sin iniciar | Pendientes cuyo `window_end < as_of`. No incluye visitas en curso ni canceladas. No certifica incumplimiento físico de una visita con registros aún en curso. |
| Cumplimiento del período | `100 × finalizadas / (total − canceladas)`, redondeado a un decimal. Numerador/denominador se devuelven. Incluye futuras del período y no mide puntualidad. Denominador cero → `null`, «Sin base de cálculo». |
| Reportes pendientes/observados/aprobados | Un reporte por visita finalizada según su estado vigente. Una nueva presentación cambia el estado actual sin duplicar el reporte. |
| Implementaciones completas/parciales/no realizadas | Actividades M04 tipo implementación por `outcome`; no se infieren del reporte. `pending` aparece como «Sin resultado declarado» y no se cuenta como no realizada. Asignaciones aún sin ejecución no inventan resultados. |
| Verificación pendiente/verificada/observada | Registros M05 por implementación y presentación vigente. No modifica `outcome`. Una parcial verificada sigue parcial. |
| Incidencias abiertas/en atención/resolución pendiente/cerradas | Un expediente M05 por incidencia M04, según su estado. Se mantienen los cuatro estados, sin ocultar resolución pendiente de verificación. |
| Incidencias vencidas | Estado distinto de cerrado, plazo no nulo y `due_at < as_of`. Sin prioridad/plazo no se inventa una fecha vencida. |
| Acciones vencidas | Acción autorizada de esos expedientes, no cerrada/cancelada, con `due_at < as_of`. Un trabajador no recibe contadores de acciones de otro responsable. |
| Excepciones GPS pendientes | Una excepción puntual M04 con estado pendiente, por evento. Entrada y salida pueden producir dos; no representa personas ni PDV distintos. No se devuelve latitud/longitud del evento. |

Campo resume sus visitas e incidencias. Las acciones propias delegadas de otra visita se añaden sólo como alertas de acción vencida por **fecha límite** dentro del rango, sin filtros avanzados/actividad/estado, porque no puede conocer la jornada ni actividad de la visita ajena. No se incorpora el reporte ajeno ni se duplica una acción ya incluida por la cohorte. El enlace «Consultar también mis acciones delegadas» abre todas las permitidas en M05. Los tableros gerenciales/de supervisión incluyen las acciones que ya pueden consultar dentro de su cohorte.

## Mapa y alertas

- Leaflet **1.9.4** y tipos **1.9.21**, fijados en npm. Importación dinámica del motor; sin CDN de código ni plugin React adicional. Referencia: [versión estable oficial](https://leafletjs.com/download.html).
- El mapa usa **coordenadas actuales de PDV autorizados**, válidas en latitud −90…90 y longitud −180…180. Cero es válido; no se usa como valor por defecto. Los datos inválidos son rechazados por la integridad M02 y también comprobados en cliente. Coordenadas ausentes no se inventan.
- Catálogo de PDV autorizado incluso sin actividad cuando no hay filtros de trabajador/actividad/estado; con esos filtros se exige actividad coincidente. No se confunde cantidad de PDV con cantidad de visitas. Un PDV puede contener varias visitas.
- Capas de visitas, implementaciones e incidencias. Son controles visuales: no alteran las fórmulas ni la bandeja. PDV sin actividad mantienen su marcador neutro; ocultar una capa oculta sus marcadores de actividad. El listado accesible conserva los PDV de la página.
- Agrupación por celdas de 52 px según zoom, sin dependencia adicional; grupos numerados abren listado y permiten acercar. Coincidentes siguen seleccionables mediante el popup y el listado accesible. Popup usa nodos DOM/texto, sin interpolar HTML comercial.
- Resumen con programadas/en curso/finalizadas/canceladas, parciales e incidencias; enlaces al PDV, una visita, reporte o incidencia autorizados. El acceso definitivo se revalida en el módulo original. Un marcador no concede permisos.
- Máximo **200 PDV ubicados por página**, con total y controles explícitos; 25 sin ubicación por página. No se trunca silenciosamente. Indicadores/alertas incluyen los hechos sin coordenadas y el catálogo sin actividad no inventa visitas.
- Alertas: ventana vencida, actividad no realizada, reporte pendiente/observado, implementación parcial/pendiente de verificar, incidencia sin cerrar/vencida, acción vencida y excepción GPS pendiente. Cada condición tiene clave tipo/registro y enlace; una visita puede tener alertas distintas. Su total no es un número de visitas. Máximo 25 por página.
- Todas las decisiones siguen en M03/M04/M05. No hay nuevos flujos de aprobación, notificaciones externas ni exportación.

### Mapa base e internet

OpenStreetMap es **opcional y desactivado inicialmente**. Activarlo solicita únicamente teselas visibles mediante `https://tile.openstreetmap.org/{z}/{x}/{y}.png`; no envía nombres, expedientes, tokens ni GPS personales. El proveedor puede conocer IP y área visualizada. Se muestra atribución visible; se respetan caché/Referer del navegador, sin proxy, prefetch, descarga masiva ni caché offline. [Política oficial de teselas](https://operations.osmfoundation.org/policies/tiles/).

Sin internet o al fallar las teselas, un aviso explícito mantiene marcadores, capas, resumen y listados sobre fondo neutro. Eso no implementa modo offline: la aplicación sigue requiriendo su API local. OSM no ofrece SLA ni garantiza continuidad para producción; otro proveedor requerirá evaluación/autorización. Los ensayos automatizados bloquean el host de teselas **antes** de activarlo; no hacen barridos headless contra OSM.

## Consultas y seguridad

RPC públicas de lectura `m06_dashboard(filters,alert_page,map_page,missing_page)` y `m06_options(from_date,to_date)`. Sólo EXECUTE para `authenticated`, sesión activa obligatoria; `anon`, `service_role` y PUBLIC no reciben permisos de ejecución de estas funciones. No se expone una nueva tabla ni vista de aplicación.

Se reutiliza el rol de autorización con su lectura existente y los helpers M02/M03/M04/M05. Autorización previa al filtrado, agregado, opciones o agrupación. Global: conjunto autorizado general; zonal: sus zonas; supervisor: equipo y responsabilidad PDV vigentes para actividad y PDV responsables para catálogo; campo: asignaciones/ejecución propias y sin coordenadas ni mapa. Excepciones temporales no conceden acceso permanente: antes/fuera de vigencia se conserva el dato básico de la asignación con título de contexto limitado, sin abrir el catálogo. Cambiar equipo/PDV/zona o desactivar usuario repercute en la siguiente consulta, conservando historial.

La revisión automática rechazó una concesión amplia de SELECT de perfiles al rol de consultas; **no se aplicó**. La alternativa usa `private.m06_profile_label(uuid)`, privada y ejecutable sólo por el rol de autorización. Devuelve únicamente etiqueta bajo `can_read_profile`, o una etiqueta genérica histórica; reutiliza el lector M05 existente. No concede SELECT general de perfiles ni agrega una política de acceso amplia. Su rol técnico carece de login/BYPASSRLS. El cliente no puede llamar la función privada por Data API.

Consultas con CTE materializados para reutilizar la cohorte y paginación de resultados. Se agrega índice `assignments(window_start,id)` por la consulta del intervalo de jornada; se reutilizan índices de FK existentes. No se descargan formularios, cantidades, fotografías ni ejecuciones completas para calcular métricas. No se entrega ningún GPS puntual de personas en agregados/mapa. No hay nuevos permisos de escritura ni modificación de RLS de negocio.

## Migraciones, aplicación y reversión

Nuevas migraciones locales, inmutables tras aplicar:

1. `20261028030000_m06_dashboard.sql`: consultas, cohorte autorizada, opciones e índice.
2. `20261028031000_m06_map_layers.sql`: resúmenes de capas y prioridad de próxima visita.
3. `20261028032000_m06_incident_dates.sql`: fecha de incidencia tomada del original M04, sin alterar registros.
4. `20261028033000_m06_scoped_labels.sql`: etiquetas mínimas de perfiles, sin ampliar lectura de tablas.
5. `20261028034000_m06_delegated_alerts.sql`: alerta personal de acción delegada, sin exposición de la visita ajena.
6. `20261028035000_m06_in_progress_links.sql`: alerta de implementación en curso enlaza M04 cuando aún no existe reporte.

```sh
node supabase/scripts/migrate-local.mjs
```

El runner local verifica instancia/loopback y checksums; conserva todas las migraciones M01–M05. No ejecutar remoto ni restaurar volúmenes para aplicar M06. Reconstrucción autorizada en una copia local vacía: el mismo runner aplica M01–M06 ordenados y el runner de Storage existente aplica las versiones M04/M05; M06 no toca Storage. Reversión de frontend conserva datos; una retirada SQL se prepara como nueva migración revisada de consultas/índice, sin eliminar filas M01–M05 ni modificar la infraestructura.

## Pruebas y laboratorio

Resultados ejecutados en [M06_RESULTADOS.json](M06_RESULTADOS.json) y [M06_VERIFICACION.json](M06_VERIFICACION.json). No ejecutar suites de fixtures en paralelo.

```sh
MAPEO_M06_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m06.mjs
# Regresiones independientes con sus guardas existentes:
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

Laboratorio manual sobre instancia local sin cuentas existentes:

```sh
npm run dev:auth
# Otra terminal en la raíz del proyecto:
MAPEO_M06_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m06-preview.mjs
```

Mantener terminal abierta y abrir `http://127.0.0.1:5174/`. Usar los códigos de un solo uso de los archivos 0600 que indica el laboratorio; no se imprimen credenciales. Para cambiar rol cerrar sesión; regenerar código consumido mediante el operador existente, sin cambiar autenticación.

- Seleccionar desde ayer hasta mañana, según las fechas indicadas en terminal.
- Global: **6 visitas**, 2 finalizadas, 1 en curso, 2 sin iniciar, 1 cancelada; **40 % = 2/5**. Dos reportes pendientes, una implementación parcial pendiente de verificar, dos incidencias abiertas y dos excepciones GPS pendientes.
- Zonal/supervisor A: **5 visitas**; zonal/supervisor B: **1**; campo A: **4**, sin mapa general. No sumar los ámbitos de un supervisor al del administrador.
- Global: dos PDV con ubicación coincidente agrupados y dos sin coordenadas (uno sin visitas); filtrar actividad implementación → dos visitas: una parcial finalizada y otra implementación en curso sin resultado declarado. Probar independientes, trabajador, estado y zona.
- Abrir marcador, navegar al detalle y volver; probar capas y listado accesible. El mapa base sólo se activa conscientemente si hay internet; su fallo no debe ocultar datos locales.
- Aprobación de reporte/verificación parcial se prueba en M05 y debe conservarse el resultado parcial y el GPS pendiente. Las decisiones no se hacen en M06.
- Enter/Ctrl+C en el laboratorio limpia cuentas, sesiones, visitas, reportes, archivos y operaciones ficticias; no dejarlo abierto al finalizar pruebas. La demo permanece independiente en `http://127.0.0.1:5173/`.

## Resultado ejecutado

- **150/150 pruebas frontend**: 135 anteriores y 15 nuevas; lint sin errores y ambos builds correctos.
- Suite M06 aprobada con seis visitas conocidas y 40 % = 2/5, filtros, estado documental independiente, acción propia delegada sin reporte ajeno, implementación parcial aún en curso enlazada a M04, anonimato denegado y revocaciones efectivas.
- Regresiones M01/Auth/M02/M03/M04/M05 aprobadas y limpiadas individualmente.
- Chrome: navegación desde marcador al reporte, agrupación, filtros, separación de campo, API bloqueada y recuperación, y teselas bloqueadas antes de conectar. Limpieza de listeners Leaflet y ResizeObserver verificada al navegar/cerrar sesión. Marcadores comprobados dentro del contenedor después de cada cambio de ancho.
- Doce capturas completas en 1440/768/390 px: **0 FAIL y 0 advertencias** del inspector, sin desbordamiento. Inspección visual manual de todas las capturas; no equivale a una auditoría completa de accesibilidad ni a un dispositivo físico.
- Laboratorio manual ejecutado y limpiado. Verificación SQL final: cero cuentas/sesiones/perfiles/visitas/reportes/acciones/evidencias/objetos de prueba; checksums de las 31 migraciones de aplicación y 2 de Storage correctos. Los 25 SQL de aplicación anteriores y los 2 de Storage siguen inmutables. Infraestructura/secretos/controlador/códigos/datos demo preservados; CSS anterior conservado como prefijo exacto. Bundle demo separado y sin claves privilegiadas.

## Archivos y pendientes

Nuevos: seis SQL M06; `src/features/dashboard/{types.ts,repository.ts,DashboardWorkspace.tsx,SupervisionMap.tsx}`; `tests/dashboard.test.tsx`; `supabase/tests/m06{,-fixtures,-preview}.mjs`; este documento y sus resultados.

Integraciones: `auth/{types.ts,client.ts,AuthenticatedApp.tsx,AuthScreen.tsx}` sólo incorporan repositorio y espacio de inicio; `styles.css` añade reglas M06. `package.json`/lock incorporan Leaflet y tipos fijos. Se actualizan notas de estado del plan/modelo/permisos y JSON de regresión. No se cambia controlador, códigos, sesión, infraestructura, secretos, datos demo, formularios, fotografías, Storage ni SQL anterior.

Pendientes independientes: **posibles reportes fotográficos PPTX por visita, PDV o implementación**, sin plantilla ni contenido aprobados; no se implementa exportación. Quedan fuera notificaciones externas, offline y M07. Validación física de dispositivos/cámara no forma parte de la emulación responsive. Antes de producción se debe medir volumen real y ampliar búsqueda de selectores si supera 200 opciones. La auditoría npm identificó dos avisos moderados del entorno de pruebas Vitest/@vitest/mocker 4.1.11 ya existente; no corresponden a Leaflet y no se aplican actualizaciones ajenas a M06.
