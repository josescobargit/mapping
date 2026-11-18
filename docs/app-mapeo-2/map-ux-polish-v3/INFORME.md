# APP MAPEO 2.0 — Map UX & Functional Polish V3

**V3 preparada para revisión del usuario. La V2 no estaba aprobada visualmente y esta entrega tampoco declara aprobación del usuario ni autorización operativa.**

Vista previa local: **https://127.0.0.1:5467**; acceso por redirección **http://127.0.0.1:5263**. Rama: `codex/app-mapeo-2-map-ux-polish-v3`. No se realizó commit, push ni despliegue.

El informe es textual por pantalla/funcionalidad. Las capturas se usaron únicamente como QA interno; no se entrega una galería comparativa.

## Seguimiento del bloqueo general — ventana de vista previa

**Problema anterior:** tras el reporte «casi en todas, se ve que hay algo debajo pero no puedo bajar», se reprodujo un segundo defecto en la herramienta que abría Chrome. Imponía un viewport de 1440×900 incluso dentro de una ventana nativa más pequeña. En la reproducción, la página creía tener 900 px de alto dentro de una ventana de 700 px, incluidas las barras de Chrome. El pie quedaba a 881,8 px tras pulsar Fin: la comprobación DOM pasaba, pero estaba fuera de la ventana visible. Este recorte podía afectar cualquier pantalla y sobrevivir a las correcciones CSS anteriores.

**Cambio realizado:** `preview.mjs` usa ahora `preview-window.mjs`, que abre la página con `viewport:null`. Chrome calcula el área de contenido real y la actualiza al redimensionar. No cambia el zoom del usuario ni la configuración de su navegador habitual. Se reactivó además el gateway local ficticio, que estaba detenido.

**Resultado:** el límite de desplazamiento corresponde al espacio visible de la ventana. La vista previa corregida permite consultar el final sin aumentar la ventana ni depender de una altura emulada.

**Verificación:** `native-scroll.mjs` reproduce el falso positivo anterior y comprueba ocho pantallas con tres tamaños nativos: 1280×673, 900×553 y 500×633 de contenido. Las 48 comprobaciones de rueda y Fin desde el contenido principal aprobaron. Chrome limita la ventana estrecha a 500 px; las pruebas emuladas previas siguen cubriendo 320 y 390 px. La prueba usa la misma función que abre la vista previa entregada. Evidencia: `evidence/native-scroll.json` y `evidence/logs/native-scroll.txt`. No demuestra cuál era el navegador original del usuario; sí demuestra y corrige un defecto general de la vista previa local.

## Centro de operaciones — scroll P0

**Problema anterior:** la rueda sobre Actividad reciente quedaba dentro de un panel limitado a 41dvh. Altas y ficha añadían sus propios límites de altura y `overflow:auto`; la contención de scroll impedía continuar al documento en escritorio. Había varios propietarios de desplazamiento para una misma página.

**Cambio realizado:** actividad, altas, listado y ficha usan el scroll del documento. Se retiraron sus alturas máximas, overflow interno y contención; se conserva solo el scroll necesario de sidebar, opciones y diálogo.

**Resultado:** se llega al último registro, control de cargar más y pie sin buscar otra barra de desplazamiento ni cambiar la posición del puntero para continuar.

**Verificación:** reproducción V2 y auditoría V3 en 32 combinaciones de pantalla/ancho; rueda y End en Chromium, teclado/End y geometría en WebKit móvil. [Causa y matriz detalladas](SCROLL.md).

## Indicadores y análisis

**Problema anterior:** los paneles podían estirarse para igualar contenido de tamaños distintos y ocupar espacio innecesario. El bloqueo general de esta pantalla no se reprodujo con rueda/End en la V2 ensayada; no se inventa una causa para ese caso.

**Cambio realizado:** paneles alineados al contenido, padding proporcionado, barras comparativas conservadas y filtros/contexto legibles. En móvil, la barra inferior dispone de espacio reservado y áreas seguras. Elegir un impulsador identifica el filtro por su nombre, sin mostrar su UUID como etiqueta.

**Resultado:** los indicadores siguen mostrando cantidades reales del contrato existente y se alcanza el último dato y nota. No hay áreas decorativas, ventas, inventario ni tendencias nuevas.

**Verificación:** final del análisis a 320/390/768/1440, prueba larga de 12 impulsadores mediante fixture de navegador y gestos táctiles CDP, filtro por impulsador con etiqueta humana en ambos motores.

## Mapa — marcadores y agrupaciones

**Problema anterior:** el punto circular general tenía poca identidad geográfica y no mostraba una punta de anclaje. La primera versión del contador resultaba demasiado básica.

**Cambio realizado:** SVG geométrico propio con silueta de pin, punta anclada a la coordenada, borde y sombra discreta. El símbolo visible es 32×38 px dentro de un objetivo táctil 44×48 px. Los grupos usan contador tabular legible en dos planos, con forma distinta y objetivo de 48 px. La coalescencia considera el centro visual del pin, sin mover GPS ni fusionar identidades.

**Resultado:** se diferencia un establecimiento de una agrupación, la ubicación exacta queda reconocible y la selección tiene contorno persistente. El pulso sigue siendo breve y exclusivo de la selección; no hay animación permanente de cientos de puntos.

**Verificación:** suite heredada de teclado/toque, contador correcto al tocar cada centro, farmacias independientes con GPS compartido, conteos/UUID preservados y reducción de movimiento. No se añadieron librerías. La presentación V3 se activa explícitamente solo en este Centro; la oficina anterior conserva su variante sin recibir SVG o controles duplicados.

## Estados comerciales

**Problema anterior:** un punto simple facilitaba confundir la ubicación con una valoración comercial global del establecimiento.

**Cambio realizado:** el mapa general sigue neutro. Al elegir producto/sabor, el pin usa color y símbolo: círculo/check Disponible, rombo/guion Agotado, cuadrado/barra No comercializa y círculo hueco/interrogación Sin información. Tooltip y leyenda explican la última variante coincidente verificada y que no representa un estado global de todas las variantes.

**Resultado:** no se interpreta ausencia de revisión como agotado, ni No comercializa como alarma. La disponibilidad sigue siendo un estado declarado, no cantidad de inventario.

**Verificación:** pruebas semánticas heredadas, elección de producto/estado desde filtros y comprobación de parámetros enviados al mismo RPC. Consultas y cálculos comerciales permanecen intactos.

## Búsqueda y filtros

**Problema anterior:** los filtros estaban concentrados en el panel avanzado, y el Centro no exponía chips individuales. El contador omitía búsqueda y modalidad de actividad. En WebKit, el blur del buscador de opciones podía desmontar la lista antes de que llegara el click táctil.

**Cambio realizado:** Ciudad, Cadena, Producto y Disponibilidad rápida visibles en escritorio; Ciudad/Producto en móvil. El resto permanece en Filtros. Se muestran conteo de filtros, resultado real, chips individuales y Limpiar filtros. Se conserva el foco durante la selección de opciones, se cancelan consultas al cerrar y se corrige ArrowUp desde el buscador para llegar a la última opción.

**Resultado:** se puede aplicar/quitar un filtro, conservar los demás y reconocer el resultado. Quitar producto limpia sabor/estado dependientes; quitar provincia limpia ciudad dependiente. La búsqueda mantiene nombre, dirección, ciudad y cadena admitidos por el contrato actual. Impulsador existe en avanzado; no se inventan sectores.

**Verificación:** selección táctil en WebKit, flechas/Escape y foco, búsqueda preservada al abrir ficha, eliminación individual, limpieza y producto/estado. El período continúa sin ocultar farmacias del mapa general; solo la modalidad explícita de actividad lo delimita.

## Mapa ↔ ficha ↔ visita

**Problema anterior:** abrir la ficha sustituía los filtros del mapa por visibilidad general y el regreso no restauraba siempre su centro/zoom. Podía verse un contexto distinto al de lista e indicadores.

**Cambio realizado:** la ficha conserva filtros y búsqueda. Se recuerda centro/zoom, scroll de documento y control de origen. Si la ubicación maestra seleccionada no aparece entre los puntos filtrados, se dibuja únicamente como referencia neutral explícita, sin sumarla ni cambiar los filtros.

**Resultado:** se abre la visita por UUID, se localiza su maestro y se vuelve al encuadre anterior. Las farmacias sin coordenadas mantienen ficha e historia sin inventar marcador. Fotografías, verificación comercial e historial conservan sus consultas y autorización existentes.

**Verificación:** regreso desde visita/farmacia/marker y tras Indicadores en Chromium/WebKit, selección exacta por UUID, localización maestra, foto autorizada y farmacia sin GPS. El encuadre se compara con los límites del RPC antes/después de regresar.

## Móvil, menú y filtros extensos

**Problema anterior:** cabecera, métricas y controles repetidos reducían el mapa visible. WebKit no siempre devolvía el foco al menú tras abrirlo con toque y cerrarlo con Escape.

**Cambio realizado:** título compacto y actualización por icono con etiqueta accesible; acceso Indicadores junto al conteo; salto regional nativo compacto. Las cuatro métricas siguen disponibles en Indicadores. El menú restaura explícitamente el foco y aplicar filtros regresa a su disparador. Los controles nativos móviles usan 16 px para evitar el zoom de foco por texto pequeño.

**Resultado:** el mapa ocupa más espacio, los tres destinos Mapa/Visitas/Farmacias permanecen y el último contenido queda por encima de la navegación inferior.

**Verificación:** geometría y ausencia de overflow horizontal en cuatro anchos, teclado/menú a 320×568, toque de controles y scroll táctil de análisis largo en Chromium. Dispositivos físicos siguen pendientes.

## Administración, catálogos y cuenta

**Problema anterior:** no se reprodujo un bloqueo de página en estas pantallas de la V2. No se cambiaron flujos de cuentas ni datos por una hipótesis.

**Cambio realizado:** se mantuvo la implementación; se amplió la comprobación de recorrido hasta el último formulario, importación, nota y pie, incluidos cambios de pestaña y regreso.

**Resultado:** administración, catálogos y Mi cuenta continúan accesibles, con sus permisos y acciones existentes.

**Verificación:** matriz de scroll a cuatro anchos y dos motores, más roles/RPC reales en el laboratorio. Los módulos antiguos M01–M07 no expuestos por la rama piloto se conservan sin cambiar sus rutas de autenticación.

## Pruebas y rendimiento

Resultados y mediciones finales: véase [VALIDACION.md](VALIDACION.md). Se ejecutaron las pruebas funcionales; no se sustituyen por capturas.

## Skills

Impeccable aportó contexto Operate, orden funcional antes de estética y detector final. make-interfaces-feel-better aportó objetivos táctiles, foco, proporciones, feedback y moderación de movimiento. Se mantuvo CSS/Leaflet nativo, sin instalar dependencias ni GSAP.

El detector conservó 13 avisos advisory sobre colores/radios/tamaños locales; no hay hallazgos bloqueantes. La salida completa está en evidence/design-detector.json. Algunos corresponden al catálogo/sidecar desactualizado respecto de DESIGN.md, no a un fallo visual oculto. No se presenta una revisión técnica como aprobación del usuario. El sidecar puede actualizarse con `document` conservando DESIGN.md; el ajuste opcional buildPath para futuras landings no afecta esta app Operate y no se cambió.

## Riesgos y pendientes

- Validación física en iPhone/Android y trackpad real, VoiceOver/TalkBack y revisión manual de movimiento a cámara lenta. La emulación no equivale a esa aceptación.
- Se corrigió también el recorte de la ventana de vista previa, reproducido tras el reporte de bloqueo en casi todas las pantallas. La ventana nativa ya se verificó; la aceptación del usuario y los teléfonos/trackpad físicos siguen pendientes.
- Mapa oscuro/calor y nuevas series temporales siguen fuera de esta ronda, sin controles falsamente habilitados ni proveedor nuevo.
- Vite conserva avisos heredados: chunk autenticado >500 kB e importación dinámica inefectiva de cityCartography. No se silenciaron ni se cambió autenticación para ocultarlos.
- La vista previa requiere el Mac y backend desechable local activos. Comparte datos ENSAYO con ese laboratorio; no es una publicación ni un entorno operativo.

## Protección y reversión

Se respaldaron 1690 archivos de la V2, incluidos cambios sin commit, y se restauraron en un directorio vacío verificando cada SHA-256. Archivo:

`/Users/joseescobar/Documents/NEXXT/.local/recovery/map-ux-polish-v3/v2-source.tar.gz`

SHA-256: `82c180b76ccd294c39aff0dbeebb1e2cc09a93641a89c99a52d8d4888974439f`.

La restauración verificable está en `verified-restoration` junto al archivo. Incluye código y evidencia previa; no sustituye un respaldo de DB, fotos/secretos de Cloud ni incluye caches/dependencias instaladas. Los manifiestos de paquetes se conservaron.

`python3 tools/polish-lab/preservation.py` comprueba archivo, restauración, los nueve worktrees previos, sus HEAD/estado Git y los archivos protegidos. No cambiaron GPS, Auth, RLS, migraciones, Worker, sincronización, fotografías, formulario de campo o contratos de datos.

Para volver, usar el worktree V2 intacto en `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refinement-v2` y su URL `https://127.0.0.1:5465`. Cerrar solo Chrome V3 y terminar solo sus procesos preview/serve, verificando comando y PID en `.local/map-ux-polish-v3`; conservar V2 y backend compartido. No se necesita reset, clean ni sobrescribir archivos. Si se usa el tar, verificar SHA y extraer únicamente en otro directorio vacío.

No hubo operaciones en Supabase Cloud o Cloudflare, modificaciones de datos operativos, commit, push ni despliegue. Esta V3 queda pendiente de la revisión del usuario.
