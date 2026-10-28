# M03 — Planificación de visitas

Implementado sólo en Supabase local y en la aplicación autenticada. La autorización actual denomina **M03** al módulo de planificación, aunque el plan original usaba ese número para responsabilidades ya incorporadas en M02. No se ejecuta el módulo siguiente.

## Funcionalidad entregada

- Agenda por período, zona, trabajador y estado; agrupación por ruta diaria (trabajador/fecha), paginación de 25 visitas y ventanas visibles.
- Creación, edición de tareas/indicaciones, reasignación, reprogramación y cancelación con motivo y confirmación. Se conserva el registro cancelado y su historial.
- Rutas recurrentes por días ISO de la semana, con múltiples paradas, ventanas y actividades planificadas. La generación se solicita para un rango explícito; no existe tarea automática ni conexión externa.
- Edición/desactivación de plantillas. Cambiar paradas o trabajador crea una nueva versión enlazada a la anterior y desactiva ésta; las instancias existentes permanecen independientes.
- Visitas excepcionales autorizadas por el supervisor para su equipo y PDV. Identificación visible y contexto temporal por visita, sin concesiones permanentes.
- Campo consulta su agenda, rutas, tareas, indicaciones e historial. No registra ejecución ni cambia su planificación.
- Se reutilizan shell, menú móvil, paneles, formularios, errores, proveedor Auth, cliente SDK y borradores de memoria del incremento anterior. No hay fallback a datos demo.

## Decisiones operativas de este incremento

1. Ventanas `[inicio, fin)` en `America/Guayaquil`, dentro de una misma fecha, siguiendo la propuesta restrictiva de D10. No cruza medianoche ni acepta `24:00` como cierre. Ventanas adyacentes de PDV distintos no se superponen.
2. Se impide más de una asignación **planificada** del mismo PDV/trabajador/fecha y cualquier solapamiento de ventanas del trabajador, incluso entre plantillas o rutas distintas. Cancelar libera esos conflictos, preservando el historial. No se calcula tiempo de desplazamiento ni se optimiza el orden geográfico.
3. Una ruta diaria se deriva de la pareja trabajador/fecha; cada visita se ordena por su ventana. Una ruta puede contener asignaciones manuales y de diferentes plantillas. No se duplica trabajador/fecha en cada asignación.
4. La recurrencia sólo utiliza concesiones permanentes, comprobadas de nuevo al generar y con cobertura de toda la ventana. Las excepciones son individuales, nunca reglas de recurrencia.
5. Límites técnicos explícitos: hasta 50 paradas por plantilla, generación de 1–31 días por operación y consulta de hasta 93 días por rango. Se pueden ejecutar rangos sucesivos; no representan una política de horizonte comercial. Toda generación es atómica: un conflicto en una fecha revierte el lote completo.
6. Repetir generación no recrea una parada/fecha ya generada, aunque la instancia haya sido reprogramada o cancelada. Para una sustitución consciente se crea una visita manual o una nueva versión de plantilla; no se resucita silenciosamente una cancelación.
7. Las cinco clases de actividad existentes se utilizan como **tareas previstas**, sin cantidades de productos/materiales ni formularios, estados o evidencias de ejecución.

## Modelo y relaciones

| Tabla | Relaciones e integridad |
| --- | --- |
| `public.route_templates` | Trabajador y creador FK a perfil; días ISO, activación, versión y clave de operación. `supersedes_id` enlaza una versión anterior sin borrarla |
| `public.route_template_stops` | FK plantilla/PDV, secuencia única por plantilla, ventana local, clases de actividad e indicaciones. Las paradas de una versión permanecen históricas |
| `public.route_runs` | FK trabajador/creador y fecha; unicidad trabajador/fecha, sin duplicar ruta al generar varias plantillas |
| `public.assignments` | FK ruta/PDV/autor; ventana concreta UTC, estado `planned/cancelled`, versión, origen opcional parada/fecha y clave de creación. Excepción con supervisor FK y motivo obligatorios |
| `public.assignment_items` | FK asignación y tipo de actividad único por asignación. La retirada de una tarea durante edición queda en auditoría; todavía no existen ejecuciones dependientes |
| `private.planning_operations` | Actor/clave únicos, payload y resultado para reintentos seguros de creación, edición, cancelación, plantillas y generación. Sin acceso cliente |

Todas las FK de negocio usan `RESTRICT`. Índices por trabajador/fecha, plantilla/secuencia, ruta/ventana, PDV, supervisor de excepción y origen de recurrencia. Las cinco tablas públicas y el registro privado tienen RLS habilitada y forzada. Las tablas de negocio se auditan mediante el mecanismo existente; los eventos incluyen actor, motivo, fecha, antes/después y correlación transaccional.

```mermaid
erDiagram
  PROFILES ||--o{ ROUTE_TEMPLATES : trabajador
  ROUTE_TEMPLATES o|--o{ ROUTE_TEMPLATES : version_anterior
  ROUTE_TEMPLATES ||--|{ ROUTE_TEMPLATE_STOPS : contiene
  STORES ||--o{ ROUTE_TEMPLATE_STOPS : planifica
  PROFILES ||--o{ ROUTE_RUNS : trabajador
  ROUTE_RUNS ||--o{ ASSIGNMENTS : agrupa
  STORES ||--o{ ASSIGNMENTS : destino
  ROUTE_TEMPLATE_STOPS o|--o{ ASSIGNMENTS : genera
  ASSIGNMENTS ||--|{ ASSIGNMENT_ITEMS : tareas
  PROFILES o|--o{ ASSIGNMENTS : supervisor_excepcion
  PROFILES ||--o{ PLANNING_OPERATIONS : reintenta
```

No se crea `visits`: en el modelo aprobado esa tabla representa ejecución. La UI llama visitas a las asignaciones planificadas de este módulo.

## Permisos y autorizaciones dinámicas

| Perfil | Consultar | Planificar / modificar / cancelar |
| --- | --- | --- |
| Global | Toda planificación e historial | Todo ámbito; nuevas asignaciones ordinarias exigen trabajador activo, zona/PDV activos y concesión válida |
| Zonal | Sólo asignaciones de sus zonas | Mismo ámbito; se valida zona de origen y destino en cambios; sin administración de cuentas, roles o supervisión |
| Supervisor | Equipo vigente y PDV bajo responsabilidad, en zona autorizada | Misma intersección; nueva excepción motivada cuando el trabajador carece de concesión permanente |
| Campo | Sólo rutas/asignaciones propias dentro de sus zonas y tareas asociadas | Ninguna escritura de planificación |

Los clientes tienen `SELECT` con RLS y RPC limitadas, nunca DML directo. No se confía en rol, actor, metadata Auth ni relaciones suministradas por el navegador. Los catálogos de planificación devuelven únicamente parejas trabajador/PDV que el actor puede gestionar, con nombres territoriales autorizados.

Un rol técnico `mapeo_planner` (`NOLOGIN`, sin `BYPASSRLS`, sin administración de roles) ejecuta las operaciones con privilegios mínimos y `search_path` fijo. Sus políticas técnicas de lectura no amplían `authenticated`. Las funciones de autorización pertenecen al rol de autorización existente. Cada operación comprueba sesión/rol, toma los bloqueos de identidad/catálogos/planificación en orden y vuelve a evaluar sus permisos efectivos. El registro de idempotencia y la mutación se confirman juntos. Los conflictos de negocio devuelven `PT409`, no el código de reintento de serialización `40001`.

La planificación y M01/M02 comparten los bloqueos de identidad/catálogos: no hay una ventana entre validar equipo o concesión y confirmar una nueva asignación. Se usa serialización de mutaciones de planificación mediante advisory lock para evitar solapamientos sin añadir extensiones. Es apropiado para el entorno local; la evaluación de volumen/concurrencia de producción queda pendiente.

### Excepción temporal aprobada

- Sólo el supervisor puede **crear** la excepción, para un trabajador activo de su equipo, con autorización territorial y responsabilidad vigente sobre ese PDV.
- Motivo obligatorio, supervisor registrado, ventana concreta y auditoría. El global/zonal puede reprogramar/cancelar una excepción existente en su ámbito, pero no crear una nueva suplantando al supervisor; se conservan y revalidan sus condiciones.
- Campo ve los datos de su propia planificación. Nombre/dirección/coordenadas del PDV excepcional sólo se obtienen mediante `m03_visit_context(assignment)` durante `[window_start, window_end)`, si la visita está planificada, el trabajador y el PDV están activos y siguen vigentes zona, equipo y responsabilidad del supervisor original.
- Fuera de esa ventana, la agenda de campo muestra una etiqueta sin datos del PDV. Las tareas previstas y su historial propio siguen siendo consultables dentro del ámbito territorial.
- Retirar responsabilidad, cambiar supervisor, quitar zona, desactivar usuario/PDV o cancelar la asignación corta el contexto sin editar concesiones permanentes. La nueva supervisión no hereda automáticamente la autorización excepcional del supervisor anterior.
- `m02_can_read_store` no se modifica. Una excepción no abre el listado/detalle general de ese establecimiento ni otros PDV. Tampoco concede check-in.
- En asignaciones ordinarias, revocar/caducar la concesión retira el contexto del PDV, aunque el trabajador conserve su historial de planificación dentro de la zona. La generación posterior vuelve a exigir concesión vigente que cubra toda la ventana.

RPC: `m03_options`, `m03_agenda`, `m03_save_assignment`, `m03_cancel_assignment`, `m03_save_template`, `m03_generate`, `m03_visit_context`, `m03_history`.

## Migraciones aplicadas y reconstrucción

- `20261026190000_m03_planning.sql`: modelo, RLS, auditoría, helpers y operaciones.
- `20261026193000_m03_integration_guards.sql`: corrección detectada por integración (permiso de lectura de claims del rol técnico y conflicto entre parámetro/columna de fecha), cobertura temporal de concesiones, trigger de coherencia de ventana/fecha y protección del cambio de zona de un PDV con planificación/plantillas vigentes.
- `20261026194000_m03_option_labels.sql`: nombres de ciudad/zona autorizados para filtros operativos.

Las seis migraciones anteriores permanecen inmutables. No hay borrados de datos existentes ni cambios de infraestructura. Cada corrección posterior se añade en otra migración; nunca se reescribe una aplicada.

```sh
node supabase/scripts/migrate-local.mjs
```

El runner valida el destino local y los checksums. En una instancia local desechable previamente provisionada y vacía puede reconstruir el esquema ejecutando las nueve migraciones en orden. Una segunda ejecución sólo comprueba los checksums. No borrar ni reutilizar los volúmenes del entorno anterior. Reversión funcional: retirar el acceso de UI al módulo y conservar los datos; una reversión del esquema requiere respaldo y migración compensatoria revisada, sin `down` destructivo automático.

## Validaciones realizadas

Resultados máquina: `M03_RESULTADOS.json`, `M03_VERIFICACION.json`; regresiones M02/M01/Auth actualizadas en sus archivos de resultados. Casos comprobados:

- Creación, edición de tareas, reasignación/reprogramación con versión y cancelación con motivo; reintentos idempotentes y conflictos por versiones obsoletas.
- Gestión global/zonal, aislamiento entre dos zonas y equipos; trabajador sólo propio, sin DML directo ni opciones administrativas.
- Ventanas inválidas, duplicados, solapamientos, cancelación que conserva historia y revisión concurrente (sólo una creación gana).
- Rutas diarias y recurrencia semanal, versiones de plantillas sin alterar instancias, generación repetida sin duplicación y límites del lote.
- Excepción sin concesión permanente, contexto denegado fuera de ventana o a otra persona; dentro de la ventana sólo para su destinatario.
- Revocación de responsabilidad/concesión y cambio real de supervisor; la excepción anterior no se transfiere.
- RLS forzada en seis tablas; constraints de ventana/fecha y bloqueo de cambio de zona de PDV; auditoría e historial.
- Frontend: 95 pruebas aprobadas (77 anteriores + 18 de M03), lint y builds demo/autenticado. Sin claves privilegiadas en bundles y sin fixtures demo en el bundle autenticado.
- Chrome real con códigos Auth, formulario/borradores, reprogramación, confirmación de cancelación, excepción, recurrencia y perfiles. Formularios, agenda y detalle de campo revisados a 1440/768/390 px; sin desbordamiento horizontal ni errores de consola. Capturas e inspector local: `.taste-skill/m03/`.
- Limpieza de todos los datos y cuentas ficticias creadas por los runners; no se dejan cuentas de prueba activas.

## Probar desde la aplicación autenticada

Mantener los servicios locales ya configurados. Si hace falta iniciar el frontend:

```sh
npm run dev:auth
```

El laboratorio temporal se niega a ejecutar si existen cuentas; no borra datos ajenos ni crea cuentas definitivas:

```sh
MAPEO_M03_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m03-preview.mjs
```

Abrir [acceso local](http://127.0.0.1:5174/). El laboratorio muestra archivos `0600`, excluidos de Git, con los códigos de un solo uso de ocho perfiles ficticios. Copiar sólo `code` del perfil elegido. El operador Auth y el bootstrap existentes no cambian.

1. `supervisorA` → Agenda → Planificar visita. Elegir equipo/PDV, fecha, ventana, tareas y motivo. Para un PDV sin concesión permanente indicar el motivo de excepción.
2. Editar/reprogramar una visita y comprobar conflicto si se superpone o repite PDV/trabajador/fecha. Ver visita → motivo → Cancelar → Confirmar; se conserva el historial.
3. Rutas → Nueva ruta recurrente. Elegir días, trabajador, paradas con concesión permanente y actividades. Generar un rango futuro de 1–31 días sin conflictos; consultar ese rango en Agenda. Repetir no duplica visitas.
4. Editar paradas de plantilla y comprobar que las visitas generadas previamente mantienen su ventana; la plantilla anterior queda inactiva.
5. `fieldA` consulta su ruta ordinaria y tareas, sin botones de planificación. `fieldB` sólo ve su zona/ruta. `fieldOther` tiene una excepción de laboratorio en la hora actual: puede consultar el contexto de esa visita, pero el PDV no aparece en su catálogo permanente. Fuera de la ventana, deja de recibir su contexto.
6. `zonalA` administra sólo su zona; `zonalB` no consulta ni cambia la zona A. Global puede revisar y cancelar todo ámbito y gestionar las concesiones mediante M02.
7. Revisar menú móvil, formularios, errores, vacíos e historial. No existen controles de ejecución, GPS o subida de fotos.

Mantener abierta la terminal del laboratorio. **Enter o Ctrl+C limpia** asignaciones, rutas, plantillas, identidades, sesiones y archivos de códigos ficticios. No usar `kill -9`, que impediría `finally`. Si Docker cae durante la limpieza, revisar los fixtures antes de repetir; el guard de cuentas evita mezclar laboratorios.

Repetir las pruebas, con cada laboratorio cerrado:

```sh
MAPEO_M03_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m03.mjs
MAPEO_M02_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m02.mjs
MAPEO_M01_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/run-local.mjs
MAPEO_AUTH_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/auth-access.mjs
npm test
npm run lint
npm run build
npm run build:auth
```

## Archivos del incremento

- Tres migraciones M03 indicadas arriba, sin editar migraciones anteriores.
- `src/features/planning/types.ts`, `repository.ts`, `PlanningWorkspace.tsx`.
- Integración en `src/features/auth/types.ts`, `client.ts`, `AuthenticatedApp.tsx`, `AuthScreen.tsx` y estilos añadidos al final de `src/styles.css`.
- `supabase/tests/m03-fixtures.mjs`, `m03.mjs`, `m03-preview.mjs` y `tests/planning.test.tsx`.
- Este documento y resultados M03; notas de estado en modelo/matriz/plan. Los resultados M02/M01/Auth se actualizan al ejecutar regresiones.

## Límites y próximos pasos

No hay check-in/out, GPS, formularios de ejecución, fotografías, reportes, optimización geográfica, notificaciones ni generación automática en segundo plano. Las actividades son exclusivamente planificación. No se incorporan solicitudes extraordinarias iniciadas por campo: este incremento implementa la excepción asignada por supervisor aprobada en la solicitud actual. El siguiente módulo deberá definir y congelar el plan al iniciar ejecución, incorporar sus reglas y pruebas, y requiere nueva autorización.

Los selectores de parejas y plantillas consultan el catálogo autorizado local; su paginación/búsqueda de servidor deberá ampliarse si el volumen excede los límites de lectura de la API. No se presume validación de rendimiento en producción ni un SLA para lotes grandes. Se conserva el diseño actual y la separación demo/autenticado.
