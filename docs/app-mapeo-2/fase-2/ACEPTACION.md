# APP MAPEO 2.0 — aceptación de Fase 2

Fecha de entrega: 9 de noviembre de 2026, Ecuador continental. Alcance: mapa y dashboard comercial en laboratorio independiente, con datos exclusivamente ficticios. **No se declara aptitud para producción ni para personal de campo.** Sin commit, push ni despliegue.

## Resultado y trazabilidad

Implementados mapa nacional Leaflet/OpenStreetMap, agrupaciones de farmacias, filtros, indicadores interactivos y detalle con historia y fotografías privadas. Se reutilizó el módulo comercial de Fase 1.1; el registro móvil mantiene su cola local y sincronización. La nueva experiencia de oficina abre con mapa/lista e indicadores, como confirmó el usuario.

Worktree: `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-2`; rama `codex/app-mapeo-2-fase-2`; base `c7787e0ec415e6d357f1d3a8d4936f53378b618e`. La base incluye la copia íntegra del trabajo validado, todavía sin commit, de Fase 1.1; el diff total no representa únicamente cambios nuevos de Fase 2.

Evidencia estructurada: [VERIFICACION.json](VERIFICACION.json), [manifiesto SHA-256](EVIDENCIAS_SHA256.json) y [resultados originales sanitizados](resultados/). Capturas: [mapa](evidencias/office-desktop-map.png), [dashboard](evidencias/office-desktop-dashboard.png), [filtros combinados](evidencias/office-filtered-state.png), [foto privada sintética](evidencias/office-private-photo-desktop.png), [móvil](evidencias/office-mobile-map.png), [OSM real a 563 px](evidencias/office-live-563-map.jpg).

## Reglas de datos verificadas

| Regla | Comportamiento implementado y comprobado |
|---|---|
| Identidad | Una farmacia conserva UUID y coordenadas maestras; visitas y sincronizaciones posteriores no las cambian. Farmacias cercanas siguen separadas. |
| General | Sin producto/sabor, marcadores neutrales; las agrupaciones cuentan farmacias únicas. |
| Disponibilidad | Disponible, Agotado, No comercializa y Sin información tienen texto, forma y color. Una revisión ausente nunca se convierte en agotado. |
| Variantes | Estado vigente por farmacia × variante. Si el filtro coincide con varias variantes, el marcador nombra la última variante coincidente verificada. Con estado seleccionado, se evalúa el estado actual de cada variante coincidente y se muestra la última que cumple. |
| Período | Actividad y visitas dentro del rango inclusivo UTC−5. Disponibilidad conserva la última revisión conocida hasta el fin, aunque sea anterior al inicio, conforme a la confirmación del usuario. |
| Impulsador | Filtra establecimientos y actividad del actor; la disponibilidad sigue siendo el conocimiento de todo el equipo hasta la fecha final. |
| Orden histórico | Fecha de observación, recepción e identificadores como desempate. Una recepción tardía de una observación antigua no sustituye una más reciente. |
| Detalle | Últimas verificaciones de todas las variantes, ubicación maestra, actividades, observaciones, visitas independientes y fotos autorizadas. Historial completo separado del filtro del panel y paginado. |
| Coordenadas ausentes | Se cuentan y listan; ninguna coordenada se deduce del GPS de una visita posterior ni se inventa para el mapa. |
| Cobertura | Provincias/ciudades declaradas con registros; agrupa espacios y mayúsculas sin modificar el dato capturado. No geocodificación ni porcentaje de cobertura nacional sin censo. |
| Indicadores | Farmacias únicas, visitas del período, geografía, actividad y estados por farmacia × variante; los estados no son unidades de inventario. No ventas, ingresos, rotación ni cantidades inferidas. |
| Vigencia | Fechas visibles; sin clasificación automática de antigüedad. Una anomalía de reloj se informa como tal. |

Diez dimensiones de filtro: provincia, ciudad, farmacia, cadena, impulsador, producto, sabor/variante, disponibilidad y fechas inicial/final. Opciones buscables y paginadas en servidor. Se exige producto o sabor para filtrar disponibilidad. Listado por cursor, 20 por carga; variantes del detalle 40 y visitas 20; límites del servidor independientes del navegador. El mapa consulta solo su ventana y agrupa por rejilla Web Mercator, ajustando la resolución para acotar grupos. Incluye acceso directo a Continente y Galápagos.

## Seguridad real

Se agregaron seis RPC de oficina: `commercial_office_overview`, `commercial_office_pharmacies`, `commercial_office_map`, `commercial_office_detail`, `commercial_office_history` y `commercial_office_options`. Todas comprueban acceso activo administrador/supervisor en servidor, además de RLS. Sus propietarios son roles limitados, sin superusuario ni BYPASSRLS; se revocó ejecución pública/anónima. La protección no depende de ocultar controles.

Pruebas con JWT emitidos por GoTrue, consultas PostgREST y descargas Storage reales comprueban denegación a anónimos y ambos impulsadores, ruta cruzada, visitas/fotos ajenas, opciones sin correos y revocación de acceso con JWT existente. El impulsador no monta Leaflet ni solicita RPC de oficina. La pantalla nueva de oficina no exige planificación, aprobaciones ni territorios heredados.

Storage permanece privado. Se conserva la autorización de Fase 1.1 y URLs firmadas por 60 segundos para evidencias permitidas. Un enlace ya emitido puede funcionar hasta su expiración; no se promete revocación instantánea de esa capacidad. No se guardan tokens, correos, URLs firmadas ni claves en las evidencias publicables. La foto de muestra es un tablero sintético generado para la prueba, sin cámara ni información privada real.

## Aislamiento y recuperación

VM propia Lima/VZ, 2 CPU, 3 GiB RAM, disco 24 GiB; runtime privado `/Users/joseescobar/Documents/NEXXT/.local/l2-20261108`. Motor `cdf4a356-8f29-49b8-b489-14ef1dc8b6ba`, proyecto `mapeo2-c1d6e10958fe`; cuatro volúmenes nuevos y cuatro cuentas ficticias independientes. Los servicios fijados por digest son PostgreSQL, GoTrue, PostgREST, Storage y Mailpit. Se aplicaron **44 migraciones de aplicación y 3 de Storage**, incluidas las cuatro aditivas nuevas de oficina; ninguna se aplicó al laboratorio validado.

Estado final consultado: cinco servicios `running/healthy`, gateway HTTP 200 en <http://127.0.0.1:5221>; 44 farmacias, 38 con coordenadas y 6 sin ellas, 102 visitas, 55 revisiones, 23 registros de fotos y 4 cuentas Auth ficticias. Las suites conservan los registros de regresión: las capturas finales muestran distintos cortes de 42/98 y 44/102, registrados durante las suites y la revisión manual; corresponden a datos reales de este laboratorio en sus respectivos momentos.

Tras la pausa de la sesión la VM nueva estaba detenida. Se reanudó esa misma VM y sus volúmenes, luego los cinco servicios y gateway, sin crear usuarios ni repetir migraciones/fixtures. La consulta de estado y el acceso de supervisor con Auth real verificaron recuperación y conservación de datos. Se generaron respaldo SQL y archivo de objetos privados con SHA-256. También se comprobó la actualización de la PWA cerrando su ventana anterior y reabriendo con conexión, sin borrar almacenamiento: una simple recarga mantenía correctamente el service worker anterior mientras había una ventana abierta. **No se ensayó restaurar esos respaldos a otra VM**; la reanudación no acredita restauración.

Preservación verificada antes de la pausa: 1177 archivos originales idénticos por SHA-256; 12 tablas comerciales y 14 archivos Storage de Fase 1.1 idénticos a sus respaldos de aceptación mediante lecturas únicamente. Cuentas y motores distintos. Al finalizar se volvieron a verificar los 1177 archivos y HEAD de Fase 1.1, y main/RC2 limpios con sus HEAD originales. No se arrancó el laboratorio anterior después de la pausa para repetir la lectura de sus datos.

Main: `44ea862cdca5f5dd78646b9a62933f55fd75c4ef`; RC2: `1e208e7e4fb5e273274bb129d126c92a5a95ce55`. La información privada, los secretos y las copias SQL/tar permanecen en `.local`, fuera de Git. Instrucciones reproducibles de reanudación, acceso y parada: [README del laboratorio](../../../tools/commercial-office-lab/README.md).

## Pruebas y correcciones

| Verificación | Resultado |
|---|---|
| Unitarias, dominio y migraciones | 273 pruebas, 17 archivos, aprobadas. |
| Auth/PostgREST/Storage reales | 35 pruebas, 2 archivos, aprobadas; 17 específicas nuevas de oficina y 18 regresiones. |
| Navegador real automatizado | 9 escenarios aprobados: 6 oficina y 3 registro/cola/identidad; duración exacta en el log. |
| Lint | ESLint sin errores. |
| Compilaciones | Base, Auth, vista comercial previa, operacional y laboratorio de oficina completadas. TypeScript incluido en scripts build y pruebas. |
| Detector Impeccable | Ejecutado una vez, sin hallazgos (`[]`). |
| Lint de diseño | 0 FAIL, 2 WARN: sombra de menú superpuesto y declaración `box-shadow:none`. |
| Inspector de diseño | Ejecutado, 2 FAIL y 1 WARN mecánicos; véase evaluación y límites más abajo, no se presenta como aprobado. |

Se probaron todos los filtros juntos, fechas con verificación previa, visita sin revisión, recepción tardía, historia de 27 visitas con siguiente página, grupos de farmacias únicas, Galápagos, dos establecimientos cercanos, establecimientos sin GPS, cuatro estados y consultas malformadas. Regresiones móviles: GPS emulado, foto privada, pérdida de red, Blob/UUID conservados tras recarga, reconexión automática, duplicación evitada y cambio de cuenta sin enviar pendientes ajenos.

Correcciones verificadas durante Fase 2:

- Consulta inicial correlacionada por farmacia reemplazada por agregación en conjuntos e índices; evita escaneos repetidos a escala nacional.
- Agrupación geográfica por espacios/mayúsculas y elección determinista de etiqueta con colación `C`, probada en PostgreSQL real y PGlite, conservando el campo original.
- Orden temporal de revisiones protege contra sincronización tardía; visita no revisada conserva el estado previo.
- Cancelación de respuestas antiguas evita que un filtro lento reemplace el nuevo; recuperación explícita de errores HTTP sin inventar ceros.
- Reencuadre del mapa al cambiar orientación/ancho, controles largos sin desbordamiento móvil y mejor distribución de gráficos.
- Runner de migraciones aislado conserva diccionario de checksums y usa identidad temprana para recuperar bootstrap interrumpido de una base vacía; no adopta bases existentes.

Los builds Auth/operacional conservan advertencias de chunks grandes e importación mixta del módulo cartográfico heredado. No se ocultan ni acreditan como optimización de RC2. El módulo nacional usa carga diferida propia.

## Rendimiento medido

PostgreSQL real, sesión administrativa ficticia bajo `authenticated`, VM 2 CPU/3 GiB; inserción temporal de **10 000 farmacias, 30 000 visitas y 30 000 revisiones adicionales**, `ANALYZE`, `EXPLAIN ANALYZE` y `ROLLBACK`. Conteos y auditoría antes/después idénticos; ningún registro de carga quedó persistido.

| Consulta | Antes de optimizar | Después |
|---|---:|---:|
| Indicadores generales | 5512,754 ms | 209,942 ms |
| Página de farmacias | 5478,586 ms | 38,860 ms |
| Mapa agrupado | 5204,459 ms | 41,821 ms |
| Indicadores filtrados | No medido | 210,497 ms |
| Mapa filtrado | No medido | 121,245 ms |

Una ejecución local sin concurrencia; no representa SLA, prueba de carga HTTP ni capacidad de producción. Los resultados completos preservan cantidad y contexto del ensayo.

## Evidencia visual y OpenStreetMap

Se revisaron capturas de 1440, 768, 390 y 320 px, con filtros abiertos, estados vacío/error, foto, detalle, denegación a campo y Galápagos. Las pruebas automatizadas bloquean teselas OSM para evitar barridos robóticos; capturan el contorno local Natural Earth, identificado en pantalla, que no contiene calles. La navegación normal integrada cargó ocho teselas reales y atribución visible; se conservan dos capturas del viewport efectivo **563 × 800 CSS px**, cabecera y mapa a distinto scroll. El zoom existente del navegador hace que el raster tenga dimensiones diferentes de las CSS; el JSON registra ancho efectivo y ausencia de desbordamiento.

La aplicación utiliza URL oficial HTTPS, atribución visible y Referer de origen; conserva caché nativa y no precarga ni descarga mapas offline. No captura series automatizadas de teselas. Esto sigue la [política de teselas OSM](https://operations.osmfoundation.org/policies/tiles/) y su [atribución](https://www.openstreetmap.org/copyright). La cartografía pública de respaldo está documentada con commit, procedencia y SHA en `public/office/reference-source.json`; [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/) es dominio público. No se confunde ese contorno con detalle callejero. Revisar proveedor/capacidad y política vigentes antes de cualquier despliegue; no se presupone servicio garantizado.

La revisión automática bloqueó inicialmente una captura adicional por límite de uso. El 9 de noviembre, después del plazo indicado, la misma herramienta permitió obtener las capturas nativas pendientes; el JPEG inicial malformado se excluyó de la entrega. El primer inspector falló por dos códigos GoTrue simultáneos; se repitió secuencialmente tras recuperar acceso. Su informe previo al lote del revisor conserva dos FAIL: teselas deliberadamente bloqueadas por la prueba y `text-shadow` del control de escala de Leaflet; además avisa de subtextos menores de 13 px. Se retiró la sombra heredada, se ampliaron datos primarios a 13 px y se corrigió el ancho intrínseco del tooltip, comprobados mediante navegador y recapturas. Los textos secundarios y atribuciones mantienen tamaños menores. La prueba de tooltip mueve el puntero fuera y dentro del marcador, porque abrir el detalle cambia el foco y cierra la ayuda. No se alteró ni repitió el detector para forzar aprobación; el dictamen posterior valora las correcciones.

Revisión independiente y documentación visual: [revisión inicial](FINISH_REVIEW.md), [dictamen sobre las correcciones](FINISH_VERDICT.md), `DESIGN.md`, `.impeccable/design.json` y brief de superficie. La revisión inicial pidió correcciones. El dictamen final fue **`ship` sobre las cinco correcciones**, todas calificadas resueltas: persistencia del producto/diseño, procedencia/exención del brief, legibilidad del tooltip desktop/móvil, sombra de la escala y tipografía de datos principales. Ese dictamen puntúa el lote corregido; no constituye una auditoría completa de la superficie, de RLS ni aceptación operativa o de hardware.

## Pendientes y límites de aceptación

- GPS y cámara físicos Android/iOS, permisos, precisión real, fotos tomadas en dispositivos y comportamiento con suspensión/ahorro de batería. Solo se emularon GPS y archivo de imagen.
- Ensayo físico de pérdida de cobertura y reinicio del teléfono. Sincronización automática requiere aplicación abierta, conectividad e identidad autorizada; no se promete envío en segundo plano con la app cerrada.
- Restauración íntegra de respaldo sobre otra VM y concurrencia/carga nacional realista, incluidos volúmenes grandes de fotos y catálogos.
- Accesibilidad con lector de pantalla, teclado y ayudas de dispositivos físicos; las capturas y comprobaciones automáticas no sustituyen ese ensayo.
- Catálogos/geografía/cadenas definitivos y políticas de operación reales requieren definición y autorización; este laboratorio usa nombres ENSAYO y cuentas `example.invalid`.
- Revisar índices/planes, proveedor cartográfico, caché y presupuestos con la carga real antes de desplegar. Los RPC requieren migraciones y configuración de un ambiente futuro autorizado; la bandera no habilita por sí sola una entrega productiva.

Aceptación funcional **de laboratorio**, sujeta al dictamen visual documentado y a los pendientes enumerados. No producción, no uso en campo, no modificación de ambientes existentes, no commit/push/despliegue.
