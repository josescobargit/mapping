# Diagnóstico de publicación de puertos

> **Diagnóstico histórico, resuelto mediante transición a Compose el 26-10-2026.** La limitación descrita sigue siendo cierta para el entorno CLI conservado; el nuevo stack usa publicaciones explícitas a loopback. Ver [ENTORNO_COMPOSE](ENTORNO_COMPOSE.md) y [evidencia final](VERIFICACION_COMPOSE.json).

Verificado el 26 de octubre de 2026. Supabase CLI **2.122.0**, Docker Desktop **4.80.0**, motor **29.6.1**, macOS ARM64.

## Resultado

**La restricción a loopback continúa pendiente.** No se encontró un ajuste soportado y fiable del proyecto que conserve la gestión actual mediante `supabase start` con estas versiones. No se modificaron servicios, configuraciones globales, firewall, dependencias ni código de la aplicación.

La CLI solicita publicaciones con `HostIp` vacío. Docker Desktop las materializa en `0.0.0.0` y `::`. `site_url` de Auth y las direcciones mostradas por `supabase status` no controlan las interfaces de publicación. `supabase start --help` no ofrece una opción para fijar la IP de host; `--network-id` selecciona una red, pero no establece explícitamente la IP de cada publicación.

## Evidencia reproducida

Se creó una red de diagnóstico temporal con `com.docker.network.bridge.host_binding_ipv4=127.0.0.1` y dos contenedores desechables, reutilizando la imagen Mailpit ya disponible. Se comparó publicar el puerto interno 8025 sin IP y con IP explícita. No se reinició ni recreó el stack de APP MAPEO.

| Prueba aislada | `HostConfig.PortBindings` | `NetworkSettings.Ports` | Escucha del host (`lsof`) |
| --- | --- | --- | --- |
| Valor predeterminado de la red; `--publish 8025` | `HostIp` vacío | `0.0.0.0:53657` y `[::]:53657` | `*:53657` |
| IP explícita; `--publish 127.0.0.1::8025` | `HostIp=127.0.0.1` | `127.0.0.1:53658` | `127.0.0.1:53658` |

Los números de puerto anteriores fueron asignados dinámicamente. La inspección de la red confirmó que la opción de loopback estaba aplicada; aun así, no restringió la primera publicación en este entorno. Ambos contenedores y la red temporal se eliminaron al terminar. No quedaron recursos de diagnóstico.

La [guía oficial de Supabase](https://supabase.com/docs/guides/local-development) propone precisamente la opción de red y `--network-id`. Aquí se comprobó que no logra el objetivo. Existe además un [reporte en el repositorio de la CLI](https://github.com/supabase/cli/issues/1397) sobre ese comportamiento en Docker Desktop para Mac. La conclusión se basa en las inspecciones locales, no en un intento de conexión desde otro equipo.

## Estado conservado y comprobaciones

| Puerto | Componente publicado | Interfaces finales |
| --- | --- | --- |
| 54321 | Kong / API, Auth y Storage | `0.0.0.0` y `::` |
| 54322 | PostgreSQL | `0.0.0.0` y `::` |
| 54323 | Studio | `0.0.0.0` y `::` |
| 54324 | Correo Mailpit | `0.0.0.0` y `::` |

`docker inspect` confirma esas publicaciones y `lsof -nP -iTCP:54321-54324 -sTCP:LISTEN` confirma escuchas `*` del proceso de Docker. Los demás componentes no publican puertos de host. No se afirma que los puertos estén aislados de interfaces externas.

- Ocho contenedores en ejecución; siete con salud Docker `healthy`. PostgREST no define healthcheck Docker y respondió HTTP 200.
- Desde `127.0.0.1`: Auth `/auth/v1/health`, API `/rest/v1/`, Storage `/storage/v1/status`, Studio y Mailpit respondieron **HTTP 200**. Las claves locales necesarias se usaron únicamente en memoria.
- PostgreSQL respondió consultas SQL de lectura: **0** tablas en `public`, **0** usuarios en `auth.users`, **0** políticas RLS en `public` y **0** buckets.
- Frontend: `npm test`, **40/40 pruebas aprobadas**. Sin modificaciones de frontend, pruebas, package/lock o configuración Supabase.
- No se crearon tablas, usuarios, migraciones ni políticas de APP MAPEO. El stack original se dejó funcionando.

## Opciones y recomendación

1. **Conservar la CLI:** esperar o evaluar una versión de CLI con publicación explícita por IP, o una combinación de runtime/versiones que supere la prueba anterior. Ninguna corrección queda garantizada por actualizar solamente. Un cambio de runtime o de valores predeterminados globales necesita una revisión y autorización separadas; no se aplicó.
2. **Orquestación declarativa del proyecto:** preparar una propuesta basada en el [Docker Compose oficial de Supabase](https://supabase.com/docs/guides/self-hosting/docker), con versiones fijadas y cada puerto publicado con `host_ip: 127.0.0.1` (o sintaxis `127.0.0.1:puerto_host:puerto_contenedor`). [Docker documenta la publicación explícita a loopback](https://docs.docker.com/engine/network/port-publishing/). La prueba aislada confirma que el mecanismo funciona en este Mac. Cambiar de la CLI a Compose requiere revisar ciclo de vida, configuración de servicios, credenciales locales y volúmenes; no es un reemplazo directo de `config.toml` ni se ha validado todavía el stack completo con esa alternativa.

**Recomendación:** si la prioridad es limitar el cambio al proyecto sin depender de valores globales, aprobar primero el diseño de esa transición a Compose y su plan de verificación/reversión. Mantener el bloqueo de implementación de datos de aplicación hasta resolver la exposición. No se aplicó la transición en esta tarea porque excede un ajuste compatible del stack actual y su continuidad todavía necesita validación.

No se recomiendan parches al binario/`node_modules`, recrear manualmente contenedores gestionados por la CLI, proxies que dejen las publicaciones originales abiertas ni cambios de firewall como sustituto de una publicación correcta. El [runtime nativo de Supabase](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) es experimental y no se adoptó como solución de compatibilidad.
