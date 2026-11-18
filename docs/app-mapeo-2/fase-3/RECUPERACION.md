# Respaldo y recuperación comprobados

## Alcance y prueba ejecutada

Se respaldó exclusivamente Fase 3 y se restauró en otra VM/motor Docker, con claves JWT, contraseñas de servicios, proyecto y volúmenes nuevos. No se copiaron bases, usuarios ni secretos de Fase 1.1 o Fase 2. Las cuentas de Fase 3 sí se conservaron mediante su respaldo: ese es el propósito de la recuperación.

Origen privado: `.local/l3-20261109/source`; destino privado: `.local/l3-20261109/restore`. Base de origen `postgres`; destino nuevo `mapeo_recovery`, creado desde `template0`. La base bootstrap vacía del destino se conservó. El origen nunca se detuvo ni recibió escrituras del proceso de respaldo/restauración.

Artefactos privados del ensayo: `.local/l3-20261109/backups/20261110T005439Z/`. Incluyen `database.dump` (pg_dump custom), `objects.tar`, roles técnicos sin contraseñas, hashes de tablas y manifiesto. No se publican: contienen Auth, hashes de contraseña, tokens de sesión y evidencias privadas ficticias. Permisos restringidos; no incluirlos en Git.

Resultados: **99 tablas idénticas por SHA-256 de filas ordenadas**, propietarios y banderas RLS equivalentes, políticas equivalentes y **11 archivos privados con bytes idénticos**. Luego se comprobaron contraseñas e identificadores de los cuatro perfiles ficticios iniciales, alcance de oficina, denegaciones 42501 a campo, seis catálogos, historial, fotos y rechazo de JWT firmados por la clave del origen. Una captura desde el destino muestra la foto privada restaurada. Evidencia: `recovery-result.json`, `recovery-functional.json` y logs adjuntos al informe.

Las pruebas posteriores pueden agregar registros ficticios al origen. El destino acredita el **corte del respaldo**, no una réplica continua del estado más reciente. Los borradores/Blobs que no salieron del teléfono no están en un respaldo del servidor.

## Procedimiento reproducible desde un destino vacío

1. Preparar otra VM con disco y claves propias, sin montajes escribibles de laboratorios anteriores. Usar las imágenes fijadas por digest en `infra/supabase/images.lock.json`.
2. Generar secretos nuevos con `control.py create` únicamente si el estado no existe, y arrancar sus cinco servicios. No reutilizar `lab.json`, contraseñas PostgreSQL/JWT ni volúmenes anteriores. El helper verifica motor, socket, proyecto, origen y propósito antes de operar.
3. Mantener el origen sin escrituras durante el corte: pausar pruebas y actividad del usuario de ese laboratorio. El script compara tablas del origen antes y después para detectar cambios concurrentes. No parar bases anteriores.
4. Ejecutar desde el worktree de Fase 3:

   ```sh
   python3 tools/pilot-lab/recovery.py
   ```

   El destino debe tener cero cuentas Auth, ninguna aplicación `private`, ningún rol técnico `mapeo_*` y no contener `mapeo_recovery`. Un destino ya recuperado se rechaza; no hay `--force`, `DROP DATABASE`, `down -v` ni `prune`.

5. El script guarda un dump consistente y un archivo de objetos. Lee roles técnicos `mapeo_*`, exige NOLOGIN/NOSUPERUSER/NOBYPASSRLS y copia membresías, sin copiar contraseñas de roles de servicio. Restaura propietarios y permisos con el superusuario **del destino desechable**; la aplicación no recibe esa credencial.
6. Crea una base nueva y ejecuta `pg_restore --exit-on-error`. Compara todas las tablas y políticas antes de vincular servicios. Si difieren, detenerse y conservar diagnósticos; no afirmar recuperación.
7. Con Auth/REST/Storage detenidos únicamente en el destino, copia objetos a su volumen etiquetado. Verifica ausencia de archivos existentes. El backend de archivos incluye tenant y bucket global en dos componentes del camino: se sustituyen solo esos prefijos por los del destino. Los nombres lógicos de bucket/objeto, UUID, versiones y bytes se conservan. No extraer archivos fuera del volumen ni admitir enlaces o `..`.
8. Verifica SHA-256 de cada archivo. Reasigna únicamente las marcas internas del laboratorio y hace caducar las sesiones restauradas: las cuentas y hashes bcrypt permanecen, pero los usuarios deben iniciar sesiones nuevas. Este ajuste intencional ocurre **después** de la comparación de integridad. Cambia las conexiones de los servicios al nuevo `mapeo_recovery` con sus propias contraseñas, y vuelve a arrancarlos.
9. Ejecutar verificación funcional y compilación específica del destino:

   ```sh
   MAPEO_PILOT_TARGET=restore node tools/pilot-lab/verify-recovery.mjs
   MAPEO_PILOT_TARGET=restore npm run pilot:build
   MAPEO_PILOT_TARGET=restore node tools/pilot-lab/serve.mjs
   ```

   Si el gateway ya está activo no iniciar otro. El destino usa `127.0.0.1:5232` y HTTPS loopback 5444 con CA propia. La interfaz se compila con su anon key nueva; no copiar el bundle del origen con sus claves. Auth/REST/Storage del destino usan 55641/55642/55643 y PostgreSQL/Mailpit 55644/55645, todos loopback.

## Interrupción y reanudación ensayada

El primer paso de objetos se detuvo porque Storage había creado una **carpeta vacía** de tenant durante su arranque. La base ya estaba correctamente restaurada. Se corrigió el guard para exigir ausencia de **archivos**, aceptando carpetas vacías, y se reanudó únicamente ese paso:

```sh
python3 tools/pilot-lab/recovery.py --resume-objects /Users/joseescobar/Documents/NEXXT/.local/l3-20261109/backups/20261110T005439Z
```

La reanudación compara primero la base destino con los hashes guardados y no repite `pg_restore`. No sobrescribe archivos existentes. Conserva el respaldo y el error inicial. **Este comando ya no corresponde al destino final activo**: tras completar la vinculación, el guard lo rechaza. Un nuevo ensayo necesita otro destino vacío con identidad/puertos/runtime propios, conservando este como evidencia; no borrar el laboratorio para volver a ejecutar la demostración.

Si falla la integridad de base o hay archivos parcialmente escritos, no desactivar los guards. Preparar otro destino vacío y restaurar desde el respaldo verificado. Documentar qué ocurrió, conservar el destino parcial y repetir comprobaciones. No restaurar sobre RC2, Fase 1.1, Fase 2 ni un ambiente operativo.

## Límites y custodia

El respaldo de base no incluye los bytes de Storage: conservar dump y archivo de objetos como un conjunto. La CA, secretos del entorno y bóveda cifrada de cuentas de prueba tienen custodia separada y no se publican. El procedimiento evita clonar credenciales de servicios; tras recuperar, renovar sesiones y compilar para la nueva configuración.

La prueba verifica este tamaño local y estas versiones fijadas. Faltan ensayos de volumen, tiempos/RPO/RTO medidos y recuperación con dispositivos físicos y pendientes no sincronizados. No hay réplica, backup programado, despliegue ni aprobación de piloto/producción implícitos.
