# APP MAPEO · Aprovisionamiento operativo controlado

Incremento de preparación H02/H03 sobre M01–M07. Sólo Supabase local y alias ficticios `.invalid`/`.test`, sin personas/datos comerciales reales, Android, piloto ni módulos nuevos. Reutiliza las decisiones de [ACCESO_LOCAL.md](ACCESO_LOCAL.md) y las RPC de [M01_IMPLEMENTACION.md](M01_IMPLEMENTACION.md).

## Qué se implementó

- CLI `supabase/scripts/operator.mjs`, con transportes locales en `operator-context.mjs` y archivos privados por proyecto/instancia.
- Altas Auth **inactivas y sin rol**, con UUID reservado antes del alta. Activar/asignar permisos es otra operación explícita autorizada por un global vigente.
- Ciudades/zonas válidas, asignación/revocación de acceso territorial y supervisión, usando RPC tipadas. Sin SQL manual para preparar equipos.
- Códigos nativos de un solo uso, regeneración controlada, ingreso/cierre del operador, recuperación acotada del global existente y consulta de estado.
- Registro durable de intenciones/resultados y auditoría con motivos. Reintentos estables; incertidumbre visible; cancelación sin borrar cuentas/historial.

No hay UI nueva ni cambios de frontend, proveedores Auth, sesión de 24 horas, Compose, secretos o puertos. Las herramientas de fixtures no forman parte de este procedimiento operativo.

## Seguridad y cambios de esquema

Migraciones nuevas, inmutables:

1. `20261028220000_operator_provisioning.sql`: `private.operator_operations`, RLS forzada, intenciones/auditoría, RPC de territorio/administración/estado y helpers acotados de Auth.
2. `20261028221000_operator_cancel_intents.sql`: cancelación global explícita de intenciones Auth pendientes, incluida una recuperación técnica de resultado incierto.

La primera versión ya aplicada en ensayo no se reescribió para añadir cancelación. El incremento suma dos versiones a las 33 previas; las dos migraciones Storage no cambian. Estado de instalación y comprobaciones finales: `APROVISIONAMIENTO_VERIFICACION.json`.

Ambas se instalaron en el Compose local principal **después** de las regresiones/pruebas aisladas. Total actual: **35 migraciones de aplicación y dos de Storage**, con checksums verificados. Se compararon todas las tablas previas: sólo se añadieron las dos entradas del ledger técnico; sus datos existentes no se alteraron. Auth continúa con **cero cuentas** y `operator_operations` con **cero filas** en el origen. Configuración, secretos, membresías/hashes de contraseñas PostgreSQL, contenedores/montajes e instantes de arranque permanecieron iguales. El esquema y sus ACL instalados coincidieron con la copia ensayada.

Toda asignación de acceso/rol y relación de supervisión pasa por las RPC M01 originales (`admin_set_user_access`, `admin_assign_supervisor`, `admin_revoke_supervision`), invocadas por wrappers idempotentes. M01 conserva la protección del último global, territorios válidos y cierre de relaciones incompatibles. No se sustituyen sus funciones ni se cambia `active_actor`, `start_session`, `touch_session` o `end_session`.

Las RPC nuevas sólo permiten operaciones a un **global actualmente autorizado por JWT real**, actividad y sesión vigentes. Se revalida dentro del bloqueo compartido M01. Zonal/supervisor/campo/service_role no heredan esa capacidad. Las políticas nuevas de INSERT territorial y UPDATE del rótulo de perfil pertenecen sólo al rol técnico NOLOGIN/NOBYPASSRLS `mapeo_identity_admin`, sin DML directo de cliente.

El alta llama Auth Admin únicamente después de una intención aprobada por global. Auth y PostgreSQL no comparten una transacción: si falla la red, puede quedar una identidad Auth **inactiva**. No se elimina para compensar; se comprueba por su UUID reservado y alias exacto, se completa o se abandona con trazabilidad. No se adopta una cuenta ajena que coincida por correo. Ningún alta nueva recibe rol desde metadata Auth, contraseña fija ni activación por mantenimiento.

La consulta mínima `private.operator_auth_matches` mantiene la frontera de lectura Auth del mantenimiento existente: sólo devuelve coincidencia UUID/alias, sin exponer hashes/correos al cliente. Las funciones SECURITY DEFINER usan `search_path=''`, grants explícitos y propietarios técnicos; los clientes no pueden leer/escribir `operator_operations` directamente.

### Recuperación técnica de un global

Es la frontera de mantenimiento Auth **ya necesaria para emitir códigos locales**, ahora limitada y auditada. Sólo el operador con acceso al Docker local puede invocar el helper privado para un alias que **ya corresponda a un global activo existente**. No crea cuenta, no cambia roles/zonas/equipos, no activa una identidad ni reabre una sesión. No está concedido a `anon`, `authenticated` o `service_role` ni es una RPC pública de recuperación.

Requiere motivo explícito y aprobación/verificación del titular por el responsable local. Se registra como actor de sistema `db:postgres`, no se presenta falsamente como una acción de una sesión global autenticada. Tras consumir el código, cualquier cambio de negocio sigue requiriendo JWT global real vigente y M01. Un poseedor malicioso del Docker/DB/clave de servicio del Mac permanece fuera del límite que la aplicación puede defender: proteger y restringir el mantenimiento.

El camino preferido para recuperar a un trabajador u otro global es que un global con sesión vigente regenere su código mediante `apply`. La recuperación técnica se reserva para pérdida/caducidad de acceso del global, no como sustituto habitual de autorización.

## Archivos privados y requisitos

Requiere el Compose existente saludable en sus puertos loopback, Docker local por socket Unix, Node existente y las migraciones instaladas. No admite `DOCKER_HOST`/`DOCKER_CONTEXT` alternativos. No instala ni arranca servicios. El CLI original apunta únicamente a `app-mapeo-compose` / `postgres`; `--context mapeo-recovery-<id>` sólo acepta copias sin puertos, con red interna y volúmenes independientes.

Sesiones, solicitudes, estado y entregas deben ser archivos propios **0600**, no symlinks. Directorios nuevos **0700**. La herramienta rechaza archivos inseguros; no cambia permisos de archivos ajenos o configuración global. Raíz generada:

```text
supabase/.local/operator/<proyecto>/
  session-<uuid>.json            # JWT/refresh token; secreto
  status-<uuid>.json             # directorio/estado de prueba autorizado; privado
  <operacion>.journal.json       # estado recuperable, puede contener código pendiente; secreto
  <operacion>.code.json          # entrega privada del código, sólo tras confirmación
  <operacion>.lock               # exclusión local, PID; no es un permiso de negocio
```

Todo `.local/` está ignorado por Git. El journal es estado privado recuperable, **no un log publicable**: no imprimirlo, adjuntarlo a tickets ni capturarlo. Los códigos sólo se entregan por archivos privados; no se guardan en auditoría, intenciones SQL o argumentos de proceso. stdout/stderr del CLI no imprimen código, JWT, refresh token o clave de servicio. No ejecutar con trazas de shell/depuradores que capturen credenciales.

La sesión del CLI está vinculada al proyecto y al ID del contenedor DB; no se acepta en otra recuperación aunque ésta tenga las mismas claves restauradas. Se comprueba autorización y se notifica actividad explícita antes de comandos administrativos. Refrescar el token no revive una sesión caducada; rige la inactividad de 24 horas del servidor original. Al salir se intenta terminar la sesión y se limpia el archivo local incluso si no pudo confirmarse el cierre remoto; `remote_confirmed:false` no se anuncia como revocación remota exitosa.

## Procedimiento inicial y login

En esta entrega **no se dejaron usuarios ni territorios de ensayo en el origen**. Si aún no existe un global, el propietario debe elegir un alias ficticio y ejecutar expresamente el bootstrap existente:

```sh
# Sólo si no hay global activo; elegir el alias, no hay cuenta predeterminada.
node supabase/scripts/operator-auth.mjs bootstrap '<alias-ficticio>@example.invalid'
```

El bootstrap es la excepción inicial documentada, no crea globales adicionales si ya existe uno. No usarlo para resolver una sesión perdida ni usar SQL para promover usuarios. No se ejecutó sobre el origen durante estas pruebas.

Con el archivo privado indicado por bootstrap (o una entrega autorizada posterior):

```sh
node supabase/scripts/operator.mjs --help
node supabase/scripts/operator.mjs login '/ruta/al/codigo-privado.json'
# Devuelve sólo session_file; conservar su ruta, no su contenido en terminal.
```

Login consume el código real una sola vez y sólo acepta un global vigente. Zonal/supervisor/campo pueden ingresar a sus vistas en el frontend, pero no a la herramienta global de operador. No se incorporan contraseña, correo externo o nuevas pantallas de autenticación.

## Solicitudes reproducibles sin SQL manual

Cada acción usa un JSON privado con esta estructura:

```json
{
  "kind": "city",
  "payload": {"code": "ENSAYO", "name": "Ciudad ficticia ENSAYO"},
  "operation_key": "UUID_NUEVO_GENERADO_PARA_ESTA_ACCION",
  "reason": "Preparación de territorio ficticio aprobada por operador"
}
```

Generar un UUID real y un archivo nuevo 0600, por ejemplo:

```sh
umask 077
mkdir -p supabase/.local/solicitudes
node --input-type=module <<'JS'
import {writeFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
writeFileSync('supabase/.local/solicitudes/ciudad.json',JSON.stringify({
 kind:'city',payload:{code:'ENSAYO',name:'Ciudad ficticia ENSAYO'},
 operation_key:randomUUID(),reason:'Preparación territorial ficticia aprobada'
},null,2)+'\n',{mode:0o600,flag:'wx'});
JS
node supabase/scripts/operator.mjs apply '/ruta/session-UUID.json' supabase/.local/solicitudes/ciudad.json
```

La respuesta de una mutación contiene IDs, estado y resultado, nunca una credencial. Usar los IDs devueltos en las solicitudes siguientes. Cada archivo nuevo necesita otro UUID; para reintentar **la misma acción**, conservar exactamente UUID, payload y motivo. No editar un archivo ya enviado para representar otro cambio.

| Orden / `kind` | `payload` requerido | Efecto |
| --- | --- | --- |
| 1 · `city` | `code`, `name` | Crea ciudad válida/activa o reconoce coincidencia exacta. Código mayúsculas `[A-Z0-9_-]`, máximo 32; nombre no vacío máximo 120. Conflicto con otro nombre/inactiva no se sobrescribe. |
| 2 · `zone` | `city` UUID, `code`, `name` | Zona de ciudad activa; código único por ciudad. No infiere ciudad por ubicación ni carga CSV sin revisión. |
| 3 · `create` | `alias` ficticio, minúsculas, `.invalid`/`.test` | Reserva UUID, crea Auth, verifica correspondencia y rotula perfil «Prueba …». Finaliza sin rol y con acceso inactivo. No permite campos extra para asignar rol/metadata. |
| 4 · `access` | `user` UUID, `role`, `scope`, `active` boolean, `zones` UUID[], `confirm_global` boolean | Llama M01; activa/desactiva o modifica alcance. Global sólo con confirmación explícita. |
| 5 · `supervision` | `supervisor` UUID, `worker` UUID | Llama M01, exige roles activos, territorio compartido y sin otra relación vigente. Para reasignar, revocar antes la relación anterior. |
| 6 · `code` | `user` UUID, `alias` exacto | Identidad existente, activa y con rol; genera/entrega código por archivo. No crea/activa cuentas implícitamente. |
| Consulta · `status` (comando) | Archivo de sesión | Guarda estado actual en archivo privado; incluye personas, territorio, vínculos y últimas 200 intenciones, sin códigos. |
| Baja · `access` | Acceso actual con `active:false` y motivo | Desactivación lógica M01, corte de tokens y revocación inmediata de autorización de aplicación; no borra Auth ni historial. |
| Vínculo · `revoke-supervision` | `link` UUID vigente | Revoca relación, conserva historia. |
| Intervención · `cancel` | `operation` UUID de una intención Auth pendiente | Cancela intención (alta/código/recuperación). No borra usuarios ni revierte permisos ya concedidos. Para baja usar `access`. |

Mapeo de roles para `access`:

| Perfil | `role` | `scope` | `zones` / confirmación |
| --- | --- | --- | --- |
| Global | `admin` | `global` | `[]`; activar requiere `confirm_global:true` explícito |
| Zonal | `admin` | `zones` | Una o más zonas activas; `confirm_global:false` |
| Supervisor | `supervisor` | `zones` | Una o más zonas activas; `confirm_global:false` |
| Campo | `field` | `zones` | Una o más zonas activas; `confirm_global:false` |

Ejemplo de payload de acceso (sustituir UUID, no usar valores inventados que no existan):

```json
{"user":"UUID_DEL_USUARIO","role":"field","scope":"zones","active":true,"zones":["UUID_ZONA"],"confirm_global":false}
```

No se ponen roles a `null` ni se eliminan cuentas para «revocar»: se usa desactivación lógica y el estado conserva el rol anterior. Cambiar territorio/rol puede cerrar vínculos incompatibles según M01; después consultar estado y asignar explícitamente el equipo que corresponda. El supervisor no recibe responsabilidad sobre PDV por asignarle trabajadores: esas concesiones siguen en M02, separadas y autorizadas por global.

## Códigos, baja y recuperación de acceso

Un `apply` de tipo `code` devuelve únicamente `code_file`. Entregar al titular por acceso privado al archivo o editor local controlado, sin imprimir su contenido ni enviarlo a chats/logs. Para el global, `login` lee ese archivo directamente. Para los otros perfiles, el titular usa el código en el formulario existente de la aplicación autenticada. Consumido, inválido o vencido se rechaza por Supabase Auth. Una regeneración deliberada lleva **UUID nuevo** y puede invalidar el código anterior; no distribuir varios archivos como si todos siguieran vigentes.

Una baja impide inmediatamente operaciones de aplicación y nuevos códigos. No afirma que borre físicamente todos los JWT ya emitidos o archivos descargados: la comprobación de autorización vigente del servidor es obligatoria. Reactivar no habilita el JWT anterior al corte; emitir código nuevo y obtener sesión nueva. Después de una asignación, la emisión/consumo automatizados pueden requerir esperar al siguiente segundo de `iat`; no cambiar el corte de tokens para evitarlo.

Si un global con sesión vigente está disponible, él regenera el código del usuario autorizado mediante `code`. Si se perdió/caducó el acceso del global, recuperación local explícita con solicitud privada:

```json
{
 "kind":"recover-global",
 "payload":{"alias":"<alias-del-global-existente>@example.invalid"},
 "operation_key":"UUID_NUEVO",
 "reason":"Recuperación local aprobada por responsable; titular verificado"
}
```

```sh
node supabase/scripts/operator.mjs recover-global '/ruta/recuperacion-privada.json'
node supabase/scripts/operator.mjs login '/ruta/al/code_file-devuelto.json'
```

No funciona para un zonal, campo, alias inexistente o global desactivado; no puede conceder global a nadie. Se verifica otra vez que siga siendo global activo antes de entregar el archivo. Si el último global está indebidamente desactivado por intervención externa, no usar esta herramienta para saltar M01: revisar el incidente mediante mantenimiento expresamente autorizado.

Cerrar al terminar:

```sh
node supabase/scripts/operator.mjs logout '/ruta/session-UUID.json'
```

## Estado, auditoría e intervención

```sh
node supabase/scripts/operator.mjs status '/ruta/session-UUID.json'
```

Abrir el `status_file` en editor privado. Verificar roles/estado, zonas activas, vínculo correcto y `usable:true` cuando corresponde. Un vínculo histórico revocado o de persona inactiva puede aparecer con `usable:false`; no es autorización de planificación. `issues` señala cuentas activas zonales sin territorio activo. Las intenciones pendientes y los journals locales requieren conciliación, no se ocultan por existir una cuenta Auth.

Los cambios confirmados e intenciones/confirmaciones/cancelaciones quedan en auditoría DB con actor o mantenimiento identificado y motivo. Perfil/Auth iniciales conservan sus triggers M01; el UUID reservado enlaza esas altas con la intención global. Replays del mismo UUID no repiten cambios. Rechazos que revierten una transacción no generan falsos eventos de éxito: el journal privado conserva intento, motivo y código de error sin imprimir payloads de credenciales.

| Situación | Resolución autorizada |
| --- | --- |
| Alta Auth enviada pero respuesta perdida | Reintentar el mismo archivo/UUID. Se consulta el UUID reservado; si coincide alias, completar. No buscar por correo para apropiarse de otra identidad. |
| Alias ya usado por otra identidad | No se adopta ni activa esa cuenta. Consultar estado; cancelar la intención y revisar el usuario existente autorizado. No borrar filas manualmente. |
| Código generado, respuesta desconocida y sin copia local confirmada | No se vuelve a llamar ciegamente a Auth. Cancelar la intención con un global vigente y regenerar con UUID nuevo. En recuperación del global sin sesión, crear una nueva solicitud explícita aprobada; al recuperar acceso, cancelar la intención antigua pendiente. |
| Código guardado pero ACK del servidor perdido | El journal privado conserva el código; reintentar el mismo UUID para confirmar y entregar el mismo archivo. Si se perdió el archivo/journal, regenerar con UUID nuevo tras revisión; no inventar la confirmación. |
| Global/usuario revocado a mitad de alta/código | Se rechaza la finalización o entrega. El alta queda inactiva/sin rol; otro global vigente puede revisar y completar/cancelar, con trazabilidad. |
| Cambio de payload/motivo usando UUID anterior | Conflicto; no se sobrescribe. Crear solicitud nueva sólo si es una acción nueva deliberada. |
| Lock local tras caída del proceso | Consultar estado con otra orden, revisar el PID del archivo `.lock` y comprobar que no existe el proceso. Sólo el responsable puede retirar **ese lock local concreto** obsoleto. No matar procesos, borrar journals ni reenviar códigos para «desbloquear». Un lock local no sustituye autorización DB. |

Retener sólo lo necesario y eliminar de forma controlada códigos consumidos/sesiones terminadas cuando ya no hagan falta para conciliación. No borrar carpetas completas con operaciones inciertas ni respaldarlas públicamente. Los permisos no equivalen a cifrado o protección frente al propietario del Mac.

## Pruebas reproducibles y resultados

Pruebas de transporte/DB se ejecutan exclusivamente en recuperación local desechable, sin puertos. `tools/operator-test-local.py` copia los runners existentes a una carpeta privada en `/private/tmp/`, adapta **sólo en esa copia** el transporte SQL/HTTP al clúster recuperado, mantiene concurrencia de las solicitudes y verifica que el original no cambió. No modifica las pruebas fuente ni usa fixtures para altas operativas.

```sh
# Con una recuperación vacía ya creada desde el respaldo autorizado:
python3 -B tools/operator-test-local.py mapeo-recovery-ID
# Tras finalizar las regresiones, en la misma copia aún sin cuentas:
python3 -B tools/operator-test-local.py mapeo-recovery-ID --integration
```

No ejecutar estas pruebas sobre datos del piloto ni sobre el proyecto original. La integración crea datos mediante la herramienta operativa; prepara únicamente el primer global con el bootstrap existente en la copia. No incluye limpieza sobre el origen. Al terminar se detiene la copia conservando sus datos de ensayo, no se transforma en entorno operativo.

Evidencias:

- `APROVISIONAMIENTO_PRUEBAS.json`: altas inactivas, consumo/regeneración de códigos, roles/global explícito/último global, territorio/equipos, revocación, respuestas perdidas, cancelación, alias ajeno, RLS/auditoría, recuperación y acceso original intacto.
- `APROVISIONAMIENTO_REGRESIONES.json`: M01, autenticación, M02, M03, M04, M05, M06 y M07; resultados de la copia, sin sobrescribir JSON históricos de cada módulo.
- `APROVISIONAMIENTO_VERIFICACION.json`: instalación, checksums, preservación de datos/configuración y gates frontend.

Las pruebas usan JWT y API reales de Supabase local. No equivalen a un piloto real ni a Android físico. El frontend conserva sus **174 pruebas**; lint y ambos builds se comprueban como regresión. No se publica nada.

La suite integral aprobó once grupos, incluidos reintento de alta tras respuesta perdida, cancelación de código/recuperación inciertos, protección del último global y recuperación sin cambiar permisos. También se comprobó sin servidor que un campo no puede usar el driver global y que el logout limpia los secretos locales aun fallando la red, indicando `remote_confirmed:false`. Las copias de ensayo quedaron detenidas y sus volúmenes se conservaron; no hay cuentas de esa suite en la instancia principal.

## Límites y pasos pendientes

- La cuenta inicial original y sus alias los debe elegir/autorizar el propietario; no se precarga un administrador ni se dejan usuarios de prueba en la instancia principal.
- Sólo prueba con aliases no personales; no se incorporan altas reales, correo externo, recuperación autónoma, panel de cuentas o permisos nuevos de negocio.
- Auth–DB no es una transacción distribuida; los estados pendientes y errores requieren intervención explícita. La cancelación no elimina Auth ni revierte permisos ya otorgados; conservar historial y usar baja lógica si procede.
- No hay defensa frente al propietario malicioso de DB/Docker. La recuperación técnica es mantenimiento de autenticación identificado, nunca autorización para cambiar roles sin login global real.
- Antes de datos reales: responsables, canales privados, retención de códigos/journals, acuerdos de privacidad, respaldo y ensayos operativos siguen pendientes según la auditoría.
- La etiqueta `app-mapeo-prepiloto-m01-m07-v0.1.0` y sus respaldos corresponden al estado **anterior** a estas dos migraciones. La congelación posterior aprobada usa `app-mapeo-preandroid-tecnico-v0.2.0` y un respaldo 35/2; ver [CONGELACION_PREANDROID.md](CONGELACION_PREANDROID.md) y su acta privada. La etiqueta anterior permanece intacta; no se publica el repositorio ni se inicia el piloto.

H02/H03 quedan cubiertos para preparar **usuarios, territorios y equipos ficticios de forma controlada**, no como aprobación de incorporar personas reales ni de iniciar la siguiente etapa.
