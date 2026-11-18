# APP MAPEO 2.0 — mapa inteligente V4

Vista previa local: **https://127.0.0.1:5469** · redirección **http://127.0.0.1:5265**. Rama `codex/app-mapeo-2-map-intelligence-v4`. Base: V3 funcional más reciente, conservados sus 1733 archivos y todos sus cambios sin commit. La versión queda pendiente de revisión del usuario; las decisiones de esta ronda no equivalen a aprobación visual completa ni autorización de publicación.

Entrega textual. Las capturas son únicamente QA interno; no se entrega una galería comparativa.

## Mapa al ingresar

**Antes:** el mapa general era neutral, pero la silueta V3 era un pin con punta. El usuario pidió marcadores circulares para esta ronda.

**Ahora:** círculo SVG propio de 32×32 px en un objetivo 44×44 px, anclado por su centro a la coordenada real. Conserva contorno, sombra discreta, foco y selección. El mapa inicia sin producto por defecto, con cantidades de farmacias únicas.

**Beneficio:** se diferencia un establecimiento de un grupo sin atribuirle un estado comercial global ni mover su ubicación para separar símbolos.

**Verificación:** pruebas del anclaje/símbolo, inicio neutral en Chromium y WebKit, selección por UUID, GPS compartido y objetivos táctiles. La variante anterior de oficina sigue sin activar la presentación moderna.

## Producto, sabor y presentación

**Antes:** el RPC admite nombre de producto y sabor; si coinciden varias variantes, elige una revisión coincidente. Ese resultado no demuestra un estado único de todas las presentaciones.

**Ahora:** Producto está visible y Sabor aparece en los filtros rápidos al elegirlo. Antes de colorear se consulta el conteo exacto del catálogo autorizado por RLS. Una única coincidencia identifica producto, sabor y presentación; entonces se actualizan automáticamente pines, anillos y leyenda sin abrir farmacias. Dos coincidencias mantienen el mapa neutral y explican cómo precisar el contexto. Carga y error también mantienen neutralidad.

**Beneficio:** el color corresponde a una variante inequívoca. Una fila recibida de una consulta limitada no se confunde con un catálogo completo ni se interpreta una revisión ausente como agotado.

**Verificación:** consultas reales admin/supervisor; el catálogo ficticio tiene Producto A con dos sabores. Elegir naranja identifica una sola presentación. Ambos motores verifican producto amplio neutral, cambio de sabor, error/recuperación y total2 con una sola fila recibida. El conteo es servidor `count=exact`, no longitud de la página.

**Límite real:** si producto+sabor todavía coincide con varias presentaciones, esta versión no puede separarlas con el contrato existente. Conserva neutralidad y deshabilita Disponibilidad. No hay selector de presentación simulado. [Contrato auditado, límite y ampliación propuesta](CONTRATO_Y_LIMITES.md); cualquier cambio de API/DB queda sujeto a autorización previa. El laboratorio actual no contiene esa ambigüedad después de elegir sabor; su protección se probó con una respuesta interceptada solo en el navegador.

## Estados visibles

**Antes:** los estados tenían símbolos en pines y texto en tooltips; el contexto podía abarcar varias variantes.

**Ahora:** para la variante inequívoca se conservan Disponible verde/círculo con check, Agotado rojo/rombo con guion, No comercializa gris azulado/cuadrado con barra y Sin información neutro/círculo hueco con interrogación. La etiqueta accesible del marcador incluye estado, producto y verificación. La leyenda identifica la presentación y la fecha límite cuando existe.

**Beneficio:** una mirada distingue estados; texto, símbolos y etiquetas de foco complementan el color. La selección tiene su propio contorno, sin sustituir el significado comercial.

**Verificación:** selección de variante y agotados en ambos motores; el contrato real compara el estado y fecha con el detalle autorizado. Se conservan última revisión hasta `to`, desempates existentes y conocimiento anterior a `from`. No se añadieron reglas de caducidad, inventario o ventas.

## Agrupaciones multicolor

**Antes:** los clusters mostraban cantidades; los conteos por estado del servidor solo se consultaban como texto.

**Ahora:** contador central y anillo SVG segmentado. Cada segmento ocupa exactamente su proporción de farmacias del grupo. Se utilizan `commercial_office_map.features[].states`, calculados sobre el conjunto completo del servidor. Al unir símbolos cercanos se suman grupos disjuntos y sus estados. Si faltan valores válidos o la suma difiere del contador, no se dibuja una distribución falsa.

**Beneficio:** se ve la composición comercial desde Ecuador nacional sin recorrer farmacias una por una. Un grupo de 50 con20 disponibles,15 agotadas,5 que no comercializan y10 sin información muestra segmentos40/30/10/20 y centro50.

**Verificación:** prueba aritmética/SVG y caso de navegador con esa distribución exacta. Nombre accesible y tooltip enumeran cantidades por estado. La auditoría real compara los agregados con todas las páginas de farmacias y sus UUID únicos. No usa visitas, `overview.product_states` ni una primera página como total. [Detalle del contrato](CONTRATO_Y_LIMITES.md).

## Separación y navegación geográfica

**Antes:** la distancia entre centros visuales no bastaba para impedir que objetivos cuadrados coincidieran en diagonal.

**Ahora:** la coalescencia moderna considera objetivos de 52 px; mantiene contador, distribución y todos los límites originales del grupo. El centro ponderado solo pertenece a una agrupación. Los círculos individuales conservan su centro real. Se mantienen Ecuador, Continente, Galápagos, zoom, capas, exploración paginada, teclado y toque.

**Beneficio:** cada objetivo visible se puede activar sin seleccionar por accidente el vecino. Las farmacias con GPS idéntico siguen siendo establecimientos independientes dentro del grupo.

**Verificación:** comprobación de no intersección de objetivos en 320/390/768/1440, suma de grupos disjuntos, dos UUID con un mismo GPS y recorrido heredado de exploración. Se mantuvieron selección de farmacia, visita exacta, fotos autorizadas, regreso con búsqueda/filtros/encuadre/foco y casos sin coordenadas.

## Filtros rápidos y móvil

**Antes:** Sabor y el filtro comercial móvil exigían ir al panel avanzado. Producto no garantizaba una variante única.

**Ahora:** se mantienen búsqueda, Ciudad y Cadena; Producto y Sabor precisan la variante. Disponibilidad queda habilitada solo con una coincidencia verificada y se muestra también en móvil. Chips permiten quitar filtros individualmente; quitar sabor elimina el estado dependiente. Limpiar recupera el mapa general. Los filtros avanzados conservan provincia, impulsador, fechas y modalidad de actividad.

**Beneficio:** se puede elegir una variante, ver colores, consultar solo agotados y volver al mapa sin perder contexto. La búsqueda conserva nombre, ciudad, dirección y cadena del contrato actual. El período sigue sin ocultar farmacias salvo modalidad expresa de actividad.

**Verificación:** toque, flechas, Escape y foco en ambos motores; chips, limpieza, selección y regreso heredados. QA interno en cuatro anchos, sin overflow horizontal. Los objetivos son al menos44 px; colores y anillos no tienen animación permanente. No hay librerías nuevas.

## Scroll y pantallas de análisis

**Antes:** V3 ya corrigió contenedores internos y el viewport fijo de la ventana de revisión que recortaba contenido.

**Ahora:** se conservan el scroll del documento, padding inferior/áreas seguras y `viewport:null` en la nueva ventana. No se rediseñaron Indicadores, administración o campo.

**Beneficio:** se puede llegar al último dato, fila y acción con una ventana pequeña sin volver a introducir el recorte general.

**Verificación:**32 combinaciones de ocho pantallas y cuatro anchos alcanzan el final con rueda/Fin. La prueba nativa añade24 combinaciones y48 comprobaciones con ventanas reales:1280×673,900×553 y500×633 de contenido. Reproduce además el falso positivo anterior: viewport 900 dentro de ventana 700, pie fuera de la ventana aunque el DOM lo considerase visible. El ancho mínimo nativo de Chrome es500 en este Mac;320/390 se prueban en emulación. WebKit móvil no admite rueda/CDP de Playwright: usa teclado, toque y geometría, con un único caso CDP no aplicable.

## Pruebas, rendimiento y accesibilidad

[Resultados y medidas](VALIDACION.md). La suite funcional completa incluye Auth/roles, formulario de campo, guardado offline y recuperación con el mismo UUID, fotos privadas y rutas de administración. Sus escrituras son exclusivamente ENSAYO en el laboratorio desechable; no datos operativos. Las consultas de contrato y seguridad son de lectura.

Impeccable aportó modo Operate, preservación de la superficie y revisión funcional/visual. make-interfaces-feel-better aportó objetivos táctiles, foco, cifras tabulares, geometría y moderación de movimiento. El detector registra un aviso advisory en un color de contorno geográfico heredado; no hay bloqueantes. No se cambió ese asset por una incidencia estética de esta ronda. La emulación y los nombres accesibles no sustituyen una prueba física con VoiceOver/TalkBack, trackpad o teléfonos reales.

## Archivos de esta ronda

Existentes modificados respecto del snapshot V3: `NationalMap.tsx`, `map-symbol.ts`, `map-layout.ts`, `QuickFilters.tsx`, `OfficeFilters.tsx`, `OperationsWorkspace.tsx`, `repository.ts`, `types.ts`, `eslint.config.js`, `DESIGN.md` y el brief de esta superficie. Dentro de `src/features/commercial-office` se añadieron `cluster-symbol.ts`, `product-context.ts` y `map-intelligence.css`; además, pruebas en `tests/commercial-office/cluster-symbol.test.ts`, laboratorio separado `tools/intelligence-lab/` e informe/evidencia en esta carpeta.

Los cambios de Auth, campo, paquetes y migraciones que aparecen en el estado Git provienen íntegramente de los worktrees heredados y están incluidos en el respaldo; esta ronda no los modifica. `evidence/preservation.json` compara el contenido real, no solo el diff contra HEAD antiguo.

## Protección, reversión y pendientes

Respaldo recuperable: `/Users/joseescobar/Documents/NEXXT/.local/recovery/map-intelligence-v4/v3-source.tar.gz`.

SHA-256: `458b4e9a5459591357b18c6e1d840c1b7aa289ea818fa32c191d5f47a037dd09`. Se restauraron1733 archivos en un directorio vacío y se verificó cada hash antes de editar. Es respaldo de código/evidencia, no un backup de DB o fotos cloud; excluye secretos, dependencias y caches ignorados. Los diez worktrees previos se conservan por HEAD, estado y hashes.

Para volver, usar V3 intacta en `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-map-ux-polish-v3` y `https://127.0.0.1:5467`. Cerrar únicamente la ventana V4 y terminar solo sus procesos tras verificar comando y PID en `.local/map-intelligence-v4`. Conservar el backend compartido y otros servidores. Si se usa el tar, verificar su SHA y extraer en otro directorio vacío; no ejecutar reset/clean ni sobrescribir la V3.

Pendientes: presentaciones ambiguas requieren ampliar el contrato con autorización; la lectura de unicidad y mapa no es un snapshot común ante una edición concurrente del catálogo; pruebas físicas y aceptación del usuario. La vista previa requiere este Mac y el backend ficticio activos. El catálogo real no se presume igual al de ensayo. Se conservan los avisos heredados del build piloto sobre chunk grande e importación dinámica de cartografía.

No hubo cambios en APIs del servidor, SQL, DB/RLS, GPS, Auth, formulario de impulsador, sincronización, fotos operativas, Supabase Cloud o Cloudflare. No hubo commit, push ni despliegue.
