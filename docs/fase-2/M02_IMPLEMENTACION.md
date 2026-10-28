# M02 — Cadenas, puntos de venta y solicitudes

Implementado exclusivamente en Compose local. No se ejecuta M03. El frontend autenticado usa el mismo cliente/session de Auth existente; la demo sigue independiente en el puerto 5173. No se modifican infraestructura, secretos, dependencias ni el procedimiento de ingreso por código de un solo uso.

## Alcance y ajustes a los antecedentes

La solicitud actual del usuario delimita este incremento a cadenas, PDV, responsabilidad, concesiones de consulta y solicitudes de creación. Por tanto:

- `supervisor_stores`, `store_access_grants` y las decisiones de solicitudes se incluyen aquí aunque el plan original los distribuía entre M03/M04. No habilita los demás contenidos de esos lotes.
- Marcas, productos, materiales, visitas, rutas, actividades, fotografías y reportes quedan fuera de este incremento.
- Sólo administradores globales o zonales autorizados deciden solicitudes; se reemplaza la propuesta antigua que permitía revisar al supervisor. Nadie decide su propia solicitud, incluido un administrador.
- Sólo el global concede/revoca responsabilidades y accesos, por operación separada y auditada. Aprobar no asigna automáticamente el PDV al solicitante ni al revisor.
- El supervisor consulta sus maestros autorizados y solicita nuevos PDV. La matriz previa no le permite editar maestros; no se inventan campos de gestión operativa, visitas ni un flujo adicional de cambios de maestros.
- Estados de solicitud en este incremento: pendiente, aprobada, rechazada. La cancelación propuesta en el diseño inicial no pertenece al flujo autorizado actual.

## Esquema aplicado

| Tabla | Contenido y relaciones |
| --- | --- |
| `public.chains` | Nombre normalizado único, activación, versión, creador y clave de operación. Catálogo compartido; escritura sólo global |
| `public.stores` | Código propio único, nombre, dirección, referencia opcional, latitud/longitud, estado y versión. Zona obligatoria; cadena opcional; ciudad derivada de la zona |
| `private.supervisor_stores` | Responsabilidad explícita supervisor–PDV; concedente, motivo, alta/revocación; pareja vigente única |
| `private.store_access_grants` | Concesión explícita trabajador–PDV; concedente, motivo, fechas y posible caducidad; pareja vigente única |
| `public.store_requests` | Autor, zona, cadena opcional, propuesta validada, estado y decisión; revisor, fecha, motivo y FK al PDV creado/existente; claves de idempotencia |

Se reutilizan `profiles`, `cities`, `zones`, `user_access`, `user_zones`, sesiones y `private.audit_events`. Todas las FK de negocio preservan referencias mediante `RESTRICT`. No existe borrado de PDV/cadenas en API: se desactivan. Las revocaciones cierran vínculos sin eliminarlos. La propuesta JSON de una solicitud conserva lo solicitado aunque el maestro cambie después.

Índices: zona/estado, cadena, nombre/dirección normalizados, autores, revisores, PDV resultante, responsables, concedentes e historial por PDV. Claves únicas para código, operación por autor y vínculo vigente. `row_version` evita sobrescribir ediciones concurrentes. Cambiar un PDV de zona exige autorización sobre la zona original y destino; primero deben revocarse sus accesos/responsabilidades vigentes.

```mermaid
erDiagram
  CITIES ||--o{ ZONES : contiene
  ZONES ||--o{ STORES : ubica
  CHAINS o|--o{ STORES : agrupa
  PROFILES ||--o{ USER_ZONES : tiene
  ZONES ||--o{ USER_ZONES : autoriza
  PROFILES ||--o{ SUPERVISOR_STORES : responsable
  STORES ||--o{ SUPERVISOR_STORES : conserva
  PROFILES ||--o{ STORE_ACCESS_GRANTS : consulta
  STORES ||--o{ STORE_ACCESS_GRANTS : concede
  PROFILES ||--o{ STORE_REQUESTS : solicita
  ZONES ||--o{ STORE_REQUESTS : delimita
  CHAINS o|--o{ STORE_REQUESTS : propone
  STORES o|--o{ STORE_REQUESTS : resuelve
  PROFILES o|--o{ AUDIT_EVENTS : actor
```

## Seguridad efectiva

Las cinco tablas tienen RLS habilitada y forzada. `anon`, usuarios inactivos, sesiones inválidas y roles incompletos no acceden. Los clientes autenticados sólo tienen `SELECT` sobre las tres tablas públicas y `EXECUTE` en RPC autorizadas. No tienen DML directo ni acceso a las tablas privadas; conocer UUID, cambiar metadata o navegar a otra URL no concede permisos.

| Actor | Lectura PDV | Escrituras y decisiones |
| --- | --- | --- |
| Global | Todos, incluido historial inactivo | Cadenas y PDV; asignaciones; solicitudes ajenas |
| Zonal | Zonas autorizadas activas | PDV y solicitudes ajenas de sus zonas; no cadenas, identidades ni asignaciones |
| Supervisor | Zona autorizada + responsabilidad vigente | Solicitar en sus zonas; no editar maestros, conceder acceso ni decidir |
| Campo | Zona autorizada + concesión vigente/no caducada | Solicitar y consultar sus propias solicitudes; no crear maestros ni decidir |

El global consulta historial de asignaciones y candidatos mínimos de personas de la zona mediante RPC, sin abrir el directorio privado. Otros perfiles no ven esos datos. Historial de maestro: administradores en ámbito ven cambios y motivo; supervisor/campo sólo fecha y tipo de evento del PDV autorizado. Las solicitudes se leen por autor en su zona o por administrador en ámbito.

Las mutaciones se ejecutan bajo un rol técnico `NOLOGIN`, sin `BYPASSRLS`, sin permisos de administración de roles y con privilegios mínimos. Sus políticas técnicas no pertenecen a `authenticated`. Los bloqueos transaccionales coordinan cambios de acceso M01 con mutaciones M02 y serializan revisiones/duplicados. Se vuelve a comprobar autorización después del bloqueo. Actor y fechas se derivan en servidor; todas las mutaciones generan auditoría.

RPC públicas: `m02_save_chain`, `m02_save_store`, `m02_request_store`, `m02_decide_request`, `m02_set_store_access`, `m02_store_candidates`, `m02_assignment_candidates`, `m02_store_access_info`, `m02_store_history`, `m02_list_stores`. La última es invocadora, por lo que sus filas y total respetan RLS.

## Duplicados y ubicación

Nombre/dirección se normalizan para búsqueda; no se convierten en una identidad única del PDV. Una coincidencia fuerte (nombre+dirección; referencia+dirección; nombre+coordenadas exactas, siempre en la zona) exige una justificación auditada para crear otro establecimiento. Nombres similares por sí solos no impiden registrar un negocio legítimo. En revisión también se puede vincular un PDV activo existente de la misma zona. El código del sistema y las claves de operación sí son únicos.

La UI vuelve a consultar candidatos antes de guardar. El servidor realiza su comprobación dentro de la transacción. El solicitante sólo ve candidatos que ya puede consultar; el administrador territorial revisa el resto sin filtrar información fuera del ámbito. Se muestran hasta diez candidatos; no hay fusión automática.

Coordenadas WGS84 opcionales, ambas presentes o ambas ausentes, con validación de rangos en UI, RPC y constraints. La ciudad se deriva de una zona seleccionada del catálogo autorizado. No existen polígonos aprobados, PostGIS ni geocodificador: **no se afirma que las coordenadas determinen o validen geométricamente una zona**. La revisión territorial es humana; la proximidad aproximada requerirá datos y umbral aprobados.

## Migraciones y conflictos

1. `20261026172455_m02_stores_requests.sql`: tablas, índices, auditoría, RLS y RPC.
2. `20261026174500_m02_conflict_status.sql`: conflictos funcionales con SQLSTATE `PT409` (HTTP 409). Conserva intacta la primera migración.

Las pruebas detectaron que emitir `40001` para una versión obsoleta provocaba reintentos y timeout en PostgREST. La corrección se limita a funciones de M02; no cambia imágenes ni configuración. Véase la [explicación oficial de Supabase](https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions).

El runner existente valida destino local, Docker vía socket Unix, contenedor sano y puertos loopback; registra checksum y rechaza alterar migraciones aplicadas:

```sh
node supabase/scripts/migrate-local.mjs
```

Puede reconstruir el esquema ejecutando las seis migraciones en orden sobre una instancia **local desechable ya provisionada y vacía**, con los roles/esquema Auth estándar del stack validado. No ejecutar un `reset`, borrar volúmenes o eliminar datos actuales para reconstruir. La segunda ejecución sólo verifica checksums y no reaplica SQL. Para revertir funcionalmente, volver al frontend anterior y conservar tablas/datos; una reversión de esquema requiere respaldo y migración compensatoria revisada. No se incluye ni ejecuta un borrado automático.

## Pruebas reproducibles

Requieren servicios locales iniciados. No instalan herramientas. Los runners se niegan a ejecutar si hay cuentas existentes, usan aliases `.invalid` aleatorios, JWT reales, APIs y assertions SQL. Eliminan únicamente sus fixtures y comprueban cero cuentas/sesiones al finalizar. Las eliminaciones de fixtures son mantenimiento de pruebas, no capacidades de la aplicación.

```sh
MAPEO_M02_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m02.mjs
MAPEO_M01_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/run-local.mjs
MAPEO_AUTH_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/auth-access.mjs
npm test
npm run lint
npm run build
npm run build:auth
```

Cobertura M02: global/zonal/supervisor/campo, dos zonas y trabajador sin concesión en la misma zona; DML directo denegado; autoasignación/escalamiento; autoría y revisión ajena; cruce territorial; FK/constraints; cadena inactiva; coordenadas inválidas; duplicados y justificación; idempotencia; edición obsoleta; aprobación/rechazo y revisión concurrente; vínculo a PDV existente; ausencia de acceso implícito; revocación/caducidad; desactivación de PDV/usuario; RLS forzada e historial/auditoría.

Resultados: `M02_RESULTADOS.json`, resultados actualizados de M01/Auth y `M02_VERIFICACION.json`. Comprobación adicional en Chrome real a 1440/768/390 px con códigos Auth reales; capturas e inspector en `.taste-skill/m02/` (artefactos locales excluidos de Git). Sin errores de consola ni desbordamiento horizontal.

## Probar la aplicación sin cuentas definitivas

En una terminal:

```sh
npm run dev:auth
```

En otra, iniciar el laboratorio ficticio temporal **sólo si la instancia no tiene cuentas**:

```sh
MAPEO_M02_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/m02-preview.mjs
```

El laboratorio crea una ciudad, dos zonas, una cadena, dos PDV y ocho identidades ficticias con permisos distintos; no cambia el bootstrap ni el ingreso existentes. Muestra la ruta de un archivo `0600` por identidad, excluido de Git. Abrir el archivo local, copiar únicamente `code` y pegarlo en [acceso autenticado](http://127.0.0.1:5174/). Cada código se consume una vez. Para emitir otro, usar el operador existente con el alias del archivo. No compartir estos archivos.

1. Ingresar como `global`: Cadenas → crear/editar/desactivar; Establecimientos → registrar PDV de cadena o independiente, filtrar, abrir detalle y editar. En detalle asignar/revocar supervisor y campo indicando motivo.
2. Ingresar como `fieldA`: sólo verá PDV A; Solicitudes → nueva solicitud en zona A. `fieldOther` comparte zona pero no puede consultar ningún PDV hasta recibir concesión.
3. Ingresar como `zonalB`: no verá PDV ni solicitudes de zona A. `zonalA` puede revisar y aprobar/rechazar las solicitudes de zona A; ante coincidencias puede vincular el existente o justificar otro.
4. Ingresar como `supervisorA`: sólo consulta PDV A, su historial reducido y sus solicitudes; no se autoasigna ni aprueba.
5. Comprobar que la aprobación no añade automáticamente el nuevo PDV a campo/supervisor. El global concede acceso por separado.
6. Desactivar/reactivar un PDV y comprobar conservación del historial. Probar en móvil mediante el menú del shell existente.

Mantener abierta la terminal del laboratorio; **Enter o Ctrl+C ejecuta la limpieza** de sus cuentas, sesiones, datos y archivos de códigos. No terminar con `kill -9`: impediría el `finally`. Si se interrumpe de forma abrupta o Docker deja de responder, revisar los fixtures antes de repetir; el guard impide ejecutar sobre cuentas remanentes. Al finalizar esta entrega no se dejan cuentas de prueba activas ni datos de negocio precargados.

Para un primer administrador fuera del laboratorio, seguir `ACCESO_LOCAL.md`; no existen credenciales predeterminadas. La gestión visual de usuarios/territorio no se incorpora en M02.

## Archivos del incremento

- Migraciones: los dos archivos M02 indicados; las cuatro migraciones anteriores permanecen intactas.
- Frontend nuevo: `src/features/stores/{types.ts,repository.ts,useQuery.ts,StoreForm.tsx,StoreWorkspace.tsx}`.
- Integración: `src/features/auth/{types.ts,client.ts,AuthenticatedApp.tsx,AuthScreen.tsx}` y estilos M02 añadidos al final de `src/styles.css`. No se modifica el controlador de sesiones, operador de códigos, páginas demo ni sus datos.
- Pruebas: `tests/stores.test.tsx`, actualización de guardas M02 en `tests/auth.test.tsx`, `supabase/tests/{m02.mjs,m02-fixtures.mjs,m02-preview.mjs}`.
- Documentación: este documento, notas de estado en modelo/matriz/plan y resultados de verificación M02; se actualizan también los resultados de regresión M01/Auth al volver a ejecutarlos.

## Pendientes fuera de M02

La edición de operación de campo, visitas/rutas, formularios, evidencias y reportes siguen pendientes de fases posteriores. No hay geocodificación, mapa autenticado, identificación fiscal única confirmada, búsqueda espacial aproximada ni importación masiva. Los catálogos cargan hasta el límite de lectura de la API local; paginar cadenas/territorios será necesario si superan ese límite. Los listados de PDV y solicitudes ya paginan de 25 en 25. Cualquier paso hacia M03 requiere nueva autorización.
