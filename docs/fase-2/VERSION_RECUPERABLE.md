# Versión inicial recuperable de APP MAPEO

Etiqueta local: **`app-mapeo-prepiloto-m01-m07-v0.1.0`**. Contiene el código actual M01–M07, autenticación y documentación, incluida la auditoría. «Prepiloto» identifica preparación: **no autoriza iniciar un piloto con participantes reales**. No hay repositorio remoto ni publicación.

## Consultar y recuperar

Desde la raíz del repositorio:

```sh
# Identificador completo, contenido y etiqueta anotada:
git rev-parse 'app-mapeo-prepiloto-m01-m07-v0.1.0^{commit}'
git show --stat app-mapeo-prepiloto-m01-m07-v0.1.0
git ls-tree -r --name-only app-mapeo-prepiloto-m01-m07-v0.1.0

# Exportar sin alterar este checkout ni arrancar servicios:
# Elegir una carpeta NUEVA, vacía y fuera del proyecto.
git archive app-mapeo-prepiloto-m01-m07-v0.1.0 | tar -x -C /ruta/nueva-vacia
```

La carpeta de destino debe existir y estar vacía antes de exportar; no usar la carpeta de trabajo ni sobrescribir datos. La exportación recupera bytes, rutas y modos registrados; no incluye `.git`. Para recuperar también el historial, conservar una copia privada del repositorio completo o un `git bundle` creado mediante procedimiento posterior autorizado. Una etiqueta sólo en este disco no protege frente a pérdida del Mac.

La verificación de esta entrega compara todos los blobs/modos del commit con el checkout y con una exportación aislada, comprueba el objeto de commit/etiqueta y la integridad Git. No ejecuta la aplicación, pruebas con fixtures, migraciones ni restauraciones de bases de datos.

No había identidad Git configurada. El commit y la etiqueta usan una identidad técnica explícita **APP MAPEO Local `<app-mapeo-local@example.invalid>`**, sólo mediante opciones `git -c` de esos comandos; no se configura una cuenta ni se cambia configuración global.

## Qué contiene

- `src/`: aplicación, demo independiente y módulos autenticados.
- `supabase/migrations/`: las 33 migraciones de aplicación; `supabase/storage/`: las dos de políticas Storage. Los borradores históricos en `docs/fase-2/m01/` son antecedentes, no migraciones a ejecutar.
- `supabase/scripts/`, `supabase/tests/`, `tests/` y `tools/`: herramientas, pruebas y generador del shell PWA.
- `infra/`: recetas de infraestructura, scripts y versiones/digests fijados; **no su instancia ni sus secretos**.
- `docs/`: requisitos, entregas, documentación M01–M07, auditoría e informes JSON de resultados/esquema. Estos informes son evidencia técnica resumida, no un volcado de filas/usuarios de pruebas.
- Configuración del proyecto, `package.json`, `package-lock.json` y plantillas `.env.example` sin valores de credenciales.

La demo y los tests necesitan definiciones ficticias incluidas en su código fuente; se conservan como parte del programa, **sin registrar bases, cuentas, sesiones o archivos generados al ejecutar las pruebas**. No se ejecutaron fixtures para crear esta versión.

## Qué queda fuera y requiere conservación separada

- `.env`/`.env.*` reales, claves, contraseñas, códigos del operador en `supabase/.local/` y credenciales locales. Las exclusiones se reforzaron en `.gitignore`; las plantillas vacías son la excepción deliberada.
- PostgreSQL, usuarios/sesiones Auth, auditoría y datos persistidos; bucket/objetos de Storage; volúmenes Docker Compose y del stack CLI anterior. Los volúmenes nombrados viven fuera del árbol Git. Los SQL de inicialización bajo `infra/supabase/upstream/volumes/` son código, no copias de esos volúmenes.
- IndexedDB, borradores/colas offline, sessionStorage y CacheStorage del navegador; no están dentro del repositorio ni se recuperan con la etiqueta.
- Fotografías, firmas, anexos, capturas e inspecciones generadas: `docs/verificacion*/`, `.taste-skill/` y directorios de evidencia/datos/respaldos locales. No se borraron esos archivos.
- `node_modules/`, `dist/`, `dist-auth/`, logs, temporales, cachés CLI y `.tsbuildinfo`. Las dependencias se reconstruyen posteriormente desde el lockfile; las imágenes se obtienen según sus versiones/digests. No se descargaron ni instalaron en esta tarea.

**Git no es un respaldo de PostgreSQL, Auth ni Storage.** Recuperar el código o aplicar SQL sobre un entorno vacío no restaura visitas, identidades, archivos ni permisos de una base perdida. Se necesita un respaldo privado y una restauración integral ensayada, con custodia separada de secretos y datos, según los bloqueadores de `AUDITORIA_PREPILOTO.md`. No generar secretos nuevos para intentar abrir volúmenes existentes.

Las exclusiones por nombre no detectan automáticamente datos personales dentro de un archivo permitido. Antes de cada commit futuro revisar `git status`, `git diff --cached` y nuevos archivos. No usar `git add -f` con material excluido ni pegar secretos en documentación. Esta revisión no autoriza subir el repositorio a ningún servicio.
