---
name: "APP MAPEO 2.0"
description: "Sistema visual existente y extensión comercial de oficina de Fase 2."
colors:
  accent: "#245f88"
  accent-soft: "#eef5fa"
  ground: "#f1f5f7"
  surface: "#ffffff"
  raised: "#f7f9fa"
  ink: "#20303e"
  muted: "#526473"
  active: "#e3eaee"
  border: "#e2e8ed"
  control: "#a5b4c0"
  warning: "#80551b"
  warning-soft: "#fbf1dd"
  positive: "#286246"
  positive-soft: "#e8f3ed"
  office-missing: "#687681"
  office-out: "#95621b"
  office-not-sold: "#984948"
typography:
  headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "24px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  entry-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "28px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  mobile-headline:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "22px"
    fontWeight: 650
    lineHeight: 1.3
    letterSpacing: "-.5px"
  section-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "16px"
    fontWeight: 600
    lineHeight: 1.5
  detail-title:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "19px"
    fontWeight: 600
    lineHeight: 1.4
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
  office-metric:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "26px"
    fontWeight: 500
    lineHeight: 1.25
  office-metric-leading:
    fontFamily: "-apple-system, BlinkMacSystemFont, \"Segoe UI\", sans-serif"
    fontSize: "34px"
    fontWeight: 500
    lineHeight: 1
rounded:
  control: "4px"
  panel: "8px"
  sheet: "16px"
spacing:
  tight: "4px"
  label: "6px"
  control: "8px"
  compact: "12px"
  section: "16px"
  panel: "20px"
  gap: "24px"
  tabs: "28px"
components:
  button-primary:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  button-primary-shared:
    backgroundColor: "{colors.ink}"
    textColor: "{colors.surface}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "10px 16px"
  button-primary-shared-hover:
    backgroundColor: "#30485b"
  button-secondary:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 12px"
  input-office:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.body}"
    rounded: "{rounded.control}"
    padding: "8px 10px"
  nav-office-active:
    backgroundColor: "transparent"
    textColor: "{colors.ink}"
    padding: "10px 0"
  filter-chip:
    backgroundColor: "{colors.raised}"
    textColor: "{colors.ink}"
    rounded: "{rounded.control}"
    padding: "4px 8px"
  panel:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.panel}"
    padding: "20px"
  office-sheet:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    rounded: "{rounded.sheet}"
    padding: "24px"
  office-tooltip:
    backgroundColor: "{colors.surface}"
    textColor: "{colors.ink}"
    typography: "{typography.data}"
---
# Design System: APP MAPEO 2.0

## Overview

**Creative North Star: "Plano de trabajo claro"**

El sistema existente presenta una hoja blanca enmarcada sobre un fondo frío, con texto pizarra, bordes discretos y controles familiares. La extensión de oficina conserva esa identidad y emplea la densidad para comparar registros y abrir evidencia, sin añadir una identidad de campaña.

El azul orienta enlaces, foco y gráficos; los botones de acción principales usan tinta oscura. El relieve se reserva al menú que se superpone a otros controles. Esta es una extracción del código implementado, no una nueva propuesta visual ni una concept-seed aprobada.

**Key Characteristics:**
- Superficies claras con bordes discretos y un plano de trabajo principal.
- Sistema sans, cifras tabulares y jerarquía compacta.
- Disponibilidad con texto, forma y color; neutralidad antes de seleccionar variante.
- Adaptación móvil con controles táctiles y cambio explícito de mapa/lista.

Fuente de extracción: `src/styles.css`, `src/features/commercial/commercial.css`, `src/features/commercial-office/office.css`, `AuthScreen.tsx`, `CommercialOfficeWorkspace.tsx`, `FilterSelect.tsx` y el tooltip de `node_modules/leaflet/dist/leaflet.css`. Registro del sistema heredado y su extensión terminada; no sustituye una aceptación física ni el dictamen visual independiente. Las cifras del frontmatter son normativas; el CSS sigue siendo la fuente de implementación. No había un DESIGN.md previo que reemplazar.

## Colors

Paleta fría de superficies blancas y pizarra, con azul funcional y colores de estado contenidos.

### Primary
- **Azul de orientación** (`accent`): enlaces, foco, barras de datos y acentos existentes.
- **Azul suave** (`accent-soft`): selección contextual en resultados del registro móvil.

### Secondary
- **Verde de confirmación** (`positive`, `positive-soft`): resultado positivo y disponibilidad declarada.
- **Ámbar de advertencia** (`warning`, `warning-soft`): recuperación, conexión y avisos; no sustituye el ámbar específico de agotado.
- **Ámbar de agotado** (`office-out`): estado Agotado y sus barras.
- **Rojo apagado de no comercializa** (`office-not-sold`): estado No comercializa y sus barras.

### Neutral
- **Fondo frío** (`ground`): exterior de la hoja.
- **Blanco de superficie** (`surface`): hoja, controles y evidencia.
- **Blanco elevado** (`raised`): fondos secundarios, hover de fila y chips.
- **Tinta pizarra** (`ink`): texto principal, acción primaria, navegación activa y marcador general.
- **Pizarra secundaria** (`muted`): contexto y etiquetas secundarias.
- **Selección gris azulada** (`active`): navegación seleccionada y selección de texto.
- **Línea suave** (`border`): divisiones internas y contenedores.
- **Línea de control** (`control`): borde de campo y estados deshabilitados.
- **Gris de información ausente** (`office-missing`): Sin información; marcador hueco con contorno.

**The Accent Has a Job Rule.** El azul orienta enlaces, foco y datos; la acción principal se reconoce por tinta sobre blanco.

## Typography

**Body Font:** sistema sans de la plataforma, con Segoe UI y sans-serif como alternativas. No se carga una fuente externa. Los encabezados usan esa misma familia; no existe una tipografía display independiente. El identificador técnico de visita conserva la etiqueta HTML `code`, sin convertirla en una nueva familia de marca.

**Character:** lectura compacta y jerarquía por tamaño, peso y espacio. Los valores comparables emplean cifras tabulares.

### Hierarchy
- **Headline / Entry headline / Mobile headline:** título de pantalla, acceso y ajuste móvil, respectivamente.
- **Section title / Detail title:** secciones de consulta y nombre de farmacia seleccionada.
- **Body:** texto general y controles.
- **Data / Field label:** hechos, estado, leyenda, historial, tooltip y etiquetas de filtro.
- **Office metric / Office metric leading:** indicadores secundarios y farmacia única como primer indicador; en móvil se reducen a (24 px) y (30 px), respectivamente.

**The Evidence Is Readable Rule.** Los hechos principales de farmacia, estado e historia y el tooltip usan la escala de datos; el texto auxiliar menor no autoriza reducir nuevos hechos principales.

No canonizado: aún hay texto auxiliar de (11–12 px), incluidos atribución cartográfica, ayudas, chips, fechas secundarias y algunos rótulos responsive. Se registra como límite de legibilidad pendiente de valorar por el revisor, no como nueva escala de datos para heredar. El uso de system sans es incumbente y funcional; no se promueve una familia de sistema como nueva voz display.

## Layout

El marco compartido dispone navegación lateral de (216 px), cabecera de (64 px) y hoja con margen exterior de (8 px). A (1100 px) se repliega la navegación; a (640 px) desaparecen el borde y las esquinas de la hoja móvil. El registro de campo limita su columna a (760 px); el acceso usa una columna de formulario de (420 px).

La oficina tiene cabecera de (60 px), una hoja con espacio interior de la escala `gap`, cuatro indicadores divididos y una retícula de filtros de cinco columnas. El mapa y la columna de consulta comparten bordes de contenedor: columna lateral de (360 px), separación de la escala `section`, mapa de (410 px) de alto. Desde (1600 px), lateral de (410 px) y mapa de (480 px). Hasta (1100 px), lateral de (310 px), filtros en tres columnas y padding de hoja de la escala `panel`. Hasta (800 px), mapa/listado se apilan. Hasta (600 px), filtros e indicadores se distribuyen en dos columnas, mapa de (340 px), hoja sin esquinas ni margen lateral y controles de al menos (44 px). Mapa/listado alternan explícitamente y el detalle ofrece retorno. El dashboard pasa de tres columnas a dos y después a una; su última columna se redistribuye en el tramo intermedio.

La escala de espacio extraída combina agrupaciones cortas con separaciones de sección. Usa anchuras mínimas flexibles, quiebre de datos largos y reflujo de barras/leyenda. El tooltip tiene anchura intrínseca y un máximo limitado por el viewport; no se fuerza una caja estrecha que corte el nombre.

## Elevation & Depth

La profundidad principal depende de tono, borde y separación. La hoja, los indicadores, las filas y el mapa no requieren una sombra decorativa. El menú de opciones superpuesto conserva una sombra suave observada en el código; los controles de Leaflet eliminan su sombra de caja y el texto de escala elimina su sombra de texto. El tooltip conserva además la sombra compacta propia de Leaflet. No se declara una prohibición global de toda sombra: otras superficies heredadas pueden contener profundidad propia.

### Shadow Vocabulary
- **Menú superpuesto**: sombra exacta conservada en `extensions.shadows` del sidecar; delimita el selector encima de otros controles.
- **Tooltip Leaflet**: sombra compacta heredada de la dependencia; separa una etiqueta temporal de la cartografía, sin convertirla en sombra de panel.

**The Flat Work Surface Rule.** La hoja, los indicadores y las filas se separan con borde, espacio o tono; la sombra del selector indica superposición.

## Shapes

Controles y miniaturas usan esquinas pequeñas (`control`); paneles y contenedores de mapa/detalle usan `panel`; el marco de escritorio usa `sheet`. Las pestañas, las filas y las barras preservan uniones rectas. Bordes de un píxel separan superficies sin cajas anidadas innecesarias.

Los marcadores disponibles son circulares, agotado usa rombo, no comercializa usa cuadrado y sin información usa círculo hueco. Los grupos son círculos con cantidad tabular; no representan una nueva farmacia ni fusionan identidades. La silueta es semántica y siempre tiene una etiqueta textual equivalente.

## Components

### Buttons
Acción sobria y reconocible. Primario de tinta con texto de superficie; secundario blanco con borde de control. Los controles de oficina parten de (38 px) de alto y llegan a (44 px) en móvil; el registro de campo usa (48 px). Hover de oficina oscurece el borde; foco compartido con contorno de azul de (3 px) y separación de (3 px). La variante primaria global, usada en acceso/campo, cambia a `#30485b` en hover; es una variante existente, no un segundo token de marca general. Deshabilitado usa superficie elevada, texto secundario y cursor de indisponibilidad.

### Chips
Filtros aplicados compactos sobre superficie elevada, borde suave y botón de quitar con SVG. Se pueden partir y ocupar varias líneas; su texto auxiliar existente no define la escala de datos. El control de limpiar todo conserva subrayado. En móvil heredan el mínimo táctil de oficina.

### Cards / Containers
La hoja reúne el trabajo; los paneles blancos usan borde discreto. Lista y detalle comparten un contenedor de consulta, con cabecera adhesiva en escritorio y flujo normal en móvil. Los indicadores se separan con líneas internas; no son una colección de tarjetas flotantes.

### Inputs / Fields
Campo claro con borde de control, etiqueta explícita y caret azul. El selector buscable conserva el mismo contorno; el menú superpuesto tiene lista desplazable, opción seleccionada con tono activo y peso reforzado. La selección se refleja en texto, no solo en color. Escape devuelve el foco al disparador; los errores tienen texto y una ruta de reintento. La búsqueda espera (180 ms) antes de consultar; es comportamiento de datos, no un token de animación.

### Navigation
Pestañas de oficina con texto secundario y borde inferior activo de tinta; separaciones abiertas sin pastillas decorativas. La navegación heredada usa fondo activo y peso mayor. El acceso autenticado conserva el formulario existente y los estados de verificación, denegación y recuperación; no implica una nueva identidad visual ni autenticación productiva desplegada.

### Pharmacy state and evidence
Un punto maestro estable y una etiqueta de variante verificada separan identidad y observación. El mapa inicia neutral sin producto/sabor. El historial se despliega en filas con fecha, actor y hechos legibles; las fotos privadas se presentan dentro de su visita, ajustadas al ancho. Estado vacío, consulta y error son mensajes distintos; el error no se dibuja como cero. La cartografía conserva atribución visible. No se añade motion decorativo; el CSS de oficina respeta reducción de movimiento al desactivar desplazamiento suave.

## Do's and Don'ts

### Do:
- Do conservar los tokens compartidos al extender la interfaz de oficina.
- Do acompañar cada estado de disponibilidad con su etiqueta y su forma.
- Do usar cifras tabulares en indicadores, fechas y cantidades comparables.
- Do mantener el foco visible y los controles de oficina de al menos 44 px en móvil.
- Do dejar crecer nombres y datos largos y permitir el retorno del detalle al listado.

### Don't:
- Don't usar color como única señal de disponibilidad.
- Don't convertir el estado general en una disponibilidad inferida.
- Don't propagar texto auxiliar de 11–12 px a hechos principales, historia o tooltips.
- Don't promover a regla global las composiciones locales de mapa/lista o la procedencia Taste.
