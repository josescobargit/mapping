# M01 implementado y verificado localmente

**26-10-2026.** Implementación autorizada de identidad, territorio, supervisión y seguridad. Exclusivamente en `app-mapeo-compose-db-1`, base `postgres`, del Compose validado. No se modificaron infraestructura, imágenes, secretos, frontend ni datos demo. No se avanzó a M02.

## Ajuste de alcance respecto al plan inicial

El plan original ubicaba `supervisor_workers` y la lectura de equipos en M03, y las operaciones administrativas en M04. La petición actual solicita explícitamente supervisión, gestión exclusiva del global y pruebas efectivas por relaciones: **prevalece esa autorización más reciente**. M01 incorpora el vínculo primario supervisor–trabajador y las operaciones DB de autorización necesarias. La relación vigente única por trabajador sigue la propuesta del modelo; no se añaden delegaciones.

`supervisor_stores`, establecimientos y concesiones de locales siguen pendientes porque requieren M02. No hay visitas, formularios, GPS, reportes, solicitudes, Storage de aplicación o catálogos comerciales. Tampoco se incorporó un endpoint que cree/invite cuentas Auth: corresponde a la integración administrativa de servidor posterior.

## Fuente ejecutable y aplicación

Fuentes canónicas, versionadas, ya aplicadas:

1. `supabase/migrations/20261026064421_core_identity_scope.sql`: núcleo reutilizado del borrador, corregido antes de aplicarlo para PostgreSQL 17 y permisos reales de Compose.
2. `supabase/migrations/20261026161000_identity_administration_supervision.sql`: supervisión, políticas completas de perfiles y RPC administrativas.

El borrador bajo `docs/fase-2/m01/` permanece como antecedente y **no se aplica**. Las versiones aplicadas no se editarán: cualquier corrección futura requiere una migración nueva. `private.schema_migrations` registra archivo, SHA-256 y fecha, dentro de la misma transacción que su DDL. Un checksum distinto detiene el ejecutor; una versión ya aplicada se comprueba y omite.

Antes de ejecutar se verificaron: instancia Compose local saludable, socket Docker local, cuatro publicaciones loopback, usuario/base esperados, **cero** tablas públicas y usuarios Auth y ausencia de `private`. No se ejecutó `DROP TABLE`, `TRUNCATE`, reset ni transformación/borrado de datos existentes. El segundo archivo sustituye sólo el CHECK de nombres de entidad de auditoría por un dominio ampliado. Los intentos fallidos de compatibilidad del borrador se revirtieron enteros por transacción; ninguna versión fallida quedó registrada.

## Tablas creadas

| Tabla | Claves, restricciones e índices principales |
| --- | --- |
| `public.profiles` | UUID PK/FK `auth.users`, eliminación restringida, nombre mínimo sin correo/contraseña, timestamps |
| `private.roles` | Código PK fijo `admin/supervisor/field`; tres referencias, sin editor dinámico |
| `private.user_access` | PK/FK perfil, FK rol, actividad inicial falsa y rol nulo, global sólo admin, activación requiere rol, corte de tokens monotónico, índice de rol |
| `public.cities` | UUID PK, código único/validado, nombre no vacío y estado activo |
| `public.zones` | UUID PK, FK ciudad, código único por ciudad; índice único cubre la búsqueda por ciudad |
| `private.user_zones` | PK `(user_id,zone_id)`, FK de acceso/zona; índice inverso `(zone_id,user_id)` |
| `private.supervisor_workers` | UUID PK, FK de ambos perfiles, sin autorrelación, fechas coherentes, índice único parcial por trabajador vigente, índices de supervisor y del historial de ambos extremos |
| `private.audit_events` | UUID PK, actor FK o sistema identificado, entidad/acción controladas, cambios JSON, motivo y correlación por transacción, índices actor/objeto y fecha |
| `private.schema_migrations` | Tabla **técnica**, no entidad del negocio; versión PK y checksum validado; sin acceso de cliente |

Todos los nueve objetos tienen RLS **ENABLE y FORCE**. No hay cuentas ni territorio iniciales precargados. Las únicas filas de referencia son los tres roles; la auditoría registra esos inserts de instalación.

Administrador global y zonal son `role_code='admin'` con `scope_mode='global'/'zones'`, respectivamente. No se duplican roles ni se crean roles PostgreSQL por trabajador.

## Políticas y límites de confianza

**20 políticas verificadas**, inventariadas en [M01_ESQUEMA_VERIFICADO.json](M01_ESQUEMA_VERIFICADO.json):

- `profiles_read`: actor activo; propio, global, resumen mínimo en zonas para admin zonal o trabajador con vínculo de supervisión vigente y territorio compartido. Compartir zona sin vínculo no permite al supervisor leer otros trabajadores.
- `cities_read` / `zones_read`: actor activo y referencias de sus zonas/ciudades activas; global puede consultar también referencias inactivas para administración.
- Tablas privadas: ninguna lectura/escritura general de cliente. Políticas técnicas de lector, bootstrap, auditor e identidad, con grants mínimos independientes de RLS. Roles y registro de migraciones no tienen políticas de cliente.
- Ninguna tabla admite DML directo de `anon`, `authenticated` o `service_role`. Las políticas técnicas permisivas sólo se dirigen a roles técnicos `NOLOGIN`, sin membresías desde el cliente ni `BYPASSRLS`.

Los helpers toman al actor de los claims verificados por PostgREST; metadata editable no asigna roles. Comprueban `authenticated`, UUID, actividad actual en DB, sesión del mismo usuario, vencimiento y corte `iat`. El SQL de pruebas emula ese contexto como usuario ordinario; la suite HTTP usa JWT realmente emitidos por Auth.

Se corrigió una suposición del borrador: Compose no permite a `postgres` transferir propiedad al rol administrado de Auth ni conceder USAGE de su esquema a roles nuevos. No se cambiaron esos roles/esquemas. Los helpers `private.jwt_claims()/actor_uid()` leen únicamente el contexto propio; el helper **mínimo**, sin argumentos y de sólo lectura, `current_session_valid()` pertenece al mantenimiento `postgres` existente para consultar `auth.sessions` con su privilegio actual. Su ejecución está revocada al cliente y sólo se concede al lector técnico. Ésta es la única frontera privilegiada para sesiones y debe mantenerse acotada/revisada. No se modifican políticas ni filas de `auth.sessions` por SQL de aplicación.

Conforme a la [semántica de membresías de PostgreSQL 17](https://www.postgresql.org/docs/17/role-membership.html), INHERIT/SET se limitan explícitamente. El resto de definers tiene propietario técnico sin login/BYPASSRLS, `search_path` vacío, referencias calificadas y sin SQL dinámico. Se revocó EXECUTE por defecto. La pertenencia temporal de mantenimiento usada en DDL termina sin INHERIT/SET sobre esos roles. El propietario de DB sigue siendo mantenimiento privilegiado, no un actor de aplicación.

## Operaciones disponibles, sin pantallas nuevas

- `public.my_access()`: respuesta mínima sólo del propio actor; denegado sin revelar rol para identidades inactivas/incompletas.
- `public.admin_set_user_access(target_user,new_role,new_scope,enabled,zone_ids,reason)`: sólo global activo, configura una identidad Auth ya aprovisionada; valida rol/ámbito/zonas activas, deduplicación y motivo. Actualiza permisos y cierra vínculos que queden incompatibles al mover territorio o cambiar rol.
- `public.admin_assign_supervisor(supervisor,worker,reason)`: sólo global, ambos activos y roles correctos, territorio compartido activo. No reasigna silenciosamente al trabajador; exige revocar el vínculo anterior.
- `public.admin_revoke_supervision(link_id,reason)`: sólo global, cierra vínculo vigente sin borrar historial.

Las tres mutaciones comparten bloqueo transaccional y revalidan autorización después de adquirirlo. Impiden desactivar/degradar el último global activo, incluso con dos operaciones concurrentes. La clave `service_role` por sí sola **no ejecuta** estas RPC; requieren JWT de un global activo. Las operaciones de mantenimiento y Auth Admin son fronteras de servidor, no permisos concedidos a zonales/supervisores/campo.

Cambiar actividad/rol/ámbito global avanza el corte de tokens; reactivar no devuelve acceso a tokens anteriores. Revocar zonas o vínculos cambia la lectura de inmediato. Desactivar un trabajador no elimina su historial autorizado de supervisión; cambiar roles/territorio incompatible cierra el vínculo. Un vínculo cerrado no se reabre ni se modifican sus extremos o fecha inicial.

Auditoría y mutación se confirman juntas: actor, motivo de RPC, antes/después y correlación por transacción. El nombre personal se omite de diffs; no hay JWT, OTP, contraseñas o claves. No hay DML de cliente sobre auditoría. No se afirma inmutabilidad frente al propietario de DB.

## Pruebas ejecutadas y limpieza

Runner: `supabase/tests/run-local.mjs`; aserciones SQL reutilizadas/ampliadas: `supabase/tests/identity_scope.sql`. Sin instalar pgTAP ni SDKs. Resultado final en [M01_RESULTADOS.json](M01_RESULTADOS.json).

Se usaron diez identidades sintéticas: dos globales, un zonal, dos supervisores, tres trabajadores (uno sin equipo en la misma zona), inactivo y sin aprovisionar. Auth Admin creó cuentas sólo para la suite con contraseñas aleatorias en memoria. Para emitir sesiones se usó [generación administrativa de enlaces](https://supabase.com/docs/reference/javascript/auth-admin-generatelink) (`generate_link` + `/verify`) exclusivamente en memoria, sin enviar correo: no se habilitó el proveedor de password ni se cambió infraestructura. Es un mecanismo **de fixtures privilegiado**, no un flujo de login implementado para el producto.

Cobertura aprobada:

- Bootstrap ignora metadata que reclama admin/activo; no copia nombre ni concede rol.
- SQL: PK/FK/únicos/checks, grants, RLS, roles técnicos, DML denegado, UUID/sesión/token inválidos, revocación de zona, auditoría y rollback de statement fallido.
- Supervisión: roles/territorio válidos, unicidad primaria, trabajador inactivo rechazado, historial inmutable y fechas inválidas rechazadas.
- JWT/Data API: perfiles y zonas permitidos por cada rol; trabajadores ajenos, misma zona sin relación y zona distinta denegados. Global accede al conjunto administrativo mínimo; zonal sólo su territorio.
- Anon, zonal, supervisor y campo no administran; no pueden editar directamente tablas ni elevarse manipulando metadata. Clave de servicio tampoco sustituye a un global en las RPC.
- RPC global positiva y negativa; revocar vínculo o mover territorio retira permisos, con historial.
- Desactivar/reactivar no resucita un token anterior; logout Auth real elimina la autorización de la sesión.
- Carrera de dos globales desactivándose mutuamente: exactamente un éxito, otro denegado; último global protegido.
- Mutaciones auditadas con actor/motivo; identidad inexistente/inactiva denegada por defecto.

Los fixtures SQL se revierten; los fixtures confirmados para HTTP se eliminan por mantenimiento con IDs de la ejecución y después las cuentas se eliminan por Auth Admin. El runner sólo acepta una instancia sin usuarios ni territorio previo. Ese borrado es una limpieza explícita de pruebas autorizadas, **no** un endpoint o procedimiento de borrado del producto. Si falla la limpieza, la suite falla.

Al finalizar se verificaron **cero usuarios Auth, sesiones, perfiles, accesos, ámbitos, ciudades, zonas y vínculos de prueba**. Se conservaron dos versiones/checksums, tres roles fijos y sus tres eventos de instalación. No quedó ningún administrador inicial activo ni cuenta fija.

Frontend: **40/40**; `npm run build` y `npm run lint` correctos. Hashes de frontend/pruebas, package/lock, `infra/` completo (incluido `.env`) y configuración CLI sin cambios. No se reinició ni modificó ningún servicio por esta tarea.

## Reconstrucción reproducible desde vacío

Precondición: instancia **Supabase local** vacía con el mismo bootstrap oficial ya validado, contenedor `app-mapeo-compose-db-1`, PostgreSQL 17, infraestructura y secretos preparados por su procedimiento existente. Los esquemas administrados Auth/Storage deben existir; no es un instalador de PostgreSQL genérico. La aplicación de esta entrega se hizo realmente desde esa condición vacía.

Desde la raíz del repositorio:

```sh
# Aplica en orden, transacción por archivo, historial + checksum.
node supabase/scripts/migrate-local.mjs

# Comprueba idempotencia; no reaplica ni altera versiones existentes.
node supabase/scripts/migrate-local.mjs

# Sólo instancia local sin cuentas/territorio: crea y limpia identidades sintéticas.
MAPEO_M01_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO \
  node supabase/tests/run-local.mjs

npm test
npm run lint
npm run build
```

Los ejecutores rechazan Docker remoto/overrides, otro contenedor/base y publicaciones no loopback. Las claves se leen en memoria del `.env` existente, sin modificarlas ni pasarlas por argumentos/logs. No se usan `login`, `link`, `db push`, reset o migraciones remotas. `db.migrations.enabled` sigue deshabilitado en la configuración CLI histórica; el ejecutor local explícito es la autoridad de aplicación para Compose.

**Reconstruir no significa borrar la instancia actual.** No hay reset, rollback destructivo ni manipulación de volúmenes en estos scripts. Para repetir desde una nueva instancia vacía se utiliza el mismo procedimiento de infraestructura previamente aprobado, sin cambiar los SQL; eliminar/restaurar datos o preparar otra instancia requiere autorización específica. En una base ya aplicada se comprueban los checksums y se omiten las versiones. Para corregir una base aplicada se añade nueva migración; no ejecutar el antiguo `.down.sql` del borrador, que no corresponde al alcance vigente.

## Pendiente para integrar autenticación

Elegir/provisionar la primera identidad global por mantenimiento autorizado y auditar ese bootstrap, sin seed o contraseña fija. Implementar un endpoint de servidor para altas/invitaciones/operaciones Auth con permiso global actual, idempotencia y manejo de fallos Auth–DB. Aprobar/implementar el flujo de login/recuperación, configuración del proveedor y política de sesiones/MFA; luego introducir SDK, repositorios y guardas conservando la demo separada. Nada de ello se conecta al frontend en M01.
