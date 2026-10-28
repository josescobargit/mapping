# Decisión propuesta para el aislamiento local

> **Transición aprobada y ejecutada el 26-10-2026.** Este documento conserva la investigación previa. Implementación, pruebas y reversión en [ENTORNO_COMPOSE](ENTORNO_COMPOSE.md); no se aplicó M01.

**26-10-2026. Investigación y recomendación; sin cambios de versiones, Docker o servicios.** Se reutiliza la evidencia de [EXPOSICION_PUERTOS.md](EXPOSICION_PUERTOS.md); no se repitió su prueba de redes/publicaciones.

## Conclusión concreta

No se identificó una versión estable de Supabase CLI que resuelva la publicación explícita por IP con el flujo actual. La [publicación estable más reciente](https://github.com/supabase/cli/releases/latest) consultada es **2.122.0**, del 23-10-2026: coincide con la instalada. Sus notas no anuncian una corrección de binding. El [listado de versiones](https://github.com/supabase/cli/releases) incluye **3.0.0-next.23**, pero es una prerelease, no evidencia de una solución compatible y estable. No se recomienda actualizar, degradar ni adoptar una beta para intentar resolverlo sin una corrección documentada.

La [referencia oficial de `supabase start`](https://supabase.com/docs/reference/cli/supabase-start) sólo ofrece exclusiones y omitir healthchecks; el flag global `--network-id` selecciona red, sin fijar una IP explícita por publicación. La [referencia de configuración](https://supabase.com/docs/guides/local-development/cli/config) tampoco documenta ese ajuste. `site_url`, `studio.api_url`, `SUPABASE_SERVICES_HOSTNAME` y los hosts internos de los contenedores no equivalen al `HostIp` publicado por Docker. La receta de red ya evaluada en el diagnóstico no constituye una solución en este Mac.

**Recomendación:** aprobar una transición pequeña a **Docker Compose oficial con publicaciones de host explícitas en `127.0.0.1`**, dentro del repositorio. No añadir otro runtime, proxy o capa de interceptación de Docker. Conservar la CLI fijada para tareas de esquema que sean compatibles con una URL de DB local; dejar de usar `supabase start/stop/status` para administrar el stack una vez migrado. No ejecutar ambas orquestaciones a la vez.

La [guía oficial de self-hosting](https://supabase.com/docs/guides/self-hosting/docker) admite Docker Desktop en macOS y retirar servicios no necesarios. La selección y configuración de correo local requiere una adaptación explícita: no asumir que la distribución self-hosted incorpora el mismo Mailpit/configuración de la CLI.

## Comparación

| Criterio | CLI actual / posible versión futura | Compose oficial adaptado al proyecto |
| --- | --- | --- |
| Seguridad de publicación | Flujo actual no cumple; ninguna actualización estable correctora identificada | `host_ip: 127.0.0.1` declarativo por puerto; verificar configuración combinada, Docker y escucha real tras arrancar |
| Compatibilidad frontend | React/Vite intactos | React/Vite intactos; conservar direcciones locales; no cambiar adaptadores ni integrar Auth todavía |
| Compatibilidad operativa | Mantiene comandos/config.toml y gestión automática | Cambia arranque, estado, logs, variables y gestión de migraciones; revisar explícitamente |
| Mantenimiento | Menos configuración propia, pero sin solución disponible a este bloqueo | Mantener referencia upstream fijada, overrides pequeños, secretos locales e historial de actualizaciones; mayor responsabilidad propia |
| Complejidad | Baja cuando runtime/CLI cumplen; aquí no basta la configuración soportada | Moderada inicial; evitar scripts de recreación manual o forks de binarios |
| Riesgo de migración | Actualizar a ciegas puede cambiar imágenes sin corregir el problema | Divergencia de imágenes, esquema Auth, gateway, secretos y volúmenes; nueva instancia vacía y reversión al stack preservado |

Docker documenta [`host_ip` en Compose](https://docs.docker.com/reference/compose-file/services/#ports). El Compose oficial **no restringe por sí solo** sus publicaciones: hay que modificar/sustituir la lista de puertos efectiva. Añadir un override que concatene una segunda lista puede dejar la publicación anterior abierta; revisar `docker compose config` y usar sustitución de lista compatible con la versión de Compose elegida.

El [Compose upstream consultado](https://github.com/supabase/supabase/blob/master/docker/docker-compose.yml) ya usa **Envoy** como gateway predeterminado y contiene un conjunto de imágenes distinto del stack local con Kong. No copiar `master` como si fuera equivalente a la CLI ni trasladar en bruto sus volúmenes. Elegir una release oficial identificada y revisar las diferencias antes de escribir la configuración final. Escuchar en `0.0.0.0` **dentro** de un contenedor puede ser necesario; el criterio de seguridad es que el puerto publicado en el host sea exclusivamente `127.0.0.1`.

El [runtime nativo](https://supabase.com/docs/guides/local-development/docker-and-native-runtimes) sigue documentado como experimental. Puede ser una evaluación futura, pero añadiría otro ciclo de vida y no acredita compatibilidad del stack actual. Tampoco se adopta un cambio global de Docker o runtime como solución específica de este repositorio.

## Siguiente intervención, sujeta a aprobación

1. Fijar release/commit oficial, imágenes ARM64 y PostgreSQL 17 compatible con M01; comparar gateway y configuración administrada. Preparar diff revisable, configuración de desarrollo y secretos aleatorios fuera de Git.
2. Mantener sólo PostgreSQL, Auth, API/gateway, Studio/metadata, Storage local y correo capturado. Ningún envío externo, usuario o tabla APP MAPEO durante esa transición.
3. Publicar únicamente API `127.0.0.1:54321`, DB `127.0.0.1:54322`, Studio `127.0.0.1:54323`, correo `127.0.0.1:54324`. Auth/REST/Storage/metadata sólo en la red interna; si se publica SMTP para pruebas, también loopback explícito. No usar `network_mode: host`.
4. Detener la CLI de forma normal conservando su estado, sin `--no-backup`. Arrancar la nueva instancia vacía con volúmenes diferentes; no reutilizar el directorio de datos de PostgreSQL existente. La instancia previa no se elimina.
5. Aceptación: configuración efectiva sin wildcard ni publicaciones duplicadas; `docker inspect` y `lsof` sólo loopback; SQL y healthchecks correctos, Auth/API/Studio/Storage/correo accesibles desde el Mac; 40 pruebas frontend; ninguna tabla/cuenta APP MAPEO nueva.
6. Si falla: detener Compose sin borrar volúmenes, conservar evidencia y volver al stack anterior sólo dejando explícita su limitación de exposición. No afirmar que esa reversión resuelve el aislamiento.

Actualizar después contra una release fijada y revisar diferencias. La [guía oficial de actualizaciones](https://supabase.com/docs/guides/self-hosting/updating) ofrece comparación de tres versiones y revisión previa; sus respaldos de configuración no sustituyen un respaldo de PostgreSQL/Storage. No se ejecutaron scripts upstream ni instalaciones.

**Aprobación necesaria:** cambiar la orquestación local y arrancar la instancia alternativa. Esta entrega sólo prepara M01 e investiga la infraestructura; no autoriza ni aplica la transición. M01 no se ejecutará mientras siga pendiente el aislamiento.
