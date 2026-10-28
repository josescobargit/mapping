# Primer acceso y autenticación local

**Implementado y verificado el 26-10-2026.** No se avanzó a M02, no se añadieron pantallas de establecimientos/visitas/reportes y no se cambió el diseño general. Infraestructura Compose, imágenes y secretos intactos.

## Decisiones aplicadas

Auth local tiene deshabilitado el proveedor correo/contraseña. Se consultó esa capacidad sin cambiarla y el propietario eligió explícitamente **mantener Compose intacto y usar códigos de un solo uso generados localmente**. Por tanto, este incremento no implementa contraseña, recuperación, envío de correo ni callback con credenciales en URL.

La verificación usa Supabase Auth `verifyOtp({ token_hash, type: 'magiclink' })`. El operador genera el código con Auth Admin `generate_link`, sin enviarlo. El valor del formulario es el **token hash opaco de acceso**, no un OTP corto ni una clave de servicio. Supabase lo valida, consume y emite la sesión real. Código inválido, consumido o vencido produce un mensaje genérico. [Generación administrativa](https://supabase.com/docs/reference/javascript/auth-admin-generatelink), [verificación](https://supabase.com/docs/reference/javascript/auth-verifyotp).

Se mantiene la propuesta de **`sessionStorage` por pestaña**, sin «recordarme», con persistencia al recargar la misma pestaña. Cerrar la pestaña no promete conservar el ingreso. La decisión actual fija el cierre tras **24 horas de inactividad**. No se guardan contraseñas ni claves privilegiadas en el frontend.

## Crear el primer administrador global

No existe un administrador predeterminado ni se precargó un alias. Las cuentas utilizadas para las verificaciones fueron ficticias y se eliminaron. El propietario debe escoger un alias ficticio con dominio `.invalid` o `.test`; la herramienta rechaza otros dominios para evitar cuentas personales en esta etapa.

Desde la raíz del proyecto, con el Supabase local ya operativo:

```sh
# Verifica/aplica únicamente versiones locales pendientes, con checksums.
node supabase/scripts/migrate-local.mjs

# Sustituye <alias> por tu alias ficticio elegido; no hay valor predeterminado.
node supabase/scripts/operator-auth.mjs bootstrap '<alias>@example.invalid'

npm run dev:auth
```

El comando de bootstrap:

1. Comprueba socket Docker local, contenedor/DB esperados y puertos loopback; no instala, arranca o modifica infraestructura.
2. Exige que no haya ningún global activo. Crea sólo el alias indicado mediante Auth Admin con una contraseña aleatoria que se descarta; no es una credencial de ingreso ni se imprime.
3. El trigger M01 crea perfil mínimo y acceso inactivo. Mantenimiento activa **sólo esa nueva identidad** como `admin/global`, bajo el mismo bloqueo transaccional que protege las operaciones administrativas y con motivo auditado. La operación comprueba de nuevo la inexistencia de otro global.
4. Si falla la activación, compensa únicamente el alta propia que siga inactiva; nunca elimina/promueve otra identidad a ciegas. Un fallo posterior a la activación no borra al administrador: usar el comando `code` para generar un nuevo código.
5. Genera un código de un solo uso y guarda alias/código/fecha en un archivo nuevo `supabase/.local/codes/<UUID>.json`, modo **0600**, dentro de directorio privado, excluido de Git. Sólo imprime su ruta, nunca el código, contraseña, JWT o clave de servidor.

Abre ese archivo localmente en un editor privado y pega el campo `code` en [el acceso autenticado](http://127.0.0.1:5174). Elimina el archivo después de consumirlo. No lo publiques, captures ni compartas. Si se pierde o vence, generar otro no crea una cuenta adicional:

```sh
node supabase/scripts/operator-auth.mjs code '<alias>@example.invalid'
```

El comando `code` sólo admite una identidad **ya existente, activa y con rol**. No activa cuentas ni crea usuarios implícitamente. Puede generar códigos para cualquiera de los roles autorizados, pero es una herramienta de **mantenimiento de este Mac**, dependiente del socket Docker y los secretos locales; no es un endpoint público ni una capacidad concedida a un trabajador/zonal.

Volver a ejecutar `bootstrap` cuando existe un global activo falla sin crear otro. No hay `--force`, contraseña fija ni bootstrap invocable por navegador. La elección de la primera identidad real, aprovisionamiento general y uso fuera del Mac quedan fuera de esta entrega.

## Dos modos independientes

| Modo | Comando | Dirección | Datos y artefacto |
| --- | --- | --- | --- |
| Demostración | `npm run dev` | `http://127.0.0.1:5173` | Fixtures originales y selector de perfiles demo; sin cliente Auth; build en `dist/` |
| Supabase local | `npm run dev:auth` | `http://127.0.0.1:5174` | Sesión/rol/estado/ámbito reales; sin fixtures; build en `dist-auth/` |

El modo se elige explícitamente al iniciar/compilar con Vite. Modos desconocidos se rechazan. Una configuración Auth ausente/incorrecta muestra error, **nunca cambia a demo**. Los artefactos se comprobaron: no hay fixtures del negocio en `dist-auth`, ni código de verificación Auth en `dist`.

La configuración pública ya está preparada en `.env.supabase.local`, ignorado por Git. Para un checkout nuevo, y sólo si ese archivo no existe:

```sh
node supabase/scripts/configure-auth-client.mjs
```

Este comando copia únicamente la URL y clave **pública** de la instancia local; no modifica `infra/supabase/.env`. Se niega a sobrescribir configuración existente. El cliente rechaza destinos distintos de `http://127.0.0.1:54321` y claves secret/service_role. No hay variables privilegiadas `VITE_*`.

Se añadió sólo `@supabase/supabase-js` **2.118.0** fijado (Node >=22); sin otro router, ORM, gestor global o framework de pruebas. La demo conserva contenido, cálculos y rutas existentes. Marca, tokens CSS, paneles y shell se reutilizan; el formulario y estados nuevos siguen ese diseño.

## Sesiones y seguridad

`my_access()` sigue siendo la autoridad de rol/estado/ámbito. No se usa metadata, selección demo o ruta como permiso. Antes de montar contenido protegido se registra/verifica sesión y se resuelve el acceso. Inactivo, sin rol, sin sesión o con respuesta inválida queda bloqueado. Un error de red también oculta el contenido, con reintento y cierre disponibles.

Sólo se habilita el inicio correspondiente a cada perfil: `#/admin/dashboard`, `#/supervisor/dashboard`, `#/field/jornada`. Global y zonal se distinguen por el ámbito mostrado. Las rutas ajenas o de módulos todavía no implementados muestran una salida de acceso no autorizado. El modo autenticado no reutiliza dashboards con cifras ficticias; su inicio muestra el rol/ámbito efectivo y el estado del espacio de trabajo.

El controlador valida al navegar, volver al primer plano y cada 30 segundos. Una desactivación queda denegada inmediatamente en DB; la interfaz lo detecta en la siguiente validación o interacción. Respuestas tardías se descartan y listeners/timers se cancelan al desmontar, incluido StrictMode.

La actividad de puntero/teclado/scroll actualiza el plazo local y notifica al servidor, agrupando eventos. **Refresh de tokens, comprobaciones de permisos y recargas pasivas no renuevan la actividad del servidor.**

Dos migraciones nuevas y versionadas:

- `20261026164203_session_inactivity.sql`: tabla privada efímera `browser_sessions`, RLS/grants propios, registro/actividad/cierre de sesión y endurecimiento de `active_actor()` para exigir actividad vigente.
- `20261026165049_session_claims_privilege.sql`: corrección del permiso técnico invoker de claims detectado por el test real de `start_session`; no se editó la versión ya aplicada.

**No se modificaron las 20 políticas RLS M01 existentes ni sus migraciones.** Se añadieron dos políticas sólo para la tabla nueva, con roles técnicos sin login/BYPASSRLS. Los helpers conservan todas las comprobaciones M01 de actividad, rol, sesión del propio usuario, JWT y corte de tokens. Las RPC de sesión derivan usuario/session_id del contexto verificado, sin aceptar identidades de otros como parámetros.

En servidor se exigen menos de 24h desde la última actividad aceptada. `start_session` no renueva registros existentes ni reabre uno cerrado/caducado; `touch_session` tampoco puede revivirlo. Tras caducar se necesita una sesión Auth nueva obtenida con otro código. Aunque Auth refresque el JWT, el acceso de aplicación continúa denegado. No se cambió la configuración global de expiración de Auth ni se añadió un scheduler.

En el navegador el timer cierra al límite; si el equipo estuvo suspendido, se comprueba **antes** de aceptar nueva actividad o montar contenido al volver. Al salir se marca la sesión de aplicación terminada y se ejecuta `auth.signOut({scope:'local'})`, borrando la sesión local. Si no hay red, la interfaz se cierra igualmente y explica que no pudo confirmar revocación remota. La autorización del servidor se deniega al cumplir el plazo; el borrado físico de la sesión Auth se confirma cuando el cliente puede comunicar el cierre. No se presenta un JWT criptográficamente válido como autorización suficiente.

## Verificación y limpieza

- **59 pruebas frontend** aprobadas: las 40 anteriores más 19 de login, persistencia por recarga, timer de 24h, suspensión, actividad/no actividad, cierre offline, respuestas tardías, desactivación, contratos, claves/destinos y guardas de los cuatro perfiles.
- Build demo, build Auth y lint correctos; bundles separados comprobados.
- `supabase/tests/auth-access.mjs`: bootstrap único, código válido/consumido/inválido, sesión registrada, consultas pasivas, 24h en servidor y rechazo tras refresh, cuatro roles, inactivos, cierre y limpieza.
- Suite M01 anterior repetida y aprobada; sólo se adaptó su preparación de sesiones al nuevo registro. Conserva aislamiento, escalamiento, integridad, auditoría y protección concurrente del último global.
- Chrome real: login por código para global, zonal, supervisor y campo; persistencia por recarga, URL ajena denegada, logout, y desactivación de campo. Sin errores JavaScript. Capturas a 1440/768/390 y resultado en `docs/verificacion-auth/`.
- Revisión visual con la skill `design-taste-frontend`, sin redibujar el producto: conservados marca/tokens/shell; sin overflow ni fallos del inspector. Los avisos sobre anchura/espacio del formulario se justifican por ser un acceso de un solo campo, no un dashboard de datos; no se añadieron elementos para rellenarlo.
- `.env` Compose, imágenes, configuración y datos demo sin cambios por hashes; ninguna clave privilegiada en archivos versionables o bundles. Códigos de prueba eliminados. **Cero cuentas, perfiles y sesiones de prueba activas al finalizar.**
- npm informó dos avisos moderados heredados en tooling de Vitest; no afectan al SDK ni a dependencias de producción (`npm audit --omit=dev`: cero). No se aplicaron actualizaciones ajenas a esta tarea.

Pruebas reproducibles, sólo en la instancia local sin cuentas/territorio de negocio previos:

```sh
node supabase/scripts/migrate-local.mjs
MAPEO_AUTH_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/auth-access.mjs
MAPEO_M01_ALLOW_FIXTURES=LOCAL_DESECHABLE_AUTORIZADO node supabase/tests/run-local.mjs
npm test
npm run lint
npm run build
npm run build:auth
```

Los runners crean identidades ficticias en memoria y las limpian por IDs conocidos, incluyendo sesiones. Se niegan a usar un destino remoto o una base con cuentas previas. Una vez creado tu administrador, no los ejecutes sobre esa base: requiere un entorno desechable separado y autorizado, sin borrar al administrador para probar.

## Archivos incorporados o modificados

- `src/features/auth/`: cliente SDK único, contratos, controlador, formulario/vistas y montaje protegido; `src/components/Brand.tsx` comparte la marca existente.
- `src/main.tsx`, `src/app/App.tsx`, `src/styles.css`: selección explícita de modo, extracción de marca sin cambiar demo y reglas CSS únicamente de las pantallas nuevas.
- `vite.config.ts`, `eslint.config.js`, `.gitignore`, `.env.example`, `package.json` y lock: dos builds separados, exclusión de artefactos, configuración pública y SDK fijado.
- `supabase/scripts/operator-auth.mjs`, `configure-auth-client.mjs` y `.gitignore`: bootstrap, emisión local de códigos y archivos privados ignorados.
- Dos migraciones de sesión nuevas; `tests/auth.test.tsx`, `supabase/tests/auth-access.mjs` y adaptación de las fixtures de la suite M01.
- README y documentación de decisiones/plan/Auth; `AUTH_RESULTADOS.json` y `docs/verificacion-auth/` como evidencia sin credenciales.

## Pendiente

El propietario puede crear su primer alias con el procedimiento anterior; no se dejó una cuenta predeterminada. No se implementaron recuperación de contraseña, registro público, administración de otras cuentas desde UI, establecimientos o módulos de M02. MFA, aprovisionamiento general/operaciones idempotentes y cualquier cambio a proveedores o infraestructura requieren su tarea/autorización correspondiente. El acceso actual por código depende intencionalmente del operador local, conforme a la decisión confirmada.
