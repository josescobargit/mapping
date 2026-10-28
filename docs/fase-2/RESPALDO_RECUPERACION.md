# APP MAPEO · Respaldo integral y recuperación local verificada

> **Versión posterior:** la congelación `app-mapeo-preandroid-tecnico-v0.2.0` incorpora aprovisionamiento y **35 migraciones de aplicación / dos de Storage**. La herramienta actual referencia esa etiqueta y permite `--report-file backups/ACTA_NUEVA.json` para no sobrescribir esta evidencia histórica. Ver [CONGELACION_PREANDROID.md](CONGELACION_PREANDROID.md) y su acta privada final. Los paquetes, 33 migraciones y resultados que se describen abajo corresponden al ensayo anterior y se conservan intactos.

Fecha: 28-10-2026. Alcance: PostgreSQL, Auth, auditoría, Storage privado y configuración del Compose existente. Sin Android, despliegue, M08, cuentas reales ni cambios del entorno original.

## 1. Resultado y alcance de la comprobación

**Se comprobó una restauración integral local**, no sólo una exportación. Se realizaron dos recuperaciones con PostgreSQL y los ocho servicios del stack saludables, redes Docker internas, cero puertos publicados y volúmenes nuevos. La base destino se llama `mapeo_recovered`; la original sigue siendo `postgres`. Es una diferencia técnica deliberada para restaurar en una base vacía sin borrar ni sobrescribir la base del bootstrap oficial.

1. **Copia exacta del origen:** el origen tenía cero cuentas Auth, visitas y objetos Storage. Se exportó su estado real y se restauró su esquema, roles, datos de instalación, auditoría, permisos y migraciones; se compararon las 86 tablas ordinarias, secuencias y DDL/ACL.
2. **Ensayo con contenido:** sólo en esa primera recuperación se crearon cinco identidades ficticias (global, zonal, supervisor y dos trabajadores en zonas distintas), territorio/equipo, PDV, asignación, formulario, visita finalizada, reporte y una imagen PNG sintética privada. Se respaldó esa copia y se restauró en una segunda instancia independiente. Se probaron ingreso Auth, relaciones y permisos efectivos por API, incluida descarga privada y denegaciones.

Resultado detallado, identificadores de las copias, conteos y verificaciones: [RESPALDO_RESULTADOS.json](RESPALDO_RESULTADOS.json). Los datos originales se compararon antes/después y permanecieron iguales. Los contenedores, configuración y montajes originales también se comprobaron iguales. No se usaron los runners de fixtures ni limpieza de la aplicación sobre el origen.

Los ensayos quedaron **detenidos**, conservando contenedores/volúmenes para inspección. No son una instancia de piloto y sus cuentas ficticias no se introdujeron en el origen. No hubo etapa funcional bloqueada al concluir la restauración lógica. La alternativa física mediante replicación se descartó sin modificar seguridad (§8).

## 2. Inventario del respaldo

| Componente | Artefacto privado / alcance |
| --- | --- |
| DB completa de aplicación | `postgres.dump`, formato custom de `pg_dump` 17.6, sin filtrar esquemas: tablas/datos/funciones, Auth, perfiles/relaciones, auditoría, estados de Storage, extensiones incluidas por el dump, constraints, índices, triggers, políticas RLS, grants, propietarios y secuencias. No es una copia de archivos PGDATA. |
| Roles del clúster | `roles.sql`, `pg_dumpall --roles-only`, incluidos atributos, membresías y hashes de contraseña necesarios para las conexiones de servicios. **Es secreto.** No se muestran ni se almacenan en Git. |
| Configuración de DB | `database-settings.json`, inventario de ACL/propietario y opciones por DB/rol; `db-config.tar` del volumen de configuración personalizado. La restauración aplica las opciones y ACL a la DB nueva. |
| Objetos Storage | `storage-data.tar`, copia del backend `file`, más metadatos SQL del dump y `storage-objects.json` con tamaño, identidad, carácter privado y SHA-256 del contenido recuperable por API. Las reservas/evidencias de aplicación mantienen sus relaciones originales. |
| Configuración de servicios | `config/infra/`, con Compose, gateway, fuentes de bootstrap, versiones/digests y `.env` original privado; configuración pública local del frontend en `config/frontend.env`. `compose-source.json` contiene la configuración resuelta, **también con secretos**. |
| Versiones del software | `code.bundle` con la etiqueta Git y su commit; `manifest.json` incluye imagen/digest/ID de cada servicio, versión de código, origen y hashes/tamaños de archivos. `recovery-tools/` conserva las herramientas exactas del ensayo con checksum. |
| Correspondencia SQL | `database-inventory.json`: filas y SHA-256 por tabla, secuencias, roles/ACL y ambos ledgers de migraciones. Comprueba cada checksum contra las fuentes del proyecto. |
| Material local de Studio | `studio-snippets.tar`, `studio-functions.tar`. Son directorios de soporte, no un servicio Edge Functions habilitado. Pueden contener consultas sensibles: permanecen privados. |
| Correo capturado | `mail-export.json`, exportación RAW de los mensajes presentes mediante lectura de API; no se copia SQLite en caliente. Se reproduce por SMTP **sólo en el Mailpit aislado** y se comprueba el número recuperado. IDs/flags/fechas de recepción de Mailpit pueden cambiar; se conserva el RAW original en el respaldo. No es estado autoritativo de Auth. |

No se respaldan logs de contenedores, procesos en memoria, estadísticas PostgreSQL, artefactos transitorios CLI, volúmenes de intentos antiguos no activos, `node_modules`, builds, ni IndexedDB/sessionStorage/CacheStorage de los teléfonos. **Un borrador que nunca llegó al servidor no está en este respaldo.** Los volúmenes CLI antiguos y los originales Compose se conservaron intactos y no son destinos de restauración.

## 3. Herramientas y protección

- `tools/recovery-local.py`: captura, integridad, restauración aislada, ensayo y parada sólo de proyectos `mapeo-recovery-*`.
- `tools/recovery-probe.mjs`: sonda ejecutada en el Node ya existente del contenedor Storage; lee objetos/correo y, únicamente en copias aisladas, crea y verifica la muestra ficticia mediante Auth/API/Storage.
- Sin dependencias nuevas. Se reutilizan Python del Mac, Git, Docker y las utilidades PostgreSQL/Node de las imágenes fijadas ya presentes. `--pull=never` impide descargas silenciosas.

Todos los modos de la herramienta, incluidos `verify`, `restore` y `stop`, rechazan overrides Docker y exigen contexto por socket Unix antes de enviar información a contenedores. Se verificó sin conexiones que un override se rechaza y que `stop` no permite el proyecto original.

Los respaldos están en **`backups/recovery-<id>/`** dentro del proyecto, ignorados por Git. Directorios nuevos 0700, archivos privados 0600. Los archivos de operación, configuración resuelta y diagnósticos del ensayo están en **`supabase/.local/mapeo-recovery-<id>/`**, también ignorados y privados. Ningún secreto se imprime en terminal; stderr potencialmente sensible se guarda sólo en archivos privados de diagnóstico.

La ubicación exacta de los dos respaldos usados en la verificación final figura en el JSON de resultados. Intentos incompletos anteriores se conservaron; un directorio **sin manifest válido no es un respaldo utilizable**. No se borraron archivos o volúmenes para resolver fallos.

Paquetes finales de esta entrega:

- **Origen real del entorno actual:** `backups/recovery-0ebf2c706d37/`.
- **Muestra ficticia, sólo para comprobar recuperación:** `backups/recovery-232da762ef33/`. No usarla como datos iniciales de un piloto.

Esta protección por permisos **no es cifrado del respaldo** ni defensa frente al administrador del Mac. La copia está en el mismo disco que el proyecto: todavía no protege contra pérdida del equipo/disco. Antes de datos reales debe acordarse conservación, cifrado y copia privada fuera de ese dispositivo, sin enviar secretos/datos a un servicio no autorizado.

## 4. Procedimiento reproducible de respaldo

Desde la raíz del checkout M01–M07, con el Compose original saludable:

```sh
python3 tools/recovery-local.py backup
```

El procedimiento:

1. Comprueba contexto Docker local por socket Unix, proyecto/servicios saludables, loopback, imágenes y checksums de migraciones. No admite `DOCKER_HOST`/`DOCKER_CONTEXT` alternativos. La versión actual comprueba que todo el árbol versionado coincide con la etiqueta y no hay archivos no ignorados pendientes de registrar.
2. Crea un directorio de respaldo **nuevo**, privado, sin sobrescribir copias anteriores. Captura configuración, bundle Git y versiones de las herramientas.
3. Obtiene locks transitorios `SHARE` sobre tablas ordinarias no internas de PostgreSQL, con espera máxima de adquisición de cinco segundos. Lecturas continúan; escrituras de aplicación/Auth/Storage pueden esperar mientras se hace la copia. No cambia roles, credenciales, `pg_hba.conf` ni datos. Se necesita una ventana de mantenimiento coordinada; no ejecutar inadvertidamente durante actividad real. Si no obtiene locks, falla en lugar de producir una copia supuestamente coherente.
4. Con las escrituras retenidas, captura inventario, dump, roles, configuración personalizada, backend Storage y soporte Studio mediante montajes **sólo lectura** de los volúmenes de origen. Los metadatos y archivos Storage se capturan en esa misma ventana de ausencia de escrituras de aplicación. Comprueba lectura de todos los objetos listados por API y tamaños frente a metadatos. No cubre modificaciones de un administrador que escriba directamente en el filesystem eludiendo el procedimiento.
5. Repite el inventario para detectar cambios durante la captura y libera siempre la transacción de locks. No deja bloqueos permanentes ni reinicia el origen.
6. Genera manifest con SHA-256/tamaños y comprueba integridad, legibilidad TAR, tabla de contenido de `pg_restore` y `git bundle verify`. Sólo una restauración posterior acredita recuperabilidad.

No ejecutar en paralelo con cambios de esquema, rotaciones, modificaciones directas de roles/archivos o limpieza. La quiescencia protege escrituras de filas; los controles de operación y la comparación adicional siguen siendo necesarios para otros cambios administrativos.

## 5. Comprobar integridad

Sustituir el directorio por una copia concreta indicada por el respaldo:

```sh
python3 tools/recovery-local.py verify backups/recovery-<id>
```

Comprueba `manifest.sha256`, todos los archivos enumerados, sus tamaños, archivos TAR legibles, `pg_restore --list` y bundle Git. No imprimir `roles.sql`, `.env`, `compose-source.json`, inventarios privados ni correo para verificar su existencia.

Los SHA-256 detectan corrupción/cambio respecto al manifest. Un atacante con acceso de escritura puede sustituir manifest y hash juntos: no es firma ni sello de custodia independiente. Mantener un registro confiable separado y controles de acceso para los respaldos del piloto. Las huellas SHA-256 de filas se ordenan antes de agregarse para no depender del orden físico de restauración.

La comparación DDL elimina únicamente los identificadores aleatorios `\restrict/\unrestrict` de pg_dump y normaliza la asociación de operadores AND/OR en CHECKs. PostgreSQL reagrupó tres expresiones equivalentes al reparsear el dump. Se preservan precedencia, literales, operadores, objetos, propietarios, grants y políticas; no se ignoran constraints ni diferencias de permisos. Se verificó que `(a OR b) AND c` continúa siendo distinto de `a OR (b AND c)`. Los checksums **de los archivos SQL aplicados** se comparan sin ninguna normalización.

## 6. Restaurar sin tocar el origen

```sh
python3 tools/recovery-local.py restore backups/recovery-<id>
```

1. Verifica la copia antes de usarla. Aceptar sólo respaldos de origen confiable: un dump SQL puede ejecutar código con privilegios de mantenimiento.
2. Genera nombre `mapeo-recovery-<id>`, red Docker **internal** y volúmenes inéditos. Se niega a reutilizar nombres existentes. Elimina las publicaciones sólo en la configuración **nueva**; no usa overrides sobre el Compose original. Configuración original y sus secretos no se modifican.
3. Remapea mounts de configuración a la copia privada; no depende de la ruta absoluta original del checkout. Los únicos volúmenes persistentes del destino llevan el prefijo del proyecto nuevo. No comparte volúmenes originales ni publica puertos nuevos, ni siquiera loopback.
4. Extrae archivos sólo en volúmenes nuevos vacíos e inicializa la DB oficial de la imagen fijada. Crea roles ausentes y restaura atributos/membresías en ese clúster **nuevo**. Crea una DB `mapeo_recovered` desde `template0`; nunca ejecuta `DROP`, `TRUNCATE`, `--clean`, reset o `down -v`.
5. Ejecuta `pg_restore --exit-on-error`, con propietarios y ACL originales, sin ejecutar migraciones de aplicación. Restaura acceso/opciones de DB y dirige Auth/REST/Storage/metadata/Studio **de la copia** a esa DB. El `postgres` del bootstrap nuevo se conserva separado y sin datos de APP MAPEO.
6. Arranca los ocho servicios de la recuperación; exige salud, cero publicaciones, red interna y montajes independientes. Compara datos, secuencias, roles/contraseñas cifradas, DDL/RLS/grants/ACL y ambos ledgers contra el inventario. Comprueba todos los objetos privados por API y SHA-256/tamaño/identidad. Reproduce el correo capturado sólo dentro de esa red.

El modo `restore` deja la copia verificada en ejecución para inspección. Para detenerla sin eliminar nada:

```sh
python3 tools/recovery-local.py stop mapeo-recovery-<id>
```

La parada rechaza nombres ajenos a `mapeo-recovery-*`. No usar `supabase:start`, CLI, fixtures de módulos ni scripts de limpieza para manipular una recuperación. No conectar el frontend ni clientes reales a la copia: conserva las credenciales del respaldo y puede contener sesiones/datos sensibles. No activar tareas externas desde ella.

## 7. Ensayo integral con datos ficticios y evidencias

Comando ejecutado:

```sh
python3 tools/recovery-local.py exercise
```

La sonda de escritura exige proyecto de recuperación y ausencia de puertos; sus llamadas no se dirigen a `127.0.0.1:54321` del host sino al gateway **dentro de la red aislada**. No utiliza los fixtures/cleanup originales. El ejercicio detiene sus proyectos al terminar, también ante fallos; conserva archivos y volúmenes para diagnóstico.

Verificaciones efectivamente realizadas:

- Primera restauración del estado original: **86 tablas**, datos y secuencias coincidentes; propietario/ACL/opciones de DB, roles/membresías y huella de hashes de contraseña coincidentes.
- **33 migraciones de aplicación y dos de Storage**, ledgers/fechas/checksums conservados y contrastados con las fuentes.
- Ocho servicios saludables en cada restauración; red interna, cero puertos publicados y volúmenes independientes.
- Segunda restauración con **cinco cuentas ficticias**, perfiles/territorios/supervisión, una visita finalizada, reporte, eventos auditados y un objeto privado con reserva/evidencia asociada.
- Las cinco identidades pudieron autenticarse después de restaurar; roles global/zonal/supervisor/campo reconocidos. Global, zonal y supervisor autorizados pudieron consultar el expediente, y el trabajador su propia visita.
- Otro trabajador de distinta zona no pudo abrir el expediente ni descargar su evidencia. Descarga pública denegada; descarga autorizada idéntica por SHA-256 a la imagen sintética original. Archivo disponible y tamaño correspondiente a metadatos, no sólo fila SQL restaurada.
- Escalamiento de trabajador a administrador global por RPC denegado; modificación directa de perfil denegada. Se conservaron las definiciones RLS/constraints/funciones del esquema y se ejercitaron restricciones efectivas por JWT.
- Relación asignación → visita → actividad → evidencia y reporte preservada; auditoría existente coincidente antes de las operaciones de comprobación del destino.
- Comparación final del origen: datos, roles, esquema y ledgers iguales al inicio; cero cuentas/visitas/objetos introducidos. Mismos contenedores, configuración y montajes; servicios originales saludables.

Las cifras de auditoría y los IDs de las recuperaciones están en `RESPALDO_RESULTADOS.json`; los inventarios detallados son privados. No se afirma restauración de un conjunto comercial real: no existe ese conjunto en el origen y sólo se usaron identidades/archivos ficticios en ensayo. No es una repetición de las regresiones funcionales M01–M07 ni una prueba de capacidad con volumen de piloto.

La segunda copia conservó cinco cuentas, una visita, un reporte, un objeto y **521 eventos de auditoría** en total (incluye auditoría heredada del origen y la del ensayo). Sintaxis Python/Node y `npm run lint` correctos. La comparación de montajes Docker ordena por destino para no tratar como cambio el orden no significativo de su listado; también se comprobó el mismo `StartedAt` de los contenedores originales.

## 8. Compatibilidad e incidencias resueltas

- `pg_basebackup` fue rechazado porque no existe regla HBA de replicación. No se cambió `pg_hba.conf` ni se concedió un privilegio en el origen. Se sustituyó por `pg_dump` completo + roles + archivos, con restauración lógica realmente comprobada. Los intentos físicos incompletos carecen de manifest válido y no se presentan como respaldos.
- Se corrigió la importación por stdin del contenedor auxiliar, siempre sobre volúmenes nuevos vacíos. Ningún fallo provocó una importación en el origen.
- Se comprobó que la diferencia inicial de DDL se limitaba a agrupaciones booleanas equivalentes de tres CHECKs; se aplicó la comparación conservadora descrita en §5, sin editar migraciones o constraints originales.
- Un código territorial ficticio en minúsculas fue rechazado por su constraint en el ensayo; se corrigió la muestra para respetar el formato existente. La validación del modelo no fue debilitada.

Los intentos fallidos/ensayos anteriores se dejaron detenidos y sus volúmenes se conservaron. Su eliminación futura, si se desea liberar espacio, deberá inventariarse y autorizarse aparte; no ejecutar `prune` ni búsquedas amplias por prefijo para borrarlos.

## 9. Recuperación del código y requisitos operativos pendientes

Versión del código funcional respaldada:

- Etiqueta: `app-mapeo-prepiloto-m01-m07-v0.1.0`.
- Commit: `65b7952a79b80829cb271a7e167cbff90849c200`.
- Las herramientas nuevas de respaldo están incluidas por contenido/checksum en `recovery-tools/` del respaldo, además de sus fuentes actuales en `tools/`; no se creó un commit/tag nuevo en esta tarea.

En una reconstrucción del Mac/checkout, obtener el código desde `code.bundle` en una carpeta nueva, verificar su etiqueta/commit y colocar las herramientas verificadas en `tools/`. Mantener el paquete privado bajo `backups/` del checkout reconstruido, con sus protecciones; ejecutar `verify` y `restore` desde esa raíz. No restaurar secretos por regeneración contra datos existentes. No usar el nombre/proyecto/volúmenes de la instancia principal como destino de prueba.

Las imágenes Docker fijadas **no se exportaron como tar de imágenes**: el ensayo usa las imágenes ya presentes y rechaza descargarlas automáticamente. Rehacerlo en otro Mac requiere imágenes compatibles por los mismos digests, Docker/Git/Python y espacio suficiente; su obtención o restauración de caché se deberá autorizar. Este es un respaldo lógico de la base `postgres` y roles, no de todas las bases posibles ni del estado binario completo del clúster; si se añaden bases/tablespaces/extensiones con archivos externos habrá que ampliar inventario y probarlo de nuevo.

H04 queda **comprobado para recuperación integral local del alcance actual**. Antes de un piloto con datos reales siguen siendo indispensables: copia privada cifrada fuera del Mac, custodia de claves, calendario/retención, responsables, objetivos de pérdida/tiempo de recuperación y repetición periódica del ensayo con el volumen real. No se implementó un programador automático ni se comprometió RPO/RTO. El backup bloquea temporalmente escrituras: medir su ventana y acordarla con operación.

No se recuperan borradores offline nunca sincronizados, no se garantiza revocación física de archivos ya descargados y no se preservan IDs/flags internos de Mailpit al reinyectar RAW. Git sigue separado del respaldo de datos. No se inició el piloto ni se avanzó a Android/despliegue/nuevos módulos.
