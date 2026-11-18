# APP MAPEO 2.0 — aceptación de preparación de Fase 3

Fecha de cierre: 10 de noviembre de 2026, Ecuador (UTC−5). Trabajo en `codex/app-mapeo-2-fase-3`, worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-3`. HEAD permanece `c7787e0ec415e6d357f1d3a8d4936f53378b618e`; los cambios están sin commit.

**Resultado: preparación funcional comprobada en dos laboratorios desechables. No aprobado para producción ni para personal de campo.** Android físico, GPS real, cámara real y aceptación operativa siguen pendientes. No se crearon usuarios reales ni se efectuaron commit, push o despliegues cloud.

## Resultado por prioridad

| Prioridad | Implementado y comprobado | Límite de aceptación |
|---|---|---|
| Autenticación | Usuario único sin distinción de mayúsculas, contraseña inicial elegida por administración, acceso inmediato sin cambio obligatorio, cambio propio y recuperación administrativa mediante Supabase Auth real. | Activado exclusivamente en `pilot-lab`; no se configura un ambiente operativo real. |
| Catálogos | Administración de productos, sabores, presentaciones, cadenas, actividades y categorías; búsqueda/paginación, habilitar/deshabilitar y JSON validado antes de importar. | Solo valores ENSAYO. No se dispone todavía de catálogos comerciales aprobados. |
| Recuperación | Dump de base y objetos privados restaurados en otra VM vacía, con claves de servicios nuevas. 99 tablas y 11 archivos verificados. | Prueba de un corte local; faltan volumen, periodicidad y RPO/RTO operativos. |
| Android | HTTPS local con CA temporal, certificado con SAN y guía completa de aceptación. | Escucha LAN apagada; CA sin instalar; ningún caso físico aprobado. |

La organización confirmada se conserva: **Administración → Usuarios / Catálogos**, y **Mi cuenta**. El mapa y dashboard de Fase 2 permanecen disponibles para administración/supervisión; campo conserva su flujo comercial, sin mapa ni visitas/fotos ajenas.

## Autenticación, permisos e identidad offline

El nombre de usuario se normaliza en servidor y tiene unicidad en PostgreSQL. El broker Node resuelve un alias privado `mapeo.invalid` y autentica mediante la API real de Supabase Auth; no sustituye Auth por una tabla de contraseñas. Las operaciones privilegiadas quedan en servidor. El alta pública, OTP, recuperación por correo y password directo del gateway están cerrados en este modo. Los otros modos conservan sus mecanismos previos.

Administración reserva un UUID, crea Auth y solo habilita la cuenta al comprobar la identidad creada. Un alta interrumpida queda pendiente e inactiva: su solicitante puede completarla con los mismos datos. No se obliga a cambiar la contraseña inicial. Mi cuenta requiere la contraseña actual, nueva y confirmación; la recuperación la realiza administración. Cambiar o restablecer conserva el UUID e invalida las sesiones anteriores. Si Auth falla tras la invalidación, la operación falla cerrada y debe reintentarse; no se promete atomicidad entre PostgreSQL y Auth.

La política aplicada es mínimo 12 caracteres y máximo 72 bytes UTF-8, evitando truncamientos de bcrypt. Auth almacena hashes; la aplicación no agrega contraseñas a tablas, auditorías ni evidencias. La bóveda de fixtures está cifrada con AES-GCM y es solo material de laboratorio, con clave local separada y permisos restrictivos. El respaldo privado de Auth contiene hashes y datos de sesión, por lo que tampoco se exporta al informe. Referencia del mecanismo: [seguridad de contraseñas de Supabase](https://supabase.com/docs/guides/auth/password-security).

Se verificaron con Auth/PostgREST reales: denegación de administración a supervisor/campo/anónimo, rechazo de sesión anterior tras cambios de contraseña, suspensión y rehabilitación sin imponer territorios RC2, y control del servidor además de navegación. El límite de intentos es 5 fallos/minuto por usuario y 20 por IP, en memoria del proceso; no es una solución distribuida validada.

La cola local sigue aislada por UUID. Una prueba de navegador conserva el mismo pendiente al cambiar contraseña, volver a ingresar y reintentar, sin entregarlo a otra cuenta y sin duplicar la visita. También se verifican pérdida de conexión, recarga offline, reconexión y respuesta perdida. La sesión es por pestaña; no se promete que una nueva pestaña abra una sesión offline, ni sincronización con la aplicación cerrada. El acceso al almacenamiento de un dispositivo desbloqueado y los efectos de Android sobre IndexedDB requieren aceptación física.

## Catálogos y conservación histórica

Se agregan cuatro migraciones de Fase 3 sobre la base heredada: 48 migraciones de aplicación y 3 de Storage presentes en ambos destinos. Las tablas nuevas de sabores/presentaciones y las referencias de producto son aditivas. Los valores observados en visitas permanecen separados de la configuración actual; editar/desactivar no reescribe la historia. Se corrigió la edición de SKU para conservar sus referencias/etiquetas heredadas cuando no se modifican expresamente.

Las seis clases tienen búsqueda y paginación por cursor. La importación admite JSON versión 1, hasta 500 filas y 500 KB; exige UUID por fila, campos permitidos, validación previa, vista previa, fuente y confirmación del operador. La transacción completa se acepta o se revierte; repetir el mismo identificador/carga no duplica datos y reutilizarlo con contenido distinto se rechaza. Hay una plantilla pública vacía. La casilla expresa aprobación del operador; no certifica la procedencia del archivo. No se importaron catálogos reales.

## Recuperación ejecutada y verificada

El origen y el destino tienen motores, discos, volúmenes, proyectos y secretos de servicios distintos. No se copió información de laboratorios anteriores. Se respaldó `postgres` del origen y se creó `mapeo_recovery` desde `template0` en el destino; la base bootstrap vacía se conserva.

| Comprobación del corte | Resultado |
|---|---|
| Tablas public/private/auth/storage | 99 con SHA-256 de filas ordenadas idéntico antes de ajustes intencionales del destino |
| Políticas, propietarios y banderas RLS | Equivalentes |
| Archivos privados de Storage | 11, SHA-256 idéntico |
| Cuentas del respaldo | 8; cuatro perfiles iniciales comprobados mediante contraseña real y mismo UUID |
| Datos comerciales del corte | 33 farmacias, 74 visitas, 38 revisiones, 11 fotos |
| Acceso a fotos | Administración, supervisión y dueño autorizados; campo ajeno y anónimo denegados |
| Aislamiento | JWT del origen rechazado por la clave nueva del destino |
| Interfaz restaurada | Mapa, historial y foto privada cargados desde el destino |
| Origen durante backup/restauración | Tablas antes/después sin cambios por el proceso |

Después de comparar integridad se invalidaron deliberadamente las sesiones recuperadas y se adaptaron únicamente los identificadores internos del laboratorio y prefijos de tenant del backend Storage. Las cuentas y hashes se conservan; se requieren sesiones nuevas. Las pruebas posteriores agregaron datos al origen: el destino acredita el corte, no una réplica continua.

Artefactos privados: `/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/backups/20261110T005439Z/`. El dump tiene SHA-256 `13d32c705e65715d97d109b24c612937c5ac262c7ff4edb0673328a237b34e81` y el archivo de objetos `b0408d552d24cb8484d9435517b84930266eaf38684224d0da12a2ea60911f36`. No están incluidos en Git ni en el paquete de evidencias.

El respaldo de base y los bytes de Storage se custodian juntos: una copia de PostgreSQL por sí sola no contiene las fotografías. [Alcance documentado de backups de Supabase](https://supabase.com/docs/guides/platform/backups). El procedimiento, los controles de destino vacío y la reanudación comprobada están en [RECUPERACION.md](RECUPERACION.md). El destino final ya activado rechaza otra restauración; no desactivar guards ni borrar volúmenes para repetir el ensayo.

## Validación ejecutada

| Verificación | Resultado | Evidencia en `evidencias/` |
|---|---|---|
| Unitarias | 274 aprobadas, 17 archivos | `pruebas-unitarias.txt` |
| Integración real Auth/PostgREST/Storage | 50 aprobadas: 18 comercial + 17 oficina + 15 identidad/catálogos | `pruebas-api.txt`, `api-*.json` |
| Navegador origen | 14 escenarios aprobados; GPS 8 m / 51 m emulado, foto sintética, cola y permisos | `pruebas-navegador.txt`, `navegador-comercial.json` |
| Navegador restaurado | 1 escenario aprobado con descarga de foto privada | `navegador-restauracion.txt` |
| Regresión final del aviso | 3 escenarios de campo repetidos y aprobados tras la corrección | `regresion-aviso-sincronizacion.txt` |
| Recuperación funcional | Cuatro perfiles, seis catálogos, permisos y bytes privados | `restauracion-funcional.json` |
| ESLint | Sin errores | `lint.txt` |
| TypeScript y builds | Base, Auth, commercial-preview, operational y pilot-lab origen/destino aprobados | `build-*.txt` |
| Diseño automatizado | Lint e inspector 0 FAIL / 0 WARN; 2 avisos originales de escala corregidos a 16 px | `diseno-*.txt`, `detector-avisos-originales.json` |
| Seguridad de entregables | Cero coincidencias de claves privilegiadas y contraseñas actuales de fixtures en archivos no ignorados y bundles de piloto | `escaneo-seguridad.json` |
| HTTPS | Cadenas verificadas con CA privada, sin omitir validación, en ambos loopbacks | `estado-final.json` |
| Preservación | Main/RC2 limpios; 1264 archivos de Fase 2 y 1177 de Fase 1.1 idénticos al baseline | `preservacion.json` |

Las unitarias SQL no sustituyen Auth real. Las pruebas de mapa bloquean solicitudes automatizadas de teselas OSM y muestran el contorno local atribuido cuando no están disponibles; las capturas de Fase 3 no acreditan cobertura de calles online. No se ejecutó una prueba nacional de carga. La revisión visual independiente se adjunta por separado y no acredita seguridad ni hardware.

La revisión independiente encontró un aviso de pendiente contradictorio, ahora corregido y recapturado. Su dictamen final es `ship` **exclusivamente visual para este laboratorio**, sin hallazgos materiales abiertos. Los builds emiten un aviso de chunks mayores a 500 KB; compilan correctamente, pero su rendimiento móvil deberá medirse físicamente antes del piloto.

Capturas seleccionadas: [Usuarios escritorio](evidencias/capturas/pilot-users-desktop.png), [Usuarios móvil](evidencias/capturas/pilot-users-320.png), [Catálogos](evidencias/capturas/pilot-catalogues-desktop.png), [Importación revisada](evidencias/capturas/pilot-import-preview-desktop.png), [Mi cuenta](evidencias/capturas/pilot-account-mobile.png), [Visita sincronizada con foto sintética](evidencias/capturas/online-history-private-photo.png) y [Foto privada en destino restaurado](evidencias/capturas/restauracion-foto-privada.png). Se incluyen todas las capturas y mediciones del inspector; las de Android emulado no acreditan un dispositivo real.

## Errores corregidos durante la fase

- Carrera de actividad: una respuesta antigua ya no cambia el estado después de salir o ingresar con otra identidad. Se agregó regresión unitaria.
- Rehabilitación de cuentas comerciales: se eliminó la dependencia heredada de zonas en el camino específico de Fase 3, conservando las restricciones de administración.
- Edición de productos: conserva etiquetas/referencias heredadas y no altera observaciones históricas.
- Invalidación y resolución de acceso: se coordinó el corte de sesiones con la precisión de `iat` para evitar rechazar un ingreso recién habilitado.
- Recuperación de Storage: una carpeta de tenant vacía ya no se confunde con archivos existentes. La reanudación exige la base idéntica al respaldo y no vuelve a restaurarla.
- Formularios móviles: acceso directo a creación/edición y retorno al listado; títulos alineados con la escala de 16 px.
- Aviso de guardado: remite al estado actual de cada registro en Mis visitas, evitando afirmar «Pendiente» después de confirmar sincronización. Los pendientes reales conservan su etiqueta explícita.
- TLS: LibreSSL generó un archivo auxiliar `.srl` en el directorio principal. Se identificó como nuevo y se trasladó al runtime privado; se fijó un serial explícito para evitar repetición. No cambió contenido versionado del principal y la preservación final confirma limpieza.
- Automatización: se ajustaron selectores del acceso por contraseña y esperas de cierre de sesión. Los resultados publicados corresponden a ejecuciones finales aprobadas, no a los intentos fallidos anteriores.

## Estado final y acceso de revisión

| Entorno | Base | Acceso local | Estado final |
|---|---|---|---|
| Origen Fase 3 | `postgres` | `http://127.0.0.1:5231`; HTTPS loopback 5443 | 5 servicios saludables; 11 cuentas ficticias, 41 farmacias, 93 visitas, 19 fotos |
| Recuperación Fase 3 | `mapeo_recovery` | `http://127.0.0.1:5232`; HTTPS loopback 5444 | 5 servicios saludables; 8 cuentas del corte, 33 farmacias, 74 visitas, 11 fotos |

Estado leído de ambos motores y HTTPS en `evidencias/estado-final.json`. Ambos quedan activos para revisión, con escuchas LAN apagadas y todos los servicios privados limitados a loopback. La CA temporal no está instalada en el sistema ni en Android. El acceso HTTP es exclusivamente local al Mac; las instrucciones del teléfono usan HTTPS y la CA verificada.

Para consultar individualmente la cuenta ficticia de administración, ejecutar **en una terminal interactiva local** desde el worktree:

```sh
npm run pilot:credentials -- admin
```

No redirigir ni capturar la salida. Los comandos para reanudar/detener cada entorno sin borrar sus volúmenes están en [tools/pilot-lab/README.md](../../../tools/pilot-lab/README.md). Los scripts de laboratorios anteriores no se usan desde esta fase.

Las evidencias exportadas incluyen únicamente capturas ficticias, resultados y logs permitidos; `evidencias/SHA256.json` permite comprobar sus bytes. No contienen `lab.json`, Compose con secretos, claves TLS, bóveda, sesiones completas ni dumps. El escaneo de valores conocidos no equivale a una auditoría de penetración.

## Pendientes antes de un piloto

1. Ejecutar y documentar **todos** los casos Android físicos de [ANDROID.md](ANDROID.md): permisos, precisión a ambos lados de 50 m, cámara real, conexión/pérdida, cierre/reapertura, sincronización sin duplicados y separación entre cuentas.
2. Verificar HTTPS y CA en el teléfono real; retirar la CA al terminar. No abrir servicios privados, túneles públicos ni puertos del router.
3. Recibir catálogos aprobados, responsables y procedimiento de entrega/recuperación de credenciales. Solo después autorizar expresamente un ambiente y usuarios reales.
4. Medir volumen, concurrencia, persistencia Android, límites de almacenamiento y recuperación con objetivos operativos. Validar arquitectura de sesión/rate limiting de un eventual despliegue.
5. Resolver incidencias físicas y obtener aceptación del responsable. Ningún resultado de esta fase habilita producción o trabajo de campo.

La documentación de diseño está en [DESIGN_EVIDENCE.md](DESIGN_EVIDENCE.md). El sidecar visual heredado y su ruta de build sin configurar se conservaron sin reparación incidental; su actualización puede hacerse en una pasada documental solicitada. No afectan el resultado de los dos motores ni sustituyen las pruebas pendientes.
