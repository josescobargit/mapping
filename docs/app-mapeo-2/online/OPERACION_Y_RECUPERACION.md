# Operación, respaldo y reversión del piloto online

Aplicación: https://app-mapeo-2-piloto.jose-escobar-d54.workers.dev. Worker independiente `app-mapeo-2-piloto`; proyecto Supabase nuevo `pscextlnnehrzrzycijy`, región us-west-2. No usar los proyectos anteriores `lasizyfwmtnsvqxzobbw` ni `tbbedmacirfjhrazvsyf`, ni el sitio Pages `mapping`.

## Acceso y primer administrador

La primera cuenta ficticia se creó mediante Supabase Auth Admin y se activó por mantenimiento SQL con verificación de proyecto, migraciones e inexistencia de otro administrador. No existe un endpoint público de bootstrap. El UUID se conserva en `private.pilot_accounts` y `private.user_access`; no se insertan contraseñas ni hashes mediante SQL.

Desde el worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-online-pilot`, el propietario puede consultar su cuenta de ensayo en una terminal interactiva local:

```sh
node tools/cloud/credentials.mjs admin
```

Perfiles de pruebas: `admin`, `supervisor`, `fieldA`, `fieldB`; los tests pueden agregar una cuenta `ui`. El helper rechaza redirección. No publicar ni capturar su salida. La aplicación seguirá funcionando cuando se cierre el Mac; este helper solo sirve para entregar las credenciales de ensayo custodiadas por el propietario.

Para un primer administrador en **otro proyecto vacío**, preparar configuración y clave del nuevo proyecto en un entorno seguro, adaptar los guards al nuevo identificador y ejecutar `tools/cloud/bootstrap.mjs`. El helper rechaza adoptar cuentas existentes. Ejecutar el SQL generado exclusivamente en el editor SQL del proyecto recién creado; comprobar el resultado `admin / ready`. Después, usar Administración → Usuarios para las demás cuentas. No repetir bootstrap como mecanismo ordinario de recuperación.

Administración puede crear cuentas, restablecer contraseña, suspender y rehabilitar. No se exige cambio inicial. Mi cuenta verifica contraseña actual y cierra sesiones anteriores. Si se pierde el único administrador, el propietario de Supabase debe efectuar recuperación controlada mediante Auth Admin y mantenimiento de invalidación de sesiones; conservar UUID y auditoría. Nunca habilitar un reset anónimo ni compartir la clave de servicio con un usuario de campo.

## Configuración y secretos

`tools/cloud/prepare.mjs` compila `pilot-cloud` y genera la configuración del Worker en el runtime privado `.local/online-pilot-20261110/deploy/`. El frontend recibe solo la clave publicable y el origen del Worker. La clave privilegiada queda en el secreto `SUPABASE_SERVICE_KEY` de Cloudflare. No incluir bóvedas, claves, configuración privada, dumps ni sesiones en Git o capturas.

Las cuentas, claves, discos y fotos de Fase 3 no se trasladaron al piloto. La clave del proyecto cloud se transfirió cifrada y se custodia localmente en una bóveda AES-GCM; las contraseñas ficticias están en otra bóveda cifrada. La autorización OAuth de Wrangler se guarda separada en el runtime privado. El propietario puede revocarla desde Cloudflare al finalizar; revocarla no apaga el Worker ya publicado.

El alta pública y el ingreso anónimo están deshabilitados en Supabase. Auth por correo está habilitado para su mecanismo de contraseña; la aplicación resuelve aliases privados `mapeo.invalid` y gestiona recuperación por administración. El email no es un canal de recuperación operativo en este piloto.

## Punto de recuperación previo al desarrollo

Se creó y verificó el archivo privado:

`/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/phase3-source-recovery.tar.gz`

SHA-256: `907462983eb6f91afe24bae5d149a8723461c4f161f1949d07e328e613e9d65d`.

Contiene 1.384 archivos de código/documentación no ignorados de Fase 3, verificados byte por byte. `phase3-baseline.json` conserva hashes, rama y HEAD. No incluye credenciales, volúmenes o datos privados de los laboratorios. Fase 3 conserva además su respaldo validado de base/fotos y su ensayo de recuperación independiente.

Para recuperar código, verificar SHA-256 y extraer en **otro directorio vacío**; conservar la rama/worktree actual y comparar con el manifiesto. No extraer encima de main, RC2 ni los laboratorios. No confundir este archivo de código con un respaldo de la base cloud.

## Respaldo del proyecto cloud

Antes de incorporar datos operativos, definir responsable, frecuencia, retención, cifrado, ubicación y objetivos RPO/RTO. El plan gratuito no sustituye una política de respaldo. La prueba de restauración local de Fase 3 no acredita recuperación de Supabase Cloud.

1. Detener únicamente escrituras de este piloto durante el corte. No detener ni modificar los ambientes anteriores.
2. Obtener del propietario una conexión PostgreSQL de este proyecto con permisos de respaldo; usar la conexión directa o el pooler en modo sesión que muestre Connect. La contraseña se introduce de forma oculta en una terminal segura, nunca por chat ni en argumentos/archivos de código. No usar el pooler de transacciones para un dump.
3. Con una versión compatible de `pg_dump`, generar un dump consistente y privado de los esquemas de aplicación, Auth y metadatos Storage. Ejemplo de parámetros, sustituyendo los valores por los del proyecto nuevo y proporcionando el secreto mediante el entorno del proceso:

   ```sh
   pg_dump --format=custom --no-password --host=HOST_DEL_PROYECTO_NUEVO --port=PUERTO --username=USUARIO_DE_RESPALDO --dbname=postgres --file=database.dump
   ```

   Exigir TLS con verificación del certificado y nombre de servidor (`PGSSLMODE=verify-full` y CA pública correcta según Connect); no usar `sslmode=disable` ni deshabilitar la validación. Registrar versión del servidor/cliente y permisos. No usar `--no-owner` sin planificar propietarios, roles técnicos y RLS de la restauración. Las credenciales de servicios del destino deben ser nuevas; no restaurar passwords de roles de plataforma sobre otro entorno administrado.
4. Descargar por Storage Admin los bytes de todos los objetos de `mapeo-commercial`, incluyendo nombres/versiones y metadatos necesarios. La copia de PostgreSQL solo conserva metadatos de Storage; no contiene las fotografías.
5. Cifrar dump y objetos como un conjunto; generar manifiesto SHA-256, conteos y fecha del corte. Proteger también el material Auth: incluye hashes de contraseñas y datos de sesión. No poner estos archivos en el informe público ni en Git.
6. Verificar que no hubo escrituras durante el corte. Los pendientes que aún estén en un teléfono no forman parte del respaldo del servidor; conservar cada dispositivo hasta comprobar sincronización.

**Estado:** procedimiento preparado. No se ha ejecutado un dump ni una restauración completa del proyecto cloud en esta entrega; requiere la conexión PostgreSQL de respaldo del propietario y otro destino vacío. No se solicitó ni se publicó la contraseña de la base. No se presenta una exportación parcial por API como respaldo completo.

La guía oficial de [backup/restore de Supabase](https://supabase.com/docs/guides/platform/migrating-within-supabase/backup-restore) detalla el tratamiento de roles, esquemas administrados y objetos personalizados de Auth/Storage; seguirla para el destino concreto. Los [respaldos de base de datos no incluyen los bytes de Storage](https://supabase.com/docs/guides/platform/backups).

## Restaurar y comprobar

Crear otro Supabase vacío con sus propias claves y capacidad autorizada; no reutilizar el piloto actual ni sus laboratorios. Revisar compatibilidad de PostgreSQL/Auth/Storage. Restaurar siguiendo el procedimiento oficial de Supabase y sus esquemas administrados, preservando UUID, propietarios, grants y RLS. Copiar las fotografías por Storage Admin y comprobar sus SHA-256 y metadatos.

Invalidar sesiones restauradas y exigir un nuevo ingreso. Configurar un Worker distinto contra el destino con sus secretos nuevos; no reutilizar el bundle con clave publicable de otro proyecto. Verificar cuentas, roles, historial, catálogos, fotos privadas, denegaciones a campo y anónimos, idempotencia y disponibilidad histórica. Documentar cualquier diferencia y los tiempos medidos. No apuntar usuarios reales a una recuperación no aceptada.

## Reversión del frontend/Worker

Conservar el identificador de versión y el manifiesto de cada publicación. Usar únicamente `app-mapeo-2-piloto` y su configuración guardada. Ante una regresión, revisar el historial y elegir una versión anterior aceptada:

```sh
XDG_CONFIG_HOME=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/cli-config npx wrangler deployments list --config /Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/deploy/wrangler.json
```

Confirmar versión, configuración, secreto y compatibilidad de migraciones antes de `wrangler rollback VERSION_ID` con esa misma configuración. La reversión del código **no** revierte filas SQL, fotografías ni migraciones, y los cambios de esquema de Durable Objects pueden limitar rollback. En esta entrega solo existe la primera familia de versiones del nuevo piloto; no inventar una versión anterior aceptada. El primer despliegue sin secreto de Auth era transitorio y no es una recuperación funcional.

Si hay un problema de datos, suspender el uso del piloto y recuperar en otro destino. No ejecutar migraciones DOWN, `DROP`, borrados de buckets, `reset`, `prune`, `down -v` ni restauraciones destructivas sobre ambientes existentes. No borrar almacenamiento del teléfono con trabajo pendiente.
