<!-- ARCHIVO HISTÓRICO: captura íntegra del DESIGN.md previo a la reconciliación V5. Las menciones de aprobación o composición describen ese documento; no son el contrato vigente. Ver DESIGN.md y DIRECCION.md V5. -->

---
name: "APP MAPEO 2.0"
description: "Oficina verde Operate; sistema heredado conservado y delimitado."
colors:
  accent: "#105c46"
  accent-soft: "#e8f3ee"
  ground: "#f5f7f6"
  surface: "#fff"
  raised: "#f8faf9"
  ink: "#1c2924"
  muted: "#596760"
  active: "#e8f3ee"
  border: "#e4eae6"
  control: "#a4b3aa"
  positive: "#17684c"
  positive-soft: "#e8f3ee"
  office-missing: "#66716c"
  office-out: "#b42332"
  explorer-out: "#bd4638"
  office-not-sold: "#475569"
  search-hover: "#0b4937"
  out-soft: "#fff0f1"
  not-sold-soft: "#edf1f5"
  legacy-accent: "#245f88"
  legacy-accent-soft: "#eef5fa"
  legacy-ground: "#f1f5f7"
  legacy-surface: "#ffffff"
  legacy-raised: "#f7f9fa"
  legacy-ink: "#20303e"
  legacy-muted: "#526473"
  legacy-active: "#e3eaee"
  legacy-border: "#e2e8ed"
  legacy-control: "#a5b4c0"
  legacy-warning: "#80551b"
  legacy-warning-soft: "#fbf1dd"
  legacy-positive: "#286246"
  legacy-positive-soft: "#e8f3ed"
  legacy-office-missing: "#687681"
  legacy-office-out: "#95621b"
  legacy-office-not-sold: "#984948"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "26px"
    fontWeight: 650
    lineHeight: 1.2
    letterSpacing: "-.65px"
  mobile-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "20px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  compact-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "21px"
    fontWeight: 650
    lineHeight: 1.25
    letterSpacing: "-.5px"
  detail-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "20px"
    fontWeight: 600
    lineHeight: 1.35
    letterSpacing: "-.02em"
  section-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "17px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-.02em"
  feed-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "15px"
    fontWeight: 600
    lineHeight: 1.5
    letterSpacing: "-.2px"
  body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  data:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  field-label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  metric:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "26px"
    fontWeight: 600
    lineHeight: 1.3
  map-count:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1
  legacy-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  legacy-entry-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  legacy-mobile-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "22px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  legacy-section-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.5
  legacy-detail-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.4
  legacy-body:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "14px"
    fontWeight: 400
    lineHeight: 1.5
  legacy-data:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.5
  legacy-field-label:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "13px"
    fontWeight: 500
    lineHeight: 1.5
  legacy-office-metric:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1.25
  legacy-office-metric-leading:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "34px"
    fontWeight: 500
    lineHeight: 1
rounded:
  control: "8px"
  panel: "12px"
  dialog: "16px"
  legacy-control: "4px"
  legacy-panel: "8px"
  legacy-sheet: "16px"
spacing:
  1: "4px"
  2: "8px"
  3: "12px"
  4: "16px"
  5: "20px"
  6: "24px"
  legacy-tight: "4px"
  legacy-label: "6px"
  legacy-control: "8px"
  legacy-compact: "12px"
  legacy-section: "16px"
  legacy-panel: "20px"
  legacy-gap: "24px"
  legacy-tabs: "28px"
components:
  button-search:
    backgroundColor: "{colors.accent}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-search-hover:
    backgroundColor: "{colors.search-hover}"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  input-search:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 10px 8px 38px"
  nav-active:
    backgroundColor: "{colors.active}"
    textColor: "{colors.accent}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "10px 12px"
  filter-chip:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
  account-dialog:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.dialog}"
    padding: "20px"
  status-available:
    backgroundColor: "{colors.positive-soft}"
    textColor: "{colors.positive}"
    padding: "3px 7px"
  cluster:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    width: "36px"
    height: "34px"
    typography: "{typography.map-count}"
  legacy-button-primary:
    backgroundColor: "{colors.legacy-ink}"
    textColor: "{colors.legacy-surface}"
    typography: "{typography.legacy-body}"
    rounded: "{rounded.legacy-control}"
    padding: "8px 12px"
  legacy-button-primary-shared:
    backgroundColor: "{colors.legacy-ink}"
    textColor: "{colors.legacy-surface}"
    typography: "{typography.legacy-body}"
    rounded: "{rounded.legacy-control}"
    padding: "10px 16px"
  legacy-button-primary-shared-hover:
    backgroundColor: "#30485b"
  legacy-button-secondary:
    backgroundColor: "{colors.legacy-surface}"
    textColor: "{colors.legacy-ink}"
    typography: "{typography.legacy-body}"
    rounded: "{rounded.legacy-control}"
    padding: "8px 12px"
  legacy-input-office:
    backgroundColor: "{colors.legacy-surface}"
    textColor: "{colors.legacy-ink}"
    typography: "{typography.legacy-body}"
    rounded: "{rounded.legacy-control}"
    padding: "8px 10px"
  legacy-nav-office-active:
    backgroundColor: "transparent"
    textColor: "{colors.legacy-ink}"
    padding: "10px 0"
  legacy-filter-chip:
    backgroundColor: "{colors.legacy-raised}"
    textColor: "{colors.legacy-ink}"
    rounded: "{rounded.legacy-control}"
    padding: "4px 8px"
  legacy-panel:
    backgroundColor: "{colors.legacy-surface}"
    textColor: "{colors.legacy-ink}"
    rounded: "{rounded.legacy-panel}"
    padding: "20px"
  legacy-office-sheet:
    backgroundColor: "{colors.legacy-surface}"
    textColor: "{colors.legacy-ink}"
    rounded: "{rounded.legacy-sheet}"
    padding: "24px"
  legacy-office-tooltip:
    backgroundColor: "{colors.legacy-surface}"
    textColor: "{colors.legacy-ink}"
    typography: "{typography.legacy-data}"
---
# Design System: APP MAPEO 2.0
## Overview

**Creative North Star: "Centro de inteligencia comercial geográfica"**

La oficina es un plano de trabajo verde grisáceo: mapa real dominante, superficies blancas, tinta oscura y selección verde contenida. La jerarquía permite consultar durante sesiones largas y enlazar una recepción con su farmacia, visita y evidencia exactas. La identidad conserva APP MAPEO 2.0 y utiliza geometría SVG propia para marca e iconos.

Este mundo corresponde a la base de diseño en revisión, code-led y modo Operate; la V2 no cuenta con aprobación visual del usuario: la familia sans del sistema es una decisión explícita, sin fuente remota ni display independiente. Su ámbito es `.visual-office` para administrador/supervisor; campo, acceso, cuentas y administración de catálogos mantienen el sistema anterior. Los tokens `legacy-*` conservan sus valores previos y describen ese ámbito, no variantes verdes intercambiables.

**Key Characteristics:**
- Verde profundo para acción y selección; mapa general neutral sin variante.
- Navegación lateral en escritorio y tres destinos inferiores en móvil.
- Densidad compacta, cifras tabulares y filas con dos tiempos distinguibles.
- Bordes suaves y profundidad reservada a marcadores y superposiciones.

Extracción final del código y de once capturas locales abiertas en esta pasada; no es una propuesta pendiente. La autorización del rediseño permite reconciliar el DESIGN azul anterior conservando las decisiones heredadas bajo prefijo explícito. Referencia de alcance: `.impeccable/surfaces/src-features-commercial-office.md`. La relación de evidencia y sus límites está en `docs/app-mapeo-2/visual-refresh/SISTEMA_VISUAL.md`.

## Colors

Verde corporativo profundo sobre blancos ligeramente verdosos, con tinta de alto contraste y estados comerciales separados.

### Primary
- **Verde de acción** (`accent`): Buscar, selección de navegación, foco y elementos activos.
- **Verde de selección** (`accent-soft`, `active`): fondos suaves de navegación, selección y hover contextual.
- **Verde de acción presionada por puntero** (`search-hover`): hover exclusivo del botón Buscar.

### Secondary
- **Verde de disponibilidad** (`positive`, `positive-soft`): estado Disponible; se acompaña de texto y círculo.
- **Coral de agotado** (`office-out`, `out-soft`): Agotado con rombo y etiqueta; el ámbar queda reservado para advertencias reales.
- **Gris frío de no comercializa** (`office-not-sold`, `not-sold-soft`): No comercializa con cuadrado y etiqueta; no implica alerta.

### Neutral
- **Plano de trabajo** (`ground`): fondo continuo del área y rail.
- **Superficie** (`surface`): mapa, filtros, filas, paneles y campos.
- **Superficie secundaria** (`raised`): selección de visita, altas y hover general.
- **Tinta** (`ink`): texto principal, marcadores generales y clusters.
- **Contexto** (`muted`): etiquetas y texto secundario.
- **División** (`border`): uniones, filas y bordes de panel.
- **Contorno** (`control`): campos y botones secundarios.
- **Información ausente** (`office-missing`): círculo hueco Sin información.

**The Scoped World Rule.** Aplicar el mundo verde dentro de la oficina; conservar el sistema heredado en acceso, campo, cuentas y catálogos.

Los aliases `active`, `positive-soft` y `accent-soft` coinciden por implementación; no implican una nueva rampa. `--accent-secondary` está declarado pero sin consumo en los componentes inspeccionados: no se convierte en token normativo de uso. Los colores `legacy-*` conservan el azul, pizarra y estados previos de `src/styles.css` y de la base heredada; no deben teñir el mapa verde ni usarse como sustituciones automáticas. Los rótulos de atribución y escala de Leaflet conservan algunos literales de tinta heredada; son integración cartográfica, no otro acento de marca.

## Typography

**Body Font:** sans de sistema de la plataforma, compartida con títulos y controles. La pila exacta está en el frontmatter y corresponde a `--office-font`. No hay fuentes remotas, familia display independiente ni nueva dependencia. El identificador técnico de visita puede conservar `code` sin convertir monospace en una familia de marca.

**Character:** compacta, operativa y legible; jerarquía por tamaño, peso y separación. Datos comparables y cantidades usan cifras tabulares.

### Hierarchy
- **Headline / Mobile headline / Compact headline:** título de pantalla y ajustes en los tramos móvil y estrecho.
- **Detail title:** nombre de farmacia y título del diálogo.
- **Section title / Feed title:** indicadores y cabeceras de consulta; el feed aumenta en móvil.
- **Body:** texto general, controles y nombre de la farmacia recibida.
- **Data / Field label:** hechos, tiempos, búsqueda, período, filas y etiquetas principales.
- **Metric:** indicadores compactos; en móvil adoptan el tamaño de `compact-headline` y en el tramo más estrecho el de `detail-title`, conservando su peso propio.

**The Evidence Is Readable Rule.** Los hechos operativos usan la escala de datos o superior; el texto auxiliar pequeño existente no define una escala para nuevos hechos.

No canonizado como nueva escala: existen rótulos de (11–12 px), incluidos descriptor de marca, navegación auxiliar, pie cartográfico y algunos estados/etiquetas de detalle. Las variables `--office-type-caption` y `--office-type-meta` registran esa implementación, pero no autorizan nuevos hechos operativos pequeños. La decisión sans operativa fue pedida; no se presenta una tipografía de sistema como voz display expresiva. Las jerarquías `legacy-*` describen exclusivamente la interfaz previa.

## Layout

Escritorio: rail adhesivo de (224 px), área flexible y gutters de (24 px). A (1440 px), los (1216 px) de trabajo dejan (1168 px) útiles: mapa de (812 px), separación de (20 px) y consulta de (336 px). La cabecera, búsqueda y período preceden a una sola franja de cuatro métricas. Visitas y Farmacias ocultan esa franja para dar lugar a registros; Indicadores conserva los valores y distribuye sus paneles en dos columnas.

A (1100 px) o menos, el rail se sustituye por cabecera y menú de cuenta; el lateral pasa a (310 px). A (900 px) se apilan mapa y consulta y se elimina el scroll interior del feed. A (600 px) aparece la barra inferior fija Mapa/Visitas/Farmacias, con inset seguro y padding de contenido que reserva su altura. Se usan gutters de (16 px), reducidos a (12 px) hasta (360 px); búsqueda ocupa la fila y período comparte la siguiente con filtros y limpiar. Los indicadores forman dos columnas. Los detalles regresan a la vista/panel de origen y recuperan el foco.

El mapa usa `clamp(390px,56dvh,660px)` en escritorio, (380 px) en el tramo apilado y (310 px) en móvil. La escala de espacios se extrae de `--office-space-1` a `--office-space-6`; sobreviven ajustes locales de geometría, no un segundo sistema de separación. Los aliases `--office-radius`, `--office-control-radius` y `--office-space` conservan los mismos valores consolidados.

Legado: acceso/campo/cuenta/catálogos conservan el marco y controles anteriores. La base compartida mantiene rail de (216 px), cabecera de (64 px), hoja con margen de (8 px), columna de registro de (760 px) y formulario de acceso de (420 px), según su superficie. No aplicarles los quiebres o el rail de oficina por inferencia.

## Elevation & Depth

La profundidad combina tono y borde suave. Paneles, métricas y filas permanecen planos; clusters, tooltip y diálogo se elevan sobre cartografía o contenido. Los valores exactos están en `extensions.shadows` del sidecar, extraídos de variables reales; el selector avanzado conserva su sombra heredada. No existe prohibición de sombra global.

### Shadow Vocabulary
- **Marker:** sombra corta para cluster cartográfico.
- **Tooltip:** sombra compacta para etiqueta temporal.
- **Dialog:** sombra amplia bajo el menú modal, con backdrop oscuro translúcido.
- **Select popup:** sombra heredada del selector buscable; no redefine el panel principal.

**The Working Plane Rule.** Separar superficies de trabajo con borde y tono; reservar la sombra para un elemento elevado sobre otro plano.

## Shapes

Esquinas moderadas: controles `control`, paneles `panel` y diálogo `dialog`. Las pestañas y filas comparables conservan borde recto; los chips de estado tienen un ajuste local de (5 px), las regiones del mapa de (6 px) y las marcas semánticas mantienen sus propias geometrías. No convertir esos ajustes en una escala de contenedores nueva. Bordes de (1 px) y líneas internas organizan sin cajas decorativas anidadas.

Disponible usa círculo, Agotado rombo, No comercializa cuadrado y Sin información círculo hueco. El cluster es circular y muestra cantidad; la selección añade anillo verde y no cambia coordenadas. Los iconos son SVG de trazo redondeado consistente; la marca es geometría de mapa propia, no copia del referente.

## Components

### Buttons
Buscar usa verde y texto blanco, con hover más oscuro; Actualizar, Limpiar y acciones de fila usan superficie clara y contorno. La base de oficina conserva padding (8 px 12 px), mínimo general de (44 px), radio `control` y foco verde de (3 px) con separación de (3 px). Algunas acciones compactas desktop declaran (40 px); en móvil llegan a (44 px). Los chips de filtro heredan también el mínimo general de oficina. El botón de aplicar filtros heredado conserva tinta; no todo botón es verde.

Las transiciones se limitan a color de fondo, borde y texto: duración y curva exactas en `extensions.motion`. `prefers-reduced-motion` elimina transición, animación y desplazamiento suave dentro de oficina. No se añade movimiento continuo al mapa.

### Chips
Filtros aplicados sobre `raised`, borde suave y SVG de quitar, con reflujo de etiquetas. La etiqueta de disponibilidad combina fondo de estado, texto y geometría. Su texto pequeño existente no se promueve a escala principal de datos.

### Cards / Containers
Paneles blancos con borde `border` y radio `panel`. El padding depende del contenido: consulta, filtros e indicadores comparten el ritmo, pero no un único interior universal. Métricas forman una franja subdividida; los paneles del dashboard reúnen grupos comparables. No convertir cada número o fila en tarjeta elevada.

### Inputs / Fields
Fondo blanco, texto de tinta y contorno de control. Búsqueda incorpora icono propio y espacio lateral; selectores conservan etiqueta visible y caret de acento. En móvil búsqueda/período usan (16 px) para evitar zoom de foco. El selector avanzado mantiene popup, búsqueda, selección y Escape; deshabilitado usa tono secundario. Carga, error y ausencia se mantienen distinguibles en texto.

### Navigation
Rail con icono/texto, selección suave y verde, cuatro destinos reales y gestión separada. En móvil, Mapa/Visitas/Farmacias abajo; Indicadores y cuenta en menú. Solo admin ve Equipo y catálogos, que abre administración existente. No hay funciones nuevas implícitas. Las pestañas locales usan subrayado verde, con foco visible. El diálogo nativo conserva cierre y navegación por teclado.

### Reception, map and evidence
La fila de recepción distingue Visita y Recibida y ofrece Ver en mapa y Ver detalles. En escritorio compara columnas; en móvil se apila. La selección enlaza UUID de farmacia/visita con el punto maestro y la evidencia privada exacta; regreso describe el destino y restaura contexto/foco, con fallback lógico. El mapa general permanece neutral sin variante; los clusters agrupan establecimientos, sin fusionar sus identidades. Fotos conservan proporción, radio de control y contorno interior tenue, dentro de su visita autorizada.

## Do's and Don'ts

### Do:
- Do mantener el verde de acción y selección dentro del ámbito de oficina.
- Do acompañar disponibilidad con texto y geometría, conservando el estado general neutral.
- Do usar cifras tabulares y separar fecha de visita de recepción.
- Do conservar foco visible, regreso al contexto y navegación móvil Mapa/Visitas/Farmacias.
- Do permitir que nombres largos y filas móviles crezcan sin desplazamiento horizontal.

### Don't:
- Don't atribuir el mundo verde a campo, acceso, cuentas o catálogos.
- Don't convertir disponibilidad en inventario, ventas o porcentajes sin denominador.
- Don't promover rótulos auxiliares pequeños a la escala de hechos principales.
- Don't reproducir una marca ajena ni convertir la fotografía de ensayo en asset del producto.


## Refinamiento visual v2

Conserva el mundo Operate verde y sus rutas. Los cuatro estados comerciales conservan significado y cálculo: círculo verde Disponible, rombo coral Agotado, cuadrado gris frío No comercializa y círculo hueco Sin información. El ámbar solo se utiliza en advertencias heredadas con condición real.

Los grupos usan una marca redondeada de 30 px (ancho adaptable a cifras largas) dentro de objetivo de 48 px; los puntos tienen objetivo de 44 px. La coalescencia de símbolos cercanos conserva las sumas de grupos disjuntos devueltos por servidor. Su centroide ponderado pertenece solo al símbolo agregado, nunca a un maestro. El explorador mantiene cada UUID, los límites originales, la paginación y el contexto al regresar de la ficha. No hay dispersión de coordenadas.

La selección conserva contorno verde y aria-pressed; solo su localización puede emitir dos pulsos de 850 ms. Centrado máximo 300 ms y ausencia de movimiento con prefers-reduced-motion. Los skeletons estructurales tienen dos ciclos de 900 ms, cesan después y distinguen carga de error, ausencia y cero real. Su CSS se limita a office-shell para conservar la variante anterior de oficina.

Capas es un disclosure con Mapa claro OSM y un checkbox funcional para los contornos locales existentes. Oscuro y densidad se identifican como evaluación pendiente, sin controles falsamente habilitados. Los gráficos siguen siendo barras comparativas con cifras accesibles y acciones de filtro explícitas; no se agrega una serie temporal sin contrato.

Evidencia, revisión independiente, métricas, comparación y reversión: docs/app-mapeo-2/visual-refinement-v2/INFORME.md.


## V3 — pulido funcional y cartográfico, pendiente de revisión del usuario

La página es propietaria del scroll de actividad, altas, listados y ficha: no max-height ni overflow auto/contain en esos paneles. La sidebar, las opciones de listbox y el diálogo conservan únicamente su desplazamiento necesario. El mapa mantiene interacción propia y el documento conserva acceso al último dato y acción.

Pin individual: SVG geométrico propio de 32×38 px, con punta geográfica y objetivo 44×48 px; anclaje Leaflet [22,42] coincidente con la punta. Silueta neutra para mapa general. Círculo/check Disponible, rombo/guion Agotado, cuadrado/barra No comercializa y círculo hueco/interrogación Sin información al filtrar producto/sabor. Contorno de selección persistente sin cambiar el color comercial. Clusters: contador tabular de 16 px sobre superficie clara con contorno y dos planos, objetivo48 px, cara mínima36×34 px ampliable según cifras. La colisión utiliza el centro visual del pin; no cambia GPS ni conteos.

Filtros rápidos: Ciudad, Cadena, Producto y Disponibilidad en escritorio; Ciudad y Producto en móvil. Período sigue separado. Provincia, impulsador, sabor, fechas y modalidad de actividad permanecen en el panel avanzado. Chips incluyen búsqueda y visibilidad de actividad; se eliminan individualmente con sus dependencias explícitas. El resultado proviene de overview, incluidos establecimientos sin coordenadas. No se ofrecen sectores sin contrato.

Móvil: cabecera de una línea y botón de actualizar con nombre accesible, sin repetir los KPI delante del mapa; los cuatro valores siguen en Indicadores. Acceso Indicadores junto al conteo y salto regional compacto. El detalle conserva filtros, búsqueda, centro/zoom de mapa, posición de documento y foco. Una ubicación seleccionada ausente de los puntos filtrados se marca solo como referencia neutral, sin sumarla ni cambiar filtros.

Dashboard: barras comparativas, paneles que ajustan al contenido y padding proporcionado. No series temporales, inventario ni métricas nuevas. El último dato queda por encima de la navegación móvil con espacio seguro. La corrección no modifica autenticación, GPS, RLS, sincronización o fotografías privadas. Evidencia textual y pruebas: docs/app-mapeo-2/map-ux-polish-v3/INFORME.md.


## V4 — mapa inteligente, pendiente de revisión del usuario

La nueva dirección aprobada pide marcadores circulares. La variante moderna usa SVG de 32×32 con objetivo44×44 y anclaje[22,22]; la coordenada coincide con su centro. Los símbolos interiores y los colores existentes conservan Disponible, Agotado, No comercializa y Sin información. La oficina anterior no activa esta variante.

Las agrupaciones muestran centro numérico tabular y un círculo de48px en objetivo52×52. Con variante inequívoca, el anillo SVG de radio20 y trazo6 representa proporciones exactas de farmacias por estado; sin contexto es neutral. Se comprueba suma de estados=count y valores enteros no negativos: datos incompletos no dibujan un anillo. La coalescencia moderna usa intersección de objetivos cuadrados de52px para impedir solapamientos diagonales. El centro ponderado pertenece al grupo; GPS y UUID maestros no cambian.

Producto y Sabor quedan visibles en filtros rápidos; Disponibilidad aparece en móvil al elegirlos. Una consulta SELECT ya autorizada por RLS obtiene el conteo exacto del catálogo, incluidos históricos inactivos para oficina, con una fila como descriptor. Solo count=1 permite colorear y filtrar estado. Si coinciden varios sabores se requiere precisar uno; si aún coinciden presentaciones, se mantiene neutral y se explica el límite. El contrato actual no permite separar esas presentaciones: no se adivina ni se cambian APIs/DB. Chips, búsqueda, período general y regreso se preservan. Se hereda la corrección de scroll y viewport:null de la ventana de revisión.

Evidencia textual: docs/app-mapeo-2/map-intelligence-v4/INFORME.md. Ninguna captura comparativa es entregable principal. No cambia el mundo visual de dashboard, campo o administración; no hay nuevas librerías ni animaciones continuas.
