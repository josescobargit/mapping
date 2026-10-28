# APP MAPEO · Autenticación propuesta

> **Acceso local implementado:** por decisión explícita se mantiene Compose intacto y se usan códigos de un solo uso generados localmente. Persistencia por pestaña y cierre de autorización tras 24h de inactividad. [Implementación y bootstrap](ACCESO_LOCAL.md). Esta decisión sustituye el ingreso por contraseña propuesto abajo para esta etapa local; recuperación y despliegue siguen pendientes.

> **M01 aplicado:** autorización DB, corte de tokens, sesión vigente y RPC globales ya verificados. No hay pantallas, login/recuperación ni aprovisionamiento Auth del producto integrados. Ver [M01_IMPLEMENTACION](M01_IMPLEMENTACION.md) para el estado ejecutado; este diseño describe también trabajo posterior.

**PROPUESTO — requiere aprobación e implementación posterior.** No hay cuentas, contraseñas, sesiones o endpoints nuevos en esta entrega.

## 1. Identidad y rol de aplicación

Supabase Auth conserva las identidades y los mecanismos de contraseña. `profiles.id` referencia la PK de `auth.users`; el correo de acceso no se duplica en el perfil. Rol, activación y ámbito residen en `private.user_access`, modificable únicamente por operaciones administrativas auditadas. `user_metadata`, fragmentos de URL y formularios de cliente no asignan privilegios.

No hay registro público: se debe deshabilitar en la configuración de Auth, no sólo ocultar `signUp` en la interfaz. Ingreso anónimo y proveedores sociales no aprobados permanecen deshabilitados. Se propone acceso por correo y contraseña para usuarios invitados por un administrador global. Los códigos de recuperación/invitación son emitidos por Auth, nunca credenciales fijas. La política concreta de contraseña y MFA está pendiente en D06; recomendación: MFA para administración antes de operación real, validado en servidor, no sólo mostrando un campo en la UI.

## 2. Inicio y cierre de sesión

1. Validar formato de entrada sin registrar contraseña; invocar Auth `signInWithPassword` por HTTPS fuera de localhost.
2. Ante credenciales inválidas, mensaje genérico; respetar límites de frecuencia y no revelar si existe una cuenta.
3. Con sesión recibida, consultar `my_access()`. Usuario activo con permisos → inicio según rol; perfil ausente/en aprovisionamiento/inactivo → bloquear negocio y mostrar estado recuperable.
4. Las rutas privadas no se montan hasta resolver sesión y acceso. Una ruta incompatible redirige al inicio del rol real o muestra acceso denegado. No se «cambia de perfil» en una sesión real.
5. Cerrar sesión del dispositivo con alcance explícito local; ofrecer cierre global sólo como acción distinta y probada. Limpiar estado, consultas, borradores sensibles y almacenamiento de sesión aunque falle la red, explicando si la invalidación remota no pudo confirmarse.

Un JWT ya emitido puede seguir siendo válido criptográficamente después de salir. Para negar reutilización de sesiones revocadas se propone que el helper privado de acceso compruebe también la existencia de su `session_id` en `auth.sessions`; este chequeo no expone ni modifica ese esquema. La presencia de esa fila no sustituye controles de expiración/inactividad. [Sesiones](https://supabase.com/docs/guides/auth/sessions), [cierre de sesión](https://supabase.com/docs/guides/auth/signout).

## 3. Creación de cuentas por administrador

El navegador envía una solicitud autenticada a una función administrativa de servidor. El servidor verifica JWT y vuelve a consultar rol, actividad y ámbito del solicitante; no acepta un booleano `isAdmin` enviado por cliente. Sólo el administrador global podrá crear identidades y cambiar autorizaciones en el alcance inicial propuesto.

Se validan rol destino, zonas, relaciones y que no se elimine el último administrador global activo. Las operaciones que pueden reducir ese conjunto se serializan con un bloqueo común dentro de DB; un conteo previo sin bloqueo no basta frente a dos desactivaciones concurrentes. No se permite conceder permisos mayores que los del actor. El bootstrap del primer administrador es una operación de mantenimiento explícita, con identidad elegida por el propietario, credencial de servidor fuera del repositorio y auditoría. Ningún seed contiene un administrador con contraseña fija.

Auth Admin y PostgreSQL no comparten una transacción. Se propone `private.identity_operations` como registro durable e idempotente:

1. Registrar solicitud e idempotency key; comprobar autorización de nuevo en cada reintento.
2. Invitar mediante Auth Admin desde servidor y recuperar el UUID. Si se crea un perfil automáticamente, será mínimo, **sin acceso activo**.
3. Configurar perfil, rol y ámbitos dentro de una transacción auditada; activar sólo cuando la identidad y la configuración sean coherentes.
4. Registrar resultado y estado de envío. Si falla un paso, el usuario queda sin acceso; reanudar la misma operación, sin identidades duplicadas ni borrar usuarios a ciegas.
5. Mostrar al administrador los estados pendiente/completado/fallido. No presentar «invitación enviada» si el proveedor no lo confirma. Un fallo de correo no debe elevar privilegios.

La API administrativa de invitación está documentada por Supabase; su uso queda reservado al servidor y a un entorno autorizado. [inviteUserByEmail](https://supabase.com/docs/reference/javascript/auth-admin-inviteuserbyemail), [administración de usuarios](https://supabase.com/docs/guides/auth/managing-user-data).

## 4. Invitación y recuperación sin conflicto con `#/…`

La app actual utiliza el fragmento de URL como router. Los flujos de autenticación que entregan credenciales en ese mismo fragmento pueden competir con `parseRoute()`. No se propone cambiar toda la navegación ni dar por resuelto el callback.

**Recomendación D05:** para la primera integración, plantillas de correo con código OTP y un enlace fijo a una pantalla pública sin tokens en URL. El usuario introduce correo y código; la aplicación verifica el tipo permitido de operación con Auth (`invite` o `recovery`, validado contra la versión de SDK elegida) y permite definir la contraseña mediante `updateUser`. La plantilla puede incluir el OTP proporcionado por Auth. Esto permite abrir el correo en otro dispositivo y evita que un lector de enlaces consuma automáticamente el código. No se habilita como método adicional de ingreso libre para crear cuentas.

Recuperación: `resetPasswordForEmail` → respuesta genérica → correo de recuperación → validación del código de un solo uso → nueva contraseña → limpieza del flujo → reautenticación y resolución de acceso. Código vencido, incorrecto, reutilizado o tipo incorrecto no permite actualizar la contraseña; se ofrece solicitar otro, con límites de intentos. No enviar ni guardar códigos en logs, auditoría o métricas.

**Alternativa si se aprueban enlaces:** callback dedicado que procese Auth antes del router, allowlist de destinos, limpieza inmediata de parámetros y pruebas de flujo entre pestañas/dispositivos. PKCE exige diseñar la conservación del verificador y no debe suponerse compatible con cualquier invitación o cambio de dispositivo. No mezclar implementaciones implícita/PKCE automáticamente. Esta alternativa requiere resolver D05 antes de codificarla.

Las capacidades citadas son de Supabase; el diseño del flujo y las pruebas específicas de APP MAPEO son una propuesta aún no comprobada en un proyecto. [Plantillas y OTP](https://supabase.com/docs/guides/auth/auth-email-templates), [verifyOtp](https://supabase.com/docs/reference/javascript/auth-verifyotp), [recuperación](https://supabase.com/docs/guides/auth/passwords).

## 5. Sesiones en dispositivos personales y corporativos

Recomendación inicial pendiente de aprobación: almacenamiento de sesión por pestaña (`sessionStorage` mediante adaptador del SDK), sin «recordarme» por defecto. Conserva recarga en la misma pestaña, pero no garantiza permanencia tras cerrar navegador ni sincronización entre pestañas. No se presenta como cifrado seguro: scripts del mismo origen pueden leerlo. No guardar contraseña ni copiar tokens a un estado global persistido.

Cerrar pestaña no garantiza revocación en servidor; en un dispositivo perdido se requiere bloqueo administrativo. Medidas complementarias: HTTPS, CSP ajustada, sin scripts remotos innecesarios, prevención de XSS, respuestas sensibles sin caché persistente y limpieza al cambiar de usuario. No se propone instalar MDM ni exigir permisos del dispositivo no contemplados.

Expiración JWT, inactividad, duración máxima y número de sesiones deben aprobarse y probarse. Los controles administrados avanzados de sesión dependen del plan y no se presupuestan aquí. Un timeout de UI no equivale a revocación del servidor. [Controles de sesión](https://supabase.com/docs/guides/auth/sessions).

## 6. Desactivación, cambios de rol y recuperación administrativa

1. Transacción de DB: poner acceso inactivo, avanzar `tokens_valid_after`, registrar actor/motivo y auditar. Todas las nuevas consultas de negocio quedan denegadas por `active_actor` aunque el JWT no haya caducado.
2. En servidor, bloquear nuevos ingresos/renovaciones mediante las operaciones admitidas por Auth Admin; verificar el comportamiento de la versión elegida. No editar `auth.users` o `auth.sessions` directamente. Registrar y reintentar una operación Auth fallida manteniendo el bloqueo de negocio.
3. El cliente elimina datos al recibir denegación o revalidar acceso. No se puede retirar información ya vista, copiada o descargada de un teléfono.
4. Reactivación exige autorización y sesión nueva emitida después del corte. No reutilizar tokens anteriores; comparar el `iat` con el corte del servidor usando unidades y redondeo consistentes, con prueba del límite de un segundo.
5. Cambio de rol/zonas/equipo se refleja desde DB, no esperando una actualización de claims. Para cambios de privilegio se invalida también la sesión anterior según el mismo procedimiento.

El método de bloqueo/revocación de Auth se validará con su API soportada en desarrollo; no se promete una API administrativa de «cerrar todas las sesiones por UUID» sin probarla. [Admin updateUserById](https://supabase.com/docs/reference/javascript/auth-admin-updateuserbyid).

## 7. Casos de aceptación futuros

Ingreso válido/erróneo, cuenta inexistente, invitación pendiente, perfil ausente, desactivado con JWT vigente, cambio de rol durante sesión, reactivación con token viejo, red caída, refresh concurrente, listener duplicado, cierre local/global, recuperación en otro dispositivo, código vencido/reutilizado, redirect no permitido, cierre de pestaña y acceso manual a rutas de otro rol. Probar también aprovisionamiento interrumpido en cada paso.

No hay pruebas Auth ejecutadas en esta entrega porque no hay Auth conectado. Las pruebas actuales del frontend no acreditan autenticación ni RLS.
