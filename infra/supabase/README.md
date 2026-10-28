# Supabase local de APP MAPEO

Orquestación del proyecto basada en **Supabase self-hosted/v0.8.3**, commit
`bc27d2661edd09a5d0b8d76ce33da6d4071a756e`. Fuentes oficiales sin modificar en
`upstream/`; hashes y procedencia en `upstream.lock.json`. No se ejecutan scripts
remotos ni se consume `master` durante arranque/actualizaciones.

`compose.yaml` selecciona ocho servicios, usa volúmenes nuevos con prefijo
`app-mapeo-compose`, publica sólo cuatro puertos en IPv4 loopback y fija ARM64.
Las rutas/clusters de Realtime y Functions se retiraron de las copias en `gateway/`.
Mailpit es la única adición a la distribución oficial seleccionada, para SMTP local.
No se montan migraciones de APP MAPEO ni la propuesta M01.

Operación desde la raíz del repositorio:

```sh
npm run supabase:start
npm run supabase:stop
npm run supabase:status
npm run supabase:logs -- auth
```

`stop` conserva contenedores y volúmenes. `logs` puede contener información de
operación: revisar localmente antes de compartir. No ejecutar `down -v`, `prune`,
`reset` ni scripts de reseteo upstream sobre ninguno de los dos entornos.

Secretos: `.env` local, modo `0600`, excluido de Git. Para una instalación nueva,
`python3 infra/supabase/generate-env.py` genera una sola vez todos los secretos y
claves JWT; se niega a sobrescribir un archivo existente. No regenerar contra
volúmenes existentes: la rotación de contraseñas/claves requiere un procedimiento
separado. Conservar copia privada de `.env` junto con los respaldos locales.
Las claves API legacy generadas vencen al año; la rotación debe revisarse antes.
No hay ninguna cuenta de APP MAPEO creada por esta configuración.

La clave del dashboard del gateway está en `DASHBOARD_PASSWORD` dentro del archivo
local. No se imprime ni incorpora al frontend. Studio directo en 54323 y SMTP/DB
son herramientas de desarrollo; loopback no sustituye permisos de aplicación ni
protege frente a procesos del propio Mac o usuarios con acceso al motor Docker.

Para verificar, actualizar o volver al entorno CLI consultar
[ENTORNO_COMPOSE](../../docs/fase-2/ENTORNO_COMPOSE.md). El inventario anterior sin
secretos se conserva en `previous-stack.json`. El código y configuración de la CLI
siguen disponibles para reversión, pero los scripts npm normales ahora usan Compose.
