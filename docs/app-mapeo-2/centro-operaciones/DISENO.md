# Centro de operaciones — evidencia de diseño

Fecha: 10 de noviembre de 2026. Extensión del mundo existente «Plano de trabajo claro», en modo Operate. Este registro describe el resultado implementado; conserva [DESIGN.md](../../../DESIGN.md) y `.impeccable/design.json` sin regenerarlos. No establece una identidad, escala de tokens ni composición global nueva.

## Overview

La hoja blanca enmarcada sobre fondo frío sigue siendo el plano de trabajo. El mapa representa establecimientos únicos; recepción reciente, altas y detalle permiten encontrar una llegada y abrir su evidencia exacta. La firma de esta extensión es recepción → UUID de farmacia → punto maestro → UUID de visita → fotografía privada. La ubicación maestra y el GPS de cada visita permanecen separados.

El contrato persistido en `.impeccable/surfaces/src-features-commercial-office.md` conserva framed-sheet, sistema sans y pizarra/blanco. Es una extensión precisa, code-led, sin comp aprobada ni nueva concept-seed. La revisión final `visual-review.md` tiene `disposition: ship` exclusivamente para los dos arreglos materiales solicitados: primera pantalla de 320 px y señal activa de navegación.

## Colors

La correspondencia se comprueba en `src/styles.css`, `office.css` y `operations.css`; los valores normativos siguen en el frontmatter de DESIGN.md.

| Uso observado | Tokens existentes |
|---|---|
| Exterior frío, hoja y panel de consulta blancos | `ground`, `surface` |
| Texto, título, cifras, agrupaciones neutrales y subrayado activo | `ink` |
| Contexto, fecha de consulta, ayudas y rótulos | `muted` |
| Líneas internas, borde de panel y campo | `border`, `control` |
| Foco y hover de pestaña inactiva | `accent` |
| Disponibilidad con etiqueta y forma propias | `positive`, `office-out`, `office-not-sold`, `office-missing` |

**The Accent Has a Job Rule.** Se conserva: el azul orienta, mientras la selección activa de pestaña se identifica con tinta y subrayado. La ausencia de producto/sabor mantiene neutral el mapa; no se infiere disponibilidad ni se transforma una revisión ausente en agotado.

## Typography

La familia de sistema se hereda sin cargar una fuente externa. Título de pantalla de (24 px), reducido a (22 px) en móvil; secciones de (16 px), filas de recepción de (14 px), datos y contexto principales de (13 px). Corresponden a las familias de roles `headline`, `mobile-headline`, `section-title`, `body` y `data` existentes. Las métricas de esta superficie usan (24 px) y (22 px) en móvil: adaptación local, sin reemplazar los tokens de métricas de la oficina anterior. Búsqueda y período usan (16 px) en móvil. Fechas y cantidades comparables mantienen cifras tabulares.

**The Evidence Is Readable Rule.** Se conserva el mínimo de datos principales del contrato; los auxiliares heredados de (11–12 px), atribución cartográfica y código abreviado de visita no se convierten en una escala nueva para hechos principales.

## Layout

En escritorio, la hoja usa espacio interior de `section` (16 px), mapa flexible y columna de recepción/altas de (368 px), separados por (16 px). Hasta (1100 px), la columna pasa a (320 px). Hasta (800 px), mapa y consulta se apilan; el mapa tiene (340 px) de altura y «Últimas visitas» lleva a recepción. Los streams tienen desplazamiento propio en escritorio; el detalle mantiene retorno dentro de la página. No se igualan sus alturas a la cartografía mediante relleno vacío.

Hasta (600 px), la hoja usa (12 px 16 px), los indicadores pasan a dos columnas y los controles móviles compartidos tienen altura mínima de (44 px). Los filtros avanzados se abren en el flujo de la hoja y conservan las etiquetas y dependencias provincia/ciudad y producto/sabor. Disponibilidad queda deshabilitada hasta elegir producto o sabor.

Hasta (360 px), navegación de cuenta y cierre de sesión se agrupan en «Menú», un `details` con disparador y entradas de al menos (44 px). El encabezado visible se acorta a «Operaciones» y «Actualizar», conservando nombres accesibles completos. «Mapa y actividad» se muestra como «Mapa» con el mismo nombre accesible. En la captura final de (320 × 844 px), la cartografía comienza aproximadamente en y=550 y Ecuador con sus grupos se reconoce en la primera pantalla. Menú, búsqueda, período, Filtros, Limpiar y Últimas visitas siguen identificables. Las capturas de 390/768/1440 px conservan jerarquía y mapa.

## Elevation & Depth

**The Flat Work Surface Rule.** Se conserva: hoja, métricas, mapa y filas se separan por borde, tono y espacio. El menú compacto superpuesto usa una sombra suave local (`0 8px 20px rgb(32 48 62 / .12)`), coherente con la función de superposición incumbente; no es un token global nuevo ni una sombra de panel.

## Shapes

Los campos y el disparador de menú corresponden a `rounded.control` (4 px); panel de consulta y mapa a `rounded.panel` (8 px); marco de escritorio a `rounded.sheet` (16 px). En móvil la hoja elimina esquinas y margen lateral. Pestañas y filas conservan uniones rectas; no se introducen tarjetas métricas flotantes.

## Components

La pestaña activa usa `aria-current`, tinta y borde inferior. En ambas parejas —Mapa/Indicadores y Actividad reciente/Farmacias— el hover inactivo cambia a azul sin mostrar el borde activo; el foco visible usa contorno azul de (3 px) con separación de (3 px). El render final muestra una única pestaña subrayada por pareja. La captura acredita apariencia; la interacción de ambas vistas procede de las pruebas aportadas.

La búsqueda directa cubre nombre, ciudad, dirección o cadena. «Ver en mapa» y «Ver detalles» conservan los UUID de farmacia y visita. `PharmacyDetail` consulta la visita exacta independientemente de la primera página del historial, comprueba su pertenencia a la farmacia y la abre destacada. La foto permanece dentro de esa visita y solicita autorización al abrirse, con estados de espera/error y reintento; la captura de la imagen de ensayo no prueba por sí sola permisos. Si falta ubicación maestra, se explica y no se copia el GPS de una visita.

El usuario confirmó aplicar el período también a Actividad reciente, por recepción para incluir visitas antiguas recién sincronizadas. Se conservan tres fechas distintas, en UTC−5:

| Área | Hecho temporal |
|---|---|
| Actividad reciente | `received_at`, recepción del servidor; etiqueta «Recibida» diferenciada de «Visita» cuando sus instantes difieren. |
| Indicadores de visitas e impulsadores | `recorded_at`, fecha declarada de visita. |
| Farmacias recién creadas | `created_at`, alta del establecimiento. |

El período no oculta establecimientos del mapa general; hacerlo requiere «Solo farmacias con visitas en el período». La selección exacta usa el mapa general y el punto maestro. Disponibilidad conserva la última revisión conocida hasta el fin, incluso anterior al inicio. El historial completo permanece independiente de filtros del panel. Errores, carga y vacíos son estados distintos; lo desconocido no se presenta como cero. Entrada, foco/visibilidad, reconexión y Actualizar disparan reconsulta.

## Do's and Don'ts

- Do conservar tokens y reglas del sistema incumbente; esta composición queda limitada al Centro de operaciones.
- Do distinguir recepción, visita, alta y ubicación maestra tanto en texto como en navegación a evidencia.
- Do mantener un único indicador activo y los accesos móviles compactos con foco visible.
- Don't promover auxiliares de 11–12 px, métricas locales o sombra del menú a nuevos tokens globales.
- Don't convertir un dictamen visual o una fotografía sintética en aceptación física, productiva o de permisos.

La evidencia revisada incluye PRODUCT.md, DESIGN.md, sidecar, contrato de superficie, `OperationsWorkspace.tsx`, `operations.css`, `OfficeFilters.tsx`, `PharmacyDetail.tsx` y reglas compartidas pertinentes. Se abrieron los siete renders estáticos finales del paquete local `.local/admin-map-ux-20261110/review/`: `overview-1440.png`, `overview-768.png`, `overview-390.png`, `overview-320.png`, `activity-mobile.png`, `photo-mobile.png` y `advanced-mobile.png`. Los cuatro primeros son viewports completos de (844 px) de alto; los últimos muestran estados móviles desplazados. Se contrastaron `visual-review-packet.md`, `visual-review-initial.md` y `visual-review.md`; no se abrió navegador ni se repitieron detector o pruebas funcionales en esta documentación.

Las capturas usan contorno local con atribución porque las teselas OSM se bloquearon deliberadamente en automatización; no prueban su descarga. La foto es ENSAYO. El paquete aporta 283 unitarias, ocho recorridos reales con Chromium/WebKit y backend local aislado; GPS/foto son sintéticos. Taste informa 0 FAIL y 1 WARN de alturas distintas justificadas por mapa y streams. El detector aportado devuelve `[]`. Estas evidencias se registran, sin declarar que este pase las volvió a ejecutar.

Drift no canonizado ni reparado: DESIGN.md y sidecar describen principalmente la oficina precedente; el sidecar conserva su fecha y snippets anteriores, y el paquete advierte metadatos/buildPath heredados cuya vigencia no se certifica aquí. La adaptación local queda documentada en este archivo, sin refresco incidental del sistema ni de sus metadatos. También permanece el límite de texto auxiliar pequeño ya declarado en DESIGN.md.

Alcance real: revisión en rama y laboratorio local separados, datos ficticios y sin publicación de esta mejora; no hay cambios Cloud autorizados por este dictamen. No se añade evidencia de hardware. La confirmación del usuario sobre GPS/cámara del iPhone corresponde al piloto anterior. Siguen pendientes revisión del usuario, recorrido físico del diseño nuevo en iPhone/Android, rendimiento con volumen representativo y autorización separada de publicación. El `ship` final resuelve exclusivamente los dos hallazgos visuales puntuados y no sustituye esas aceptaciones.
