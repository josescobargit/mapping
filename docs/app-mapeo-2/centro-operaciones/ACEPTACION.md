# Centro de operaciones — vista previa para revisión

Fecha: 10 de noviembre de 2026. Rama aislada `codex/app-mapeo-2-admin-map-ux`.

**Vista previa funcional:** http://127.0.0.1:5241/#/admin/comercial. Se ejecuta en el Mac únicamente para esta revisión, con un Supabase nuevo y desechable. No reemplaza la aplicación online ni contiene sus datos. El Worker publicado y Supabase Cloud no recibieron despliegues, migraciones, escrituras ni borrados durante esta mejora.

## Qué se comprobó y qué cambió

La [auditoría](AUDITORIA.md) no encontró un filtro inicial de fechas restrictivo. Encontró orden alfabético, ausencia de actividad reciente, historia priorizada por fecha de visita, falta de apertura por UUID y falta de refresco por foco. Esas limitaciones dificultaban localizar una recepción nueva. No se afirmó conocer retrospectivamente la causa exacta de la prueba del usuario ni se dedujo pérdida de datos.

Ahora el mapa es el área principal, con búsqueda directa por nombre, ciudad, dirección o cadena; métricas compactas; últimas visitas recibidas; altas recientes y filtros secundarios. En móvil, «Últimas visitas» lleva directamente al panel sin configurar filtros.

La selección usa UUID de farmacia y visita. Centra el mapa con las coordenadas maestras y abre la visita exacta, incluso si está fuera de la primera página del historial, con productos, sabores, actividades, observación y fotos autorizadas. Para una selección se muestra el mapa general, sin que filtros comerciales oculten el establecimiento elegido; el texto lo indica. Al volver se conservan los filtros de consulta. Una ficha sin coordenadas abre su detalle y explica la ausencia de marcador, sin copiar GPS de otra visita.

Las consultas se repiten al entrar, recuperar foco/visibilidad, recuperar conexión o pulsar Actualizar; el detalle abierto también se actualiza. Un fallo no transforma valores desconocidos en ceros ni mantiene indicadores de otro filtro como si fueran actuales.

## Regla de fechas confirmada

El usuario eligió aplicar también el período a Actividad reciente. Se distinguen tres hechos:

| Área | Fecha utilizada |
|---|---|
| Indicadores de visitas/impulsadores | Fecha declarada de visita (`recorded_at`). |
| Actividad reciente | Recepción del servidor (`received_at`); orden descendente con UUID como desempate. Una visita antigua recibida hoy entra en Hoy. |
| Farmacias recién creadas | Fecha de creación del establecimiento (`created_at`). |

El mapa general conserva farmacias fuera del período. Ocultarlas requiere activar «Solo farmacias con visitas en el período» dentro de Filtros. Disponibilidad mantiene la última revisión conocida hasta el fin; no revisado sigue siendo Sin información. No se inventan ventas, inventario, caducidad o posiciones.

## Validaciones y evidencia

- **283 pruebas automatizadas** de aplicación, incluidas reglas de Ecuador/fechas y SQL PostgreSQL real en PGlite. En esta última prueba, las tablas de plataforma Auth/Storage son fixtures; no se presenta PGlite como GoTrue o Storage HTTP.
- **8 casos de navegador** en Chromium de escritorio y WebKit emulado móvil: alta de farmacia y visita con producto/foto, sincronización, salida de campo, ingreso administrativo, recepción inmediata sin filtros, centrado comprobado mediante los límites de la consulta y apertura de visita/foto; búsqueda, fechas futuras sin ocultar mapa, indicadores, refresco por foco y denegación a campo y ficha sin coordenadas sin marcador inventado.
- **Auth, PostgREST, PostgreSQL y Storage reales** en el laboratorio nuevo: administrador y supervisor autorizados; campo/anónimo rechazados en recepción, altas y visita exacta; bucket privado y maestro intacto. JWT emitidos por el GoTrue de ensayo, sin compartir credenciales del piloto online.
- TypeScript, lint y build de vista previa comprobados. Avisos heredados de chunks grandes e importación dinámica ineficaz siguen documentados; no son una aprobación de carga nacional.
- Inspector de interfaz: 1440/768/390 px; detector Impeccable ejecutado una sola vez sobre el alcance. Ver resultados adjuntos y alcance visual.

El recorrido de aceptación registra y recupera datos de ensayo en un backend real aislado. GPS y fotografía son sintéticos en automatización. El usuario confirmó personalmente GPS y cámara en iPhone para la aplicación anterior; no se presenta esa confirmación como una prueba del nuevo diseño ni como aceptación física completa de Android/iOS.

## Seguridad, consultas e integridad

Las entradas nuevas siguen comprobando autorización activa de oficina en servidor. Funciones con propietario limitado `mapeo_commercial`, `search_path` vacío y grants explícitos; nada para anónimos o usuarios de campo. Las migraciones restauran la membresía restringida de mantenimiento dentro de su transacción. No se cambian políticas de fotos ni se actualizan coordenadas, visitas, productos o registros del piloto.

Paginación por cursor y límite: diez recepciones y cinco altas por página en la interfaz, máximos de servidor acotados. Índices por recepción/UUID y creación/UUID. La consulta general usa el orden indexado y expande actividades/fotos después del límite; búsqueda/filtros se resuelven en servidor. No se ha ejecutado una prueba de carga nacional; antes de ampliar operación, medir con una base representativa y revisar búsqueda parcial y agregados.

El formulario y la sincronización del impulsador se conservan byte por byte respecto del punto de partida. El selector de pantalla nuevo está tras `VITE_MAPEO_OPERATIONS_CENTER`; la compilación de vista previa lo habilita. Las herramientas cloud de esta rama rechazan su ejecución para evitar una publicación accidental.

## Comparación visual y límites

Ver [comparación antes/después](COMPARACION.md) y `evidencia/`. La comparación anterior usa la experiencia de oficina previa sobre el mismo laboratorio de ensayo; los recorridos posteriores agregan registros de aceptación, por lo que los conteos de capturas de horas diferentes pueden variar.

Las capturas de mapa usan contorno de referencia y atribución; las pruebas repetidas bloquean las teselas OSM para evitar descargas innecesarias. La vista previa normal conserva Leaflet/OpenStreetMap. El inspector permite exclusivamente `broken-image` por esas teselas bloqueadas deliberadamente, sin sustituir fotografías por imágenes inventadas. Queda un aviso de alturas diferentes: mapa y streams no son tarjetas pares; el mapa es el trabajo principal y las listas tienen altura propia para evitar relleno vacío. El informe bruto conserva el aviso.

La revisión independiente inicial indicó `disposition: fix`; ambos arreglos (mapa reconocible a 320 px y pestaña activa inequívoca) quedaron puntuados como resueltos, con `disposition: ship` limitado a esos dos puntos. Ver los dos dictámenes y [documentación visual](DISENO.md). No equivale a publicar ni aceptar dispositivos físicos.

El indicador de variantes disponibles cuenta pares farmacia × variante con disponibilidad conocida; no es un conteo de unidades de inventario ni de SKU distintos.

## Recuperación y estado final

Antes de editar se archivaron y verificaron 1.457 archivos del worktree online. Archivo privado de código: `.local/admin-map-ux-20261110/online-pilot-recovery.tar.gz`, SHA-256 `592b1ac6ea814ec23d3160a7847474c55d1ee9b0ea5a1a460987e32c913a66e3`. No es un dump de datos Cloud. Para recuperar, verificar hash y extraer en otro directorio vacío; nunca encima del piloto o de main.

Laboratorio: VM/motor nuevo, proyecto Docker `mapeo-ops-b33a69c51454`, gateway HTTP loopback 5241 y HTTPS de laboratorio loopback 5453, LAN deshabilitada. Sus cuentas, credenciales, discos y fotografías son nuevos. El runtime privado conserva las bóvedas; no se incluyen secretos en informes o capturas.

No hubo commit ni push. No se publicó esta mejora. Para recuperar la experiencia actualmente publicada basta mantener su Worker y base como están: no fueron reemplazados. Cualquier publicación futura requiere autorización explícita, revisar y aplicar las migraciones aditivas, permitir los nuevos RPC en el gateway, habilitar el flag y conservar una versión válida para reversión. Esos pasos de publicación no se ejecutaron en esta entrega.

Pendientes: revisión del usuario de esta vista previa, comprobación física del nuevo recorrido en iPhone/Android, aceptación de rendimiento representativo y autorización separada de publicación. No se declara listo para producción o campo.
