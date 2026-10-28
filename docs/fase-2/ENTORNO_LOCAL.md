# APP MAPEO · Entorno Supabase local

> **Registro histórico del entorno CLI.** Desde la transición del 26-10-2026, los scripts npm operan Compose y la exposición está resuelta en el nuevo stack. El anterior queda detenido y conservado para reversión. Consultar [ENTORNO_COMPOSE](ENTORNO_COMPOSE.md) para la operación vigente.

Verificado el **26 de octubre de 2026**, America/Guayaquil. Preparación de infraestructura local autorizada; sin implementar el modelo ni autenticación de APP MAPEO.

## Herramientas y recursos

| Herramienta | Resultado |
| --- | --- |
| Equipo | MacBook Air Apple M5, ARM64, 16 GB RAM |
| Sistema | macOS 26.5.2 |
| Node / npm existentes | 26.1.0 / 11.13.0 |
| Docker Desktop existente | 4.80.0; motor y cliente 29.6.1 |
| Recursos informados por Docker | 10 CPU virtuales, aproximadamente 8 GiB asignados; configuración existente, no modificada |
| Supabase CLI instalada | **2.122.0**, dependencia de desarrollo exacta en package/lock |
| PostgreSQL del stack | **17.11**, arquitectura aarch64 |

Docker y Node se reutilizaron; no se instalaron runtimes alternativos, Homebrew, Bun global, PostgreSQL del host ni el SDK frontend de Supabase. La CLI incorpora sus propios componentes de ejecución. Docker/CLI generan sus artefactos normales de soporte y caché fuera de Git; no se modificaron configuraciones de Codex, firewall ni seguridad del equipo.

## Configuración creada

`supabase/config.toml` se generó sólo después de comprobar que la carpeta no existía; no se usó `--force` ni se sobrescribió configuración previa.

- Identificador local: `app-mapeo-local`.
- Migraciones de aplicación deshabilitadas: `db.migrations.enabled = false`.
- Seeds de aplicación deshabilitados: `db.seed.enabled = false`, `sql_paths = []`.
- API, Auth, Studio, Storage y correo local habilitados.
- Realtime, Edge Runtime, Analytics y Storage Vector deshabilitados; pooler ya deshabilitado.
- Inicio excluye `realtime,imgproxy,edge-runtime,logflare,vector,supavisor`.
- URL base reservada de Auth: `http://127.0.0.1:5173`; sin redirects adicionales. No se conectó el frontend.
- Registro público/por correo deshabilitado; ingreso anónimo ya deshabilitado. No se configuraron flujos, plantillas ni cuentas de aplicación.
- Studio sin clave de IA externa. Correo capturado por Mailpit local; Storage con backend `file`, sin buckets creados.

No hay archivos `.sql` de aplicación. La inicialización interna de Supabase sí crea sus esquemas y roles técnicos administrados; eso es parte de levantar la plataforma y no una migración del modelo APP MAPEO.

## Uso reproducible

Desde `/Users/joseescobar/Documents/NEXXT`, con Docker Desktop operativo:

```sh
npm run supabase:start
npm run supabase:status
npm run supabase:stop
```

`start` utiliza la CLI fijada localmente y las exclusiones anteriores. El primer arranque descarga imágenes oficiales. `stop` conserva datos/volúmenes: no utilizar `--no-backup` ni comandos de reset para esta preparación. No se usó `supabase login`, `link`, `db push`, `db reset` ni ningún proyecto remoto.

`status` puede mostrar claves locales de desarrollo; no copiar su salida a documentación, capturas, Git o mensajes. No se ha generado un `.env` con credenciales ni modificado `.env.example`. `supabase/.gitignore` excluye artefactos temporales generados por la CLI.

## Direcciones

| Servicio | Dirección |
| --- | --- |
| Studio | `http://127.0.0.1:54323` |
| API | `http://127.0.0.1:54321` |
| PostgreSQL publicado | `127.0.0.1:54322` |
| Mailpit | `http://127.0.0.1:54324` |

**Publicación de puertos:** Docker muestra los puertos 54321–54324 en `0.0.0.0` y `::`, aunque las direcciones de uso anteriores sean locales. No se afirma que estén restringidos a loopback ni protegidos frente a otros equipos de una red. Se probó una opción de bridge exclusiva del proyecto; no modificó esa publicación y fue retirada, incluyendo su red temporal. Se mantuvo la configuración estándar sin cambios globales. Resolver la política de exposición antes de incorporar cuentas/datos de aplicación, especialmente fuera de un entorno de desarrollo controlado.

El [diagnóstico específico de exposición](EXPOSICION_PUERTOS.md) registra la comparación entre publicaciones implícitas y explícitas, las interfaces verificadas y las alternativas pendientes de aprobación. La restricción a loopback sigue sin resolverse con el flujo actual de la CLI.

## Servicios verificados

| Contenedor, sufijo común `_app-mapeo-local` | Imagen/version | Verificación |
| --- | --- | --- |
| `supabase_db` | `postgres:17.11.0.006` | Docker healthy; `pg_isready` acepta conexiones; consultas SQL de lectura correctas; puerto TCP 54322 accesible desde el Mac |
| `supabase_auth` | `gotrue:v2.197.0` | Docker healthy; HTTP 200 en `/auth/v1/health` |
| `supabase_rest` | `postgrest:v16.5` | Running, sin healthcheck Docker propio; HTTP 200 en `/rest/v1/` |
| `supabase_kong` | `kong:2.8.1` | Docker healthy; API accesible por puerto 54321 |
| `supabase_studio` | `studio:2026.10.19-sha-b375769` | Docker healthy; HTTP 200; Table Editor abre en navegador sin tablas públicas |
| `supabase_pg_meta` | `postgres-meta:v0.100.0` | Docker healthy; soporte de metadata para Studio |
| `supabase_storage` | `storage-api:v1.84.19` | Docker healthy; HTTP 200 en `/storage/v1/status`; backend local `file` |
| `supabase_inbucket` | `mailpit:v1.31.3` | Docker healthy; HTTP 200 en puerto 54324. El nombre de contenedor conserva `inbucket`, la imagen es Mailpit |

Son seis capacidades solicitadas en ocho contenedores: Kong, PostgREST y postgres-meta son componentes de API/soporte, no módulos de aplicación adicionales. No están corriendo Realtime, Functions/Edge Runtime, imgproxy, Analytics, Vector o pooler de este proyecto.

Las comprobaciones HTTP de Auth/API/Storage emplearon la clave pública local en memoria, sin imprimirla ni persistirla. Se comprobó la salud del servicio, no los flujos de login, recuperación, subida de fotos o permisos de APP MAPEO.

## Verificaciones del alcance

Consultas de lectura contra PostgreSQL al terminar:

| Recuento | Resultado |
| --- | --- |
| Tablas en `public` | **0** |
| Filas en `auth.users` | **0** |
| Buckets en `storage.buckets` | **0** |
| Políticas RLS en `public` | **0** |
| Archivos SQL de aplicación en `supabase/` | **0** |

Regresión del frontend: `npm run build`, `npm run lint` y `npm test` correctos; **40/40 pruebas**. Vite inicia en `127.0.0.1:5173`, HTTP 200, y la vista `#/supervisor/mapa` carga en el navegador con los mismos datos demo. Se comprobaron hashes para confirmar que `src/`, pruebas, configuración frontend y documentación previa no se alteraron. La vista previa Vite se utilizó temporalmente para verificar; el stack Supabase se deja iniciado.

## Problemas encontrados

1. Lanzamiento por nombre desde el sandbox no encontró Docker. La apertura de Docker Desktop se completó y el motor quedó operativo; no hubo que aceptar permisos del sistema o cambiar seguridad.
2. El sandbox no podía acceder al socket ni permitir a la CLI crear su directorio de soporte. Se ejecutaron esos comandos con el permiso de ejecución correspondiente, sin cambiar permisos de archivos, configuración de Codex o firewall.
3. Primer inicio requirió descargar imágenes oficiales; se esperó al arranque y se validó salud, sin `--ignore-health-check`.
4. La opción de red local probada no restringió los puertos como se esperaba; se retiró sin modificar globalmente Docker. La exposición estándar queda documentada como limitación, no como problema resuelto.

## Archivos y siguiente paso

Modificados: `package.json` (CLI fija y tres scripts) y `package-lock.json`. Creados: `supabase/config.toml`, `supabase/.gitignore` y este registro. El README incorpora acceso a estas instrucciones. No cambió ninguna pantalla ni lógica de aplicación.

Siguiente incremento recomendado: redactar el lote **M01** de identidad/territorio/auditoría y sus pruebas RLS para revisión, conforme a los seis documentos de diseño. No aplicarlo, crear usuarios, reactivar migraciones o conectar el frontend sin una nueva autorización. La política de publicación de puertos también debe quedar resuelta antes de introducir datos o cuentas de aplicación.
