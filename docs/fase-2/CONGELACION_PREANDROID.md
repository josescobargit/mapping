# APP MAPEO · Congelación técnica pre-Android v0.2.0

Etiqueta local: **`app-mapeo-preandroid-tecnico-v0.2.0`**. Conserva M01–M07, autenticación, aprovisionamiento H02/H03, herramientas de respaldo/recuperación y documentación. Es una preparación técnica, **no autoriza pruebas Android ni piloto**. No hay remotos ni publicación.

## Versión y revisión de contenido

La base anterior `app-mapeo-prepiloto-m01-m07-v0.1.0` permanece sin cambios. Este incremento incorpora dos migraciones nuevas de aprovisionamiento (total **35 de aplicación y dos de Storage**), herramientas de operador/pruebas, respaldo lógico/restauración aislada y sus informes técnicos anteriores. No reescribe migraciones aplicadas ni cambia frontend, dependencias, infraestructura o secretos.

La revisión de candidatos comprende reglas Git, rutas/tipos, búsqueda de credenciales y comparación en memoria con secretos locales. Sólo se registran las plantillas `.env.example` vacías. Se conservan definiciones ficticias necesarias para demo/tests e informes técnicos resumidos; no cuentas/sesiones/filas, archivos de evidencia, bases, dumps ni resultados con credenciales.

Se excluyen `.env` reales, `.local/`, `backups/`, capturas/inspecciones generadas, cachés, dependencias instaladas, builds, claves privadas y temporales. Los volúmenes Docker y almacenes del navegador no forman parte de Git. Revisar las mismas exclusiones antes de futuras incorporaciones; un nombre permitido no garantiza contenido seguro.

## Consultar y recuperar el código

```sh
git rev-parse 'app-mapeo-preandroid-tecnico-v0.2.0^{commit}'
git show --stat app-mapeo-preandroid-tecnico-v0.2.0
git diff --stat app-mapeo-prepiloto-m01-m07-v0.1.0 app-mapeo-preandroid-tecnico-v0.2.0
git ls-tree -r --name-only app-mapeo-preandroid-tecnico-v0.2.0
# Elegir una carpeta nueva, vacía y existente fuera de este checkout:
git archive app-mapeo-preandroid-tecnico-v0.2.0 | tar -x -C /ruta/nueva-vacia
git fsck --full
```

La comprobación de entrega compara todos los bytes/rutas/modos del árbol del commit con una exportación aislada. La etiqueta anotada debe resolver al mismo commit que contiene las herramientas y migraciones respaldadas. El autor técnico local sigue siendo `APP MAPEO Local <app-mapeo-local@example.invalid>`, mediante opciones por comando, sin configurar una cuenta global.

## Respaldo de esta versión

`tools/recovery-local.py` referencia ahora la etiqueta v0.2.0 y exige **35/2** migraciones. Antes de capturar rechaza cualquier diferencia del árbol versionado respecto a esa etiqueta o archivo no ignorado pendiente de registrar. Los inventarios privados contrastan todos los checksums del ledger con el código.

Los procedimientos de [RESPALDO_RECUPERACION.md](RESPALDO_RECUPERACION.md) siguen vigentes: dump completo, roles/hashes de contraseña, ACL/opciones, auditoría, Auth, backend privado Storage, configuración/secretos, correo RAW y soporte Studio. Se conservan imágenes por digest y `code.bundle` de la versión; no se exportan imágenes Docker. No se regeneran secretos ni se reutilizan/eliminan volúmenes del origen.

Para conservar el checkout congelado limpio y no sobrescribir informes anteriores se añadieron actas opcionales **nuevas**, privadas y exclusivas bajo `backups/`:

```sh
python3 tools/recovery-local.py exercise --report-file backups/preandroid-v0.2.0-restauracion.json
# La primera copia restaura el origen exacto; la segunda usa datos ficticios sólo aislados.
# Para comprobar además el operador, restaurar de nuevo el respaldo del ORIGEN,
# no la copia con identidades ficticias, y tomar su ID mapeo-recovery-...:
python3 tools/recovery-local.py restore backups/recovery-ID_DEL_ORIGEN
python3 -B tools/operator-test-local.py mapeo-recovery-ID --integration --report-file backups/preandroid-v0.2.0-operador.json
python3 tools/recovery-local.py stop mapeo-recovery-ID
```

No reutilizar el nombre de un acta existente: se rechaza en vez de sobrescribirla. Todas las restauraciones usan volúmenes nuevos y red interna **sin puertos publicados**; al finalizar el ensayo quedan detenidas conservando datos. No ejecutar fixtures o altas sobre el origen. Las pruebas de aprovisionamiento usan el procedimiento operativo en la copia vacía; sólo su bootstrap inicial utiliza la excepción existente de primer global.

## Acta de verificación posterior al commit

El acta final se guarda en **`backups/preandroid-v0.2.0-verificacion.json`**, excluida de Git y protegida. Contiene el commit/etiqueta exactos, directorios de los respaldos, hashes de manifests, resultado de recuperación/exportación, pruebas del operador y comparación del origen. Leerla de forma privada y exigir `passed:true` antes de considerar completa esta entrega.

Se escribe después de crear commit/etiqueta, para no introducir una referencia circular al hash del propio commit ni modificar el árbol congelado con resultados posteriores. Los JSON históricos bajo `docs/fase-2/` son evidencia de sus fechas originales; no se sobrescriben para representar este ensayo. El manifest de cada paquete es la referencia de sus datos/SQL/imágenes/código, no sólo su nombre de directorio.

Se comprueban: SHA-256/tamaños y legibilidad de archivos; `git bundle verify`; DB completa restaurada y servicios saludables; 35/2 ledgers/checksums; datos, roles, permisos/RLS, auditoría, relaciones y objetos privados; códigos/roles/territorio/equipos mediante la herramienta de aprovisionamiento en recuperación; denegaciones de acceso y reintentos. El entorno original debe conservar datos, contenedores, montajes, instantes de arranque, configuración y secretos.

La copia del origen puede no tener usuarios u objetos. Se distingue de la muestra ficticia positiva usada para comprobar recuperación de cuentas/archivo privado. Nunca se presenta una exportación vacía como prueba de ese flujo con contenido.

## Protección y límites

Paquetes nuevos en `backups/recovery-<id>/`, directorios 0700 y archivos 0600; configuración resuelta, dump, roles, correos, sesiones y artefactos de ensayo son privados. No se muestran secretos ni se incluyen en Git. No borrar ni sobrescribir copias anteriores. Los hashes no sustituyen cifrado, firma o custodia independiente.

La versión Git recupera sólo los archivos registrados. Los datos PostgreSQL/Auth/Storage se recuperan desde los paquetes privados; los borradores offline nunca enviados no están en esos respaldos. La copia local todavía necesita protección/copia independiente fuera del Mac y política de retención antes de datos reales. Una etiqueta Git y un respaldo en el mismo disco no protegen frente a pérdida del equipo.

La validación se limita a reconstrucción y comprobación técnica local. No se abrió red LAN/internet, no se instaló un servicio, no se configuró Android y no se inició el piloto.
