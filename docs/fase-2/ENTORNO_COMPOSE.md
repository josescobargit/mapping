# APP MAPEO · Supabase local con Docker Compose

> **Estado posterior:** M01 se aplicó y verificó después de esta transición. Infraestructura intacta; esquema actual y pruebas en [M01_IMPLEMENTACION](M01_IMPLEMENTACION.md). Los recuentos de cero tablas que siguen son evidencia histórica del arranque de infraestructura.

**Transición completada el 26-10-2026**, autorizada para infraestructura local. El nuevo stack queda en ejecución. Frontend demo intacto; M01 no aplicado. Evidencia sin secretos: [VERIFICACION_COMPOSE.json](VERIFICACION_COMPOSE.json).

## Base oficial y configuración vigente

- Release oficial [Supabase self-hosted/v0.8.3](https://github.com/supabase/supabase/releases/tag/self-hosted/v0.8.3).
- Commit inmutable: `bc27d2661edd09a5d0b8d76ce33da6d4071a756e`.
- Fuentes originales y licencia: `infra/supabase/upstream/`; SHA-256 en `upstream.lock.json`.
- Configuración adaptada: `infra/supabase/compose.yaml`, sin overrides que puedan concatenar publicaciones. Nombre de proyecto `app-mapeo-compose`.
- Todas las imágenes fijadas mediante versión **y digest**, `platform: linux/arm64`. Arquitectura comprobada en las imágenes descargadas. Inventario completo en `infra/supabase/images.lock.json`.
- Docker Desktop existente 4.80.0, Engine 29.6.1 y Compose 5.3.0; sin cambios globales ni instalaciones de herramientas. CLI 2.122.0 sigue instalada, pero no administra el stack activo.

La [distribución oficial](https://supabase.com/docs/guides/self-hosting/docker) se redujo a los servicios necesarios. Se usan Envoy y sus reglas oficiales; sólo se retiraron los clusters/rutas hacia Realtime y Functions. Se deshabilitó transformación de imágenes en Storage y se retiró imgproxy. Sin Analytics, Vector, pooler o Functions ejecutándose. Mailpit se añadió para captura SMTP local; no hay proveedor de correo externo.

El bootstrap oficial de PostgreSQL incluye esquemas, roles, funciones y migraciones **administradas por Supabase**, incluidos los prerrequisitos de `roles.sql`. No son tablas, usuarios Auth, RLS o migraciones de APP MAPEO. No se montan scripts del proyecto ni el lote M01 en los directorios de inicialización. PostgREST expone sólo `public`.

## Servicios y direcciones

Todos los siguientes contenedores terminaron **healthy**:

| Servicio | Imagen fijada por versión, además de digest | Acceso de host |
| --- | --- | --- |
| PostgreSQL | `supabase/postgres:17.6.1.136` (servidor 17.6) | `127.0.0.1:54322` |
| Auth | `supabase/gotrue:v2.197.0` | Mediante gateway |
| REST | `postgrest/postgrest:v14.18` | Mediante gateway |
| Metadata | `supabase/postgres-meta:v0.100.0` | Interno |
| Studio | `supabase/studio:2026.10.12-sha-3699278` | [Studio local](http://127.0.0.1:54323) |
| Gateway API | `envoyproxy/envoy:v1.39.1` | `http://127.0.0.1:54321` |
| Storage | `supabase/storage-api:v1.81.0` | Mediante gateway; backend `file` |
| Correo capturado | `axllent/mailpit:v1.31.3` | [Mailpit local](http://127.0.0.1:54324) |

SMTP escucha en `mail:1025` **sólo dentro de la red Docker**; no se publica un quinto puerto. Los puertos internos que las imágenes declaran con `EXPOSE` no son publicaciones de host. No hay `network_mode: host`, publicaciones IPv6, `0.0.0.0` o wildcard en el host. Las escuchas internas `0.0.0.0` de Auth/Studio son necesarias para el tráfico entre contenedores y no cambian el binding de host.

## Operación habitual

Desde `/Users/joseescobar/Documents/NEXXT`, con Docker Desktop operativo:

```sh
npm run supabase:start
npm run supabase:status
npm run supabase:logs -- auth
npm run supabase:stop
```

`start` usa `up -d --wait`, con espera de salud; no ejecuta seeds ni M01. `stop` detiene sin eliminar contenedores o volúmenes. `status` muestra estado/puertos; `logs -- servicio` limita la consulta al componente elegido. No publicar logs sin revisar posibles datos sensibles.

El frontend se inicia por separado con `npm run dev`. La vista previa temporal utilizada para comprobar Vite se detuvo al finalizar esta tarea; Supabase permanece activo.

No ejecutar los antiguos comandos CLI de arranque a la vez que Compose. Tampoco `docker compose down -v`, `docker volume prune`, `supabase db reset`, `supabase stop --no-backup` ni scripts upstream de reset. No se aplicó M01 ni se cambió `supabase/config.toml`.

## Secretos y datos locales

`infra/supabase/.env` contiene contraseñas/secretos CSPRNG nuevos, JWT API derivados de un secreto nuevo y configuración únicamente local. No se reutilizaron claves de ejemplo ni las del entorno CLI. Archivo `0600`, excluido de Git por reglas verificadas; `.env.example` sólo contiene nombres sin secretos.

El generador `python3 infra/supabase/generate-env.py` sirve para una instalación **nueva** y se niega a sobrescribir `.env`. No regenerar secretos contra una DB existente; la rotación necesita actualizar de forma coordinada los componentes. Las claves API legacy generadas vencen al año: planificar revisión/rotación antes. No se introdujo un SDK, clave ni conexión en React.

Conservar `.env` en una copia privada junto con los respaldos; perderla impide usar las mismas contraseñas con los volúmenes conservados. La contraseña de acceso al dashboard del gateway está en ese archivo, sin publicarla aquí. Studio directo y PostgreSQL son herramientas locales de mantenimiento: loopback limita la red, pero no protege de otros procesos del Mac o del propietario de Docker. RLS/Auth de APP MAPEO siguen pendientes.

Volúmenes activos, todos nuevos e independientes de la CLI:

- `app-mapeo-compose_db-data-v1` y `app-mapeo-compose_db-config-v1`.
- `app-mapeo-compose_storage-data`.
- `app-mapeo-compose_mail-data`.
- `app-mapeo-compose_studio-snippets` y `app-mapeo-compose_studio-functions` (directorio de soporte de Studio, no runtime Functions).

También se conservan `app-mapeo-compose_db-data` y `app-mapeo-compose_db-config`, procedentes del primer intento de inicialización, sin datos APP MAPEO. No se reutilizaron tras el fallo ni se eliminaron. No forman parte de la instancia activa.

## Verificación realizada

1. **Configuración efectiva:** `docker compose --env-file infra/supabase/.env -f infra/supabase/compose.yaml config --format json`, consumida en memoria sin imprimir sus secretos. Exactamente cuatro publicaciones, sin duplicados, todas con `host_ip: 127.0.0.1`. Imágenes ARM64 y volúmenes nuevos comprobados.
2. **Docker real:** `docker inspect` confirmó `HostConfig.PortBindings` y `NetworkSettings.Ports` exclusivamente en `127.0.0.1` para 54321–54324. Ningún otro servicio de este stack publica puertos.
3. **Escucha del host:** `lsof -nP -iTCP:54321-54324 -sTCP:LISTEN` mostró cuatro escuchas IPv4 de Docker, todas `127.0.0.1:puerto`; ninguna `*`, `0.0.0.0` o `[::]`. No se utilizó un fallo de conexión externa como criterio de aislamiento.
4. **HTTP:** Auth health, OpenAPI administrativo, Storage status/listado vacío de buckets, Studio, listado vacío de tablas públicas a través de Studio/metadata y Mailpit respondieron **200** desde loopback. OpenAPI con clave anónima devolvió **403**, denegación esperada de la regla oficial `rest-v1-openapi-protected`; no se debilitó esa regla para obtener un 200. Claves usadas en memoria, sin imprimirlas.
5. **PostgreSQL:** consultas reales SQL de lectura correctas; versión 17.6. Tablas `public`: **0**; usuarios `auth.users`: **0**; buckets: **0**; políticas en `public`: **0**; esquema M01 `private`: ausente.
6. **Correo:** se envió un mensaje ficticio `@app-mapeo.invalid` mediante SMTP de Mailpit en la red local y se comprobó su captura por API/UI. No salió correo externo ni se creó una cuenta. El mensaje de prueba se conserva identificado como prueba de infraestructura.
7. **Regresión:** `npm run build`, `npm run lint` y `npm test` correctos, **40/40**. Vite inició en `127.0.0.1:5173` y sirvió HTML/entrada React con **HTTP 200**. Hashes de `src/`, pruebas, lockfile, configuración CLI y propuesta M01 sin cambios.
8. **Operación:** parada normal de CLI con `backup:true`; volúmenes antiguos existentes. Inicio normal de Compose repetido tras las correcciones, con ocho servicios healthy. No se ensayó una reversión que reabriera los puertos wildcard.

## Incidencias resueltas durante la transición

- Al recortar la inicialización se omitió el prerrequisito oficial que crea `supabase_functions_admin`, requerido por `roles.sql`. Se restauró **el script oficial de la misma release** (`98-webhooks.sql`) y se inicializó en otros volúmenes vacíos. Sin crear roles manualmente en la DB ni tocar datos anteriores.
- El formateo inicial de la plantilla Envoy perdió las comillas de valores opcionales vacíos y produjo un error de validación RBAC. Se conservaron explícitamente las comillas y se reinició sólo el gateway. No se eliminaron controles de acceso. El comando final de inicio y las comprobaciones posteriores terminaron correctamente.

## Revertir sin eliminar datos

La CLI anterior se detuvo con `./node_modules/.bin/supabase stop`, sin `--no-backup`. Su inventario está en `infra/supabase/previous-stack.json`. Siguen presentes **`supabase_db_app-mapeo-local` y `supabase_storage_app-mapeo-local`**, junto a `supabase/config.toml` y artefactos locales normales de la CLI. La CLI recrea sus contenedores al arrancar; conservar el entorno significa preservar ese estado y volúmenes, no mantener dos stacks simultáneos escuchando.

Si se decide volver al anterior:

```sh
# 1. Detener Compose; conserva todos sus contenedores y volúmenes.
npm run supabase:stop

# 2. Comprobar que siguen los dos volúmenes antiguos.
docker volume inspect supabase_db_app-mapeo-local supabase_storage_app-mapeo-local

# 3. Arrancar la CLI fijada, con su configuración original.
./node_modules/.bin/supabase start --exclude realtime,imgproxy,edge-runtime,logflare,vector,supavisor
./node_modules/.bin/supabase status
```

`status` CLI puede imprimir claves: usarlo sólo localmente. Esta reversión **recupera también la limitación de puertos del stack CLI**; no conserva el aislamiento conseguido por Compose. Requiere una decisión consciente de recuperación, no se recomienda para incorporar usuarios/datos. Los scripts npm seguirán apuntando a Compose; para detener la CLI usar su binario directamente.

Para retornar posteriormente a Compose:

```sh
./node_modules/.bin/supabase stop
npm run supabase:start
```

No se copian volúmenes ni se sincronizan datos entre entornos. Cada uno reanuda su propio estado; no regenerar `.env` ni borrar ninguno. Si en el futuro hubiera datos distintos, la reversión de servicios no los fusionaría: habría que revisar una migración de datos por separado.

## Actualizaciones y siguiente paso

No cambiar tags/digests automáticamente. Elegir release oficial, comparar con `upstream.lock.json`, revisar cambios administrados de Auth/Storage/PostgreSQL y la adaptación de gateway, respaldar datos/configuración/secretos y repetir las comprobaciones anteriores. La distribución elegida trae PostgreSQL 17.6, diferente de 17.11 del entorno CLI: no se degradó ningún volumen existente ni se reutilizó su data directory.

El siguiente paso de APP MAPEO es revisar y autorizar **la aplicación de M01 y sus fixtures sintéticos** sobre el entorno local elegido. No forman parte de esta autorización de infraestructura y no se ejecutaron.
