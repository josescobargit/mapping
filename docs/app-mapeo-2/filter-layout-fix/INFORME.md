# APP MAPEO 2.0 — Corrección de filtros y distribución

Implementación local para revisión del usuario. No se declara aprobada. Conserva la composición principal de V5 y el comportamiento de marcadores V5.1.

Vista local: https://127.0.0.1:5477 — acceso administrativo ficticio ya disponible mediante `tools/filter-fix-lab/preview.mjs`. Redirección http://127.0.0.1:5271. Certificado local privado no instalado en el sistema. No abrir este laboratorio a Internet.

Rama `codex/app-mapeo-2-filter-layout-fix`; worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-filter-layout-fix`.

## Defectos y comprobaciones concretas

### 1. La combinación de filtros perdía criterios del borrador

**Problema anterior:** elegir ciudad/cadena/presentación en avanzados y cambiar el período o «Solo con visitas» podía terminar aplicando únicamente esa última opción.

**Causa real:** los campos dependían de un borrador local, pero período/modalidad escribían directamente en el estado del explorador. La clave del formulario cambiaba y lo remontaba antes de aplicar el resto. La reproducción inicial guardó ciudad Quito en el borrador y recibió únicamente `visibility: activity` en la última petición.

**Corrección:** todos los campos del panel comparten un borrador. Solo Aplicar publica conjuntamente filtros y etiquetas; Cerrar/Escape cancela. Una función común conserva los criterios independientes y limpia únicamente dependencias de provincia/producto/sabor/presentación. La presentación se persiste por UUID.

**Resultado:** Ciudad + Cadena + Producto + Sabor + Presentación + Agotado + período + modalidad se envían juntos con AND. Limpiar restaura Ecuador y la vista neutral. El período general conserva las farmacias; solo la modalidad expresa recorta por actividad.

**Verificación:** `filter-correction.browser.test.ts` reproduce la secuencia completa y comprueba los parámetros enviados, único UUID de farmacia B, un marcador, una fila y contador 1. `filter-contract.mjs` fuerza páginas de tres filas y verifica ciudad sola, cadena sola, SKU, agotados, combinación completa, vacío, fechas generales y fechas con actividad. Los filtros Ciudad/Cadena/SKU/estado ya funcionaban en SQL: el defecto principal de esta secuencia estaba en la pérdida de estado del cliente.

### 2. Un error de catálogo quitaba Agotado y ampliaba los resultados

**Problema anterior:** un error al verificar el catálogo eliminaba automáticamente disponibilidad.

**Causa real:** un efecto del explorador borraba `availability` también cuando el contexto de producto estaba en error, confundiendo incertidumbre de metadatos con una decisión del usuario.

**Corrección:** se conservan UUID y estado aplicado; la interfaz explica el error y permite reintentar. Durante verificación no permite añadir disponibilidad sin una presentación inequívoca.

**Resultado:** una falla de metadatos no amplía silenciosamente el conjunto autorizado por los filtros. Si también falla la consulta del mapa, se muestra error, sin inventar un cero ni publicar páginas parciales.

**Verificación:** HTTP 400 simulado sobre `commercial_products`, seguido de Actualizar. El selector conserva Agotado y todas las nuevas peticiones conservan UUID + disponibilidad. Regresión de paginación cercana fallida y reintento en `markers.browser.test.ts`.

### 3. Opciones y resultados antiguos podían competir con el contexto actual

**Problema anterior:** una página adicional de opciones podía sobrevivir al cambio de ámbito; las opciones anteriores seguían disponibles durante el debounce.

**Causa real:** Cargar más reemplazaba el AbortController, pero la limpieza del efecto abortaba solamente el inicial. Las opciones no estaban ligadas a provincia/producto/búsqueda.

**Corrección:** cancelación del controlador activo y resultados asociados a una clave de tipo/ámbito/texto. El paginador de resultados también oculta de inmediato el conjunto de la consulta anterior y no publica respuestas abortadas.

**Resultado:** el contexto nuevo conserva sus opciones y resultados aunque llegue después una respuesta vieja.

**Verificación:** harness real React/FilterSelect, sin dependencias nuevas: página A pendiente que ignora la señal, cambio a B, resolución tardía de A; B permanece. Prueba adicional retrasa Quito, cambia a Guayaquil y compara lista completa, marcadores/agrupaciones y contador después de la respuesta tardía. Chromium y WebKit.

### 4. Mapa, lista, contador y selección usaban conjuntos diferentes

**Problema anterior:** contador/lista generales competían con los puntos del área visible; una selección excluida podía dibujar una referencia adicional. La coincidencia por rectángulo podía resaltar una agrupación que no contenía el UUID seleccionado.

**Causa real:** consultas con bounds distintos y una referencia visual inferida del rectángulo de enfoque, fuera de los filtros.

**Corrección:** mapa y lista comparten filtros y los mismos bounds. El contador procede de esa misma consulta de área, rotulado «coincidencias en esta área»; Análisis mantiene todas las coincidencias y se explica esa diferencia. El mapa moderno solo dibuja resultados filtrados y selecciona individuos por UUID. No añade una farmacia de referencia ni infiere su posición. Las farmacias sin coordenadas se consultan en todas las páginas, por separado y bajo «Sin ubicación en el mapa».

**Resultado:** cada farmacia con ubicación cuenta una vez; suma de clusters + individuos = contador = lista completa del área. Abrir una ficha conserva los filtros. Sin GPS sigue accesible mediante su ficha, sin sumar ni dibujar puntos en el área.

**Verificación:** `filter-scope.browser.test.ts`: ciudad y cadena solas con más de una página, conteos/UUID únicos, vacío/limpiar y dos farmacias sin GPS con contador invariable. `filter-contract.mjs` contrasta todos los registros devueltos con agregados del servidor. Pruebas de selección/regreso conservan búsqueda, presentación, foco y encuadre.

### 5. El impulsador no filtraba en modalidad general

**Problema anterior:** todos los impulsadores devolvían el mismo conjunto con `visibility: all`.

**Causa real:** el OR exterior de `private.c21_base` admitía todas las farmacias antes de evaluar actor, cuya condición estaba dentro de otras ramas.

**Corrección:** después de la autorización explícita «Autorizar solo en laboratorio V5», se añadió un único AND independiente: farmacia creada o visitada por ese UUID. En actividad se conserva además la condición existente de actor y fechas. La última disponibilidad continúa siendo la del equipo hasta el fin del período.

**Resultado:** impulsador restringe el conjunto general sin convertir las fechas en un filtro implícito. El selector solo se habilita en la compilación del laboratorio con prueba privada de aplicación y verificación API.

**Verificación:** `actor-fix.py` comprueba motor/propósito/base, respalda la definición original y compara RLS, grants, propietario y todas las otras funciones antes/después. `actor-contract.mjs` contrasta todas las páginas de ambos actores contra una lectura SQL completa de creador/visitas, incluyendo futuro general, futuro de actividad y AND con ciudad/cadena/SKU/Agotado. `no-actor-compatibility.json` compara los UUID anteriores/nuevos con cinco combinaciones sin actor: idénticos. Regresión del filtro desde Análisis en ambos motores.

Motor autorizado: `c3eedec3-ad26-4f04-8198-d2cfaba2680b`; propósito `APP_MAPEO_EXPLORER_V5`; base `mapeo_explorer_v5_ready`; pasarela 5253. SHA256 de definición original `37701902dce81ba8a8ade101312bed147448c366412000e7a54cb8c72e9eb18c`; aplicada `869f2b0232a01da098e76b8a2660d242559916db7a7ff1dc4cb13b8db283f2a6`. No hay una migración nueva ni cambios de firma/respuesta/tablas/índices.

### 6. Filtros superpuestos, búsqueda desplazada y acciones difíciles de alcanzar

**Problema anterior:** formulario ancho dentro de la barra de trabajo, competencia entre capas y contenido que podía quedar fuera de la pantalla. Abrir detalles heredaba además una regla flex para formularios en línea.

**Causa real:** el formulario compartía flujo y contexto de apilamiento con controles de mapa; el contenido completo no tenía una región de scroll protegida y las acciones quedaban ligadas a su altura.

**Corrección:** dialog nativo modal en la capa superior: lateral en escritorio, ancho completo móvil. Fondo inerte, cabecera con Cerrar, cuerpo desplazable y pie con Aplicar/Limpiar. Opciones se despliegan dentro del campo, sin portales superpuestos. Se neutralizó la regla flex heredada al abrir el drawer, preservando el ancho de la búsqueda. Safe area inferior y foco devuelto al disparador al cerrar.

**Resultado:** una sola capa interactiva; último campo y acciones alcanzables incluso con ventana baja o zoom. Escape cierra primero el selector abierto y después el panel; Cerrar cancela el borrador y libera scroll.

**Verificación:** pruebas de modalidad nativa, foco, cancelación, geometría del buscador antes/después, alcance del campo Hasta y acciones, sin overflow horizontal en 1440×700, 768×600, 390×664 y 320×480. Zoom nativo Chrome 100/125/150/200%, misma ventana 1280×760, sin viewport emulado: DPR 2/2.5/3/4 y anchura útil 1280/1024/853/640. Captura nativa completa inspeccionada. Rueda/End alcanzan contenido final de 24 pantallas/contextos en tres ventanas reales; Chrome limita su ancho nativo mínimo a 500 px, por eso 320/390 se cubren mediante emulación.

### 7. Hover blanco y estados poco claros

**Problema anterior:** Aplicar podía presentar texto blanco sobre fondo casi blanco.

**Causa real:** el hover genérico de botones ganaba al fondo del primario, conservando su texto blanco.

**Corrección:** hover/active específico verde oscuro con texto blanco, foco visible y estado deshabilitado diferenciado. Carga de metadatos y error visibles sin alterar filtros. Textos largos se truncan intencionalmente en disparadores con título completo; opciones envuelven dentro del panel.

**Resultado:** acciones legibles y foco reconocible, con controles táctiles de 44 px.

**Verificación:** hover computado en cuatro tamaños y ambos motores, pruebas de foco/teclado y capturas del panel abierto. Color normal/hover usa la paleta existente. Revisión de estados normal, hover, focus, active, disabled, loading/error en la ruta de filtros; sin animaciones nuevas de alta frecuencia.

### 8. Leyenda junto a atribuciones y recortada por la tarjeta

**Problema anterior:** leyenda pegada al pie, recortable en alturas cortas y con poco espacio móvil.

**Causa real:** combinación de una tarjeta flex reducible, altura ligada al área restante y mínimos del lienzo que no reservaban espacio para pie/leyenda; las cuatro filas podían exceder la caja.

**Corrección:** tarjeta capaz de crecer según su contenido, sin contracción que recorte la leyenda; pie y leyenda en flujo, separados, padding consistente y dos columnas en móvil/contenedor estrecho. La página desplaza cuando necesita más altura.

**Resultado:** cuatro estados dentro de la tarjeta, atribución OSM separada y última fila alcanzable por encima de la navegación móvil.

**Verificación:** ocho combinaciones motor/tamaño, teselas OSM reales cargadas, caja de leyenda dentro de tarjeta y separación mínima de 8 px respecto a atribución, cuatro estados y ausencia de desbordamiento. Scroll al final confirma la última fila por encima de la navegación. `visual-audit.json` y QA visual local.

### 9. Claridad de individuos, agrupaciones y GPS compartido

**Problema anterior:** interpretar una selección de referencia o un conjunto mezclado podía hacer parecer incluidos establecimientos excluidos.

**Causa real:** los defectos de filtros/conjuntos anteriores afectaban la representación; no era una razón para desplazar ubicaciones ni inventar nuevos establecimientos.

**Corrección:** conservar V5.1: zoom 9–19 individuos; zoom 2–8 agrupaciones; colores de presentación exacta; sin desplazamiento de coordenadas. GPS idéntico abre selector por UUID. Los anillos se calculan exclusivamente sobre el conjunto filtrado, con sus cuatro estados.

**Resultado:** en Agotado solo aparece la farmacia B y el marcador rojo correspondiente; al quitar estado, el GPS compartido ofrece dos UUID con sus colores propios. Una vista lejana conserva suma y composición exactas.

**Verificación:** regresiones `markers.browser.test.ts` y `explorer.browser.test.ts` de ciudades cercanas, pares próximos distintos, GPS idéntico, UUID/SKU opuestos, composición, paginación y selección por teclado/toque. Simulación de 50/500/1000/5000 farmacias: 32 casos en ambos motores y modos, con todos dentro o 80% dentro/20% fuera. Cada UUID visible representado una vez; ningún UUID externo dibujado. Es capacidad del frontend con respuestas interceptadas, no una medición SQL de 5000 registros.

## Archivos y alcance

Ocho archivos de interfaz/repositorio existentes y `eslint.config.js` modificados respecto a la restauración V5.1. Nuevos `filter-choice.ts`, `filter-capabilities.ts`, `unlocated-pharmacies.ts`, prueba `tests/commercial-office/filter-correction.test.ts`, herramientas aisladas en `tools/filter-fix-lab/` y esta documentación/evidencia. El inventario final con SHA256 se adjunta en `evidence/changes.json`.

No se modificaron dependencias, migraciones, Auth, permisos, GPS, formulario de campo, sincronización, almacenamiento de fotos ni historial. La única alteración backend es la función privada autorizada en V5. Las pruebas heredadas de campo añaden únicamente registros ficticios nuevos al laboratorio V5 compartido; por eso los totales generales pueden crecer entre evidencias. V5/V5.1 y otros worktrees conservan sus archivos/HEAD/estado; las vistas antiguas que comparten backend V5 ven también la corrección autorizada de impulsador. V4 y su backend separado no cambian.

## Protección y reversión

Respaldo `/Users/joseescobar/Documents/NEXXT/.local/recovery/filter-layout-fix/v51-source.tar.gz`, SHA256 `3bd14d3aad07a77e9dd02cbd9cc8759a1d14b381541b0fe2e7d750484ffe4c6b`. Restauración física verificada: 1899 archivos. Trece worktrees preexistentes auditados por HEAD, status y hashes. `evidence/preservation.json` registra la comprobación final. No commit, push, despliegue, Cloud, piloto online o Cloudflare.

Para volver a la interfaz anterior, usar https://127.0.0.1:5475 (V5.1). Detener solo el proceso propio de esta ronda identificado por `.local/filter-layout-fix/preview.pid` si se desea cerrar 5477; no detener otros servicios. El código antiguo no necesita restaurarse porque no se editó.

Para restaurar también el comportamiento SQL anterior, ejecutar desde este worktree `python3 tools/filter-fix-lab/actor-fix.py --rollback`. El comando exige el mismo motor/base y el hash aplicado antes de restituir únicamente la función original; elimina la prueba privada de habilitación. Reconstruir el frontend con `node tools/filter-fix-lab/build.mjs` para volver a deshabilitar impulsador. No ejecutar resets ni borrar tablas/datos compartidos. Respaldo SQL privado en `.local/filter-layout-fix/actor-sql-backup/`.

## Límites de revisión

Las cuatro capturas mencionadas en la solicitud no venían entre los adjuntos accesibles; los defectos se reprodujeron mediante secuencias y evidencia propia. WebKit/iPhone son emulados; no se utilizó un iPhone físico. La prueba nativa de zoom es Chrome en macOS con perfil desechable, cerrado al terminar. Lectura asistida/screen reader físico no verificada. Los errores de teselas OSM se muestran con contorno de referencia y aviso; no hay proxy, descargas offline ni caché nueva de teselas. Avisos de bundle grandes/importación dinámica de Vite son heredados.

Detector de diseño ejecutado una vez sobre los archivos UI finales: tres avisos no bloqueantes heredados (color del contorno cartográfico y dos usos de 10 px en insignias de coincidencia). Se conservaron por identidad/cartografía y porque no son texto de formulario. No se reparó la deriva previa del sidecar de diseño ni se cambió la dirección visual.

## Validación final

Resultados finales y comandos reproducibles: `evidence/VALIDACION.md`. La revisión técnica no equivale a aprobación visual del usuario.
