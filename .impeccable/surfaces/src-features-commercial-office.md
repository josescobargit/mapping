---
version: 5
slug: "src-features-commercial-office"
primary_target: "src/features/commercial-office/OperationsWorkspace.tsx"
related_targets: ["src/features/commercial-office/geographic-explorer.css", "src/features/commercial-office/QuickFilters.tsx", "src/features/commercial-office/NationalMap.tsx", "src/features/commercial-office/PharmacyDetail.tsx", "src/features/commercial-office/cluster-symbol.ts", "src/features/commercial-office/map-intelligence.css", "src/features/commercial-office/visual-refresh.css"]
---

# Explorador Comercial Geográfico — contrato vigente V5

Modo Operate. Reemplazo explícito de composición V4 dentro de la identidad verde existente; dirección fijada por el usuario, ejecución code-led. No hay comp aprobado, ronda de identidades ni seed: none (brief-pinned). V4 no está aprobada visualmente. V5 permanece pendiente de revisión del usuario. La autorización técnica solo habilita el laboratorio V5 independiente.

## Direction contract

THESIS: Del país a una presentación y sus farmacias, con la cartografía como área de trabajo.

OWN-WORLD: Identidad APP MAPEO existente, superficie clara, tinta oscura, verde de acción y disponibilidad. Agotado usa coral cálido #bd4638 solo en `.explorer-office`; No comercializa conserva gris azulado y Sin información neutro. Sans de sistema: título21px/19px, controles y lectura13–14px, metadatos12px y captions11px acotados. Cifras tabulares. Sin imágenes generadas, fuentes o librerías nuevas. Tokens exactos en DESIGN.md; valores previos y reglas fuera del explorador se conservan.

STORY: Ecuador neutral → Producto → Sabor/Presentación por UUID → Estado y anillos reales → Enfocar resultados → agrupación o farmacia → variante actual con última revisión → historial separado → visita/fotografía exacta → regreso con filtros, viewport, scroll y foco.

FIRST VIEWPORT: Rail80px en escritorio, cabecera compacta, búsqueda y filtros sobre un mapa a todo el ancho disponible. Ningún KPI en Mapa. Panel inicialmente cerrado; se abre por Resultados, búsqueda, Actividad, agrupación o farmacia. Escritorio añade350px al abrir; tablet310px. Hasta700px el panel inferior tiene máximo43dvh, ampliable78dvh, con cierre accesible; sus filtros se recogen al abrirlo para dejar mapa visible. Móvil mantiene tres destinos inferiores y reserva su altura con inset seguro. El mapa puede ampliarse mediante un botón real y restaurarse con Escape.

FORM: Composición obligatoria del encargo V5. Verde existente y superficies limpias, bordes suaves, profundidad discreta y geometría SVG propia. Filtros dependientes: Ciudad/Cadena/Producto/Estado inmediatos en escritorio; Sabor/Presentación al corresponder; móvil prioriza Producto/Estado y los dependientes, con Ciudad/Cadena en Filtros. Chips eliminables con scroll propio. No se inventa un roll ni aprobación posterior por documentación.

SIGNATURE: Contador de farmacias únicas y anillo de composición completa por estado del servidor. Neutro sin variante inequívoca; color automático al resolver UUID. Símbolos distinguen estados además del color. Marcador32px con objetivo44px; cluster44px en objetivo52px. Coordenadas y UUID maestros se conservan, incluso con GPS idéntico. El panel acompaña la consulta, nunca ocupa el mapa desde el inicio.

QUALITY BAR: Mapa ancho y panel inicialmente cerrado en320/390/768/1440. Controles funcionales y objetivos44px; sin overflow horizontal del documento. Panel abre/cierra/amplía, foco y teclado se conservan, final de pantalla/panel alcanzable. Selección exacta por UUID, sin presentación adivinada ni anillos de páginas parciales. Reglas temporales, fotos privadas y regreso a la visita exacta preservados. Verificación funcional y capturas finales deben respaldar estos puntos; este contrato no acredita por sí mismo que pasaron.

BOUNDARY: Cambios visuales solo en el explorador Mapa. Análisis, administración, campo, Auth, GPS y offline conservan sus reglas. `product_id` opcional está autorizado y aplicado únicamente en el clon V5 independiente: tres funciones existentes (`private.c21_gate`, `private.c21_products`, `commercial_office_recent`), sin tablas, RLS o grants nuevos. Sin UUID se conserva compatibilidad. V4 y su backend quedan intactos. No Cloud, datos reales, commit, push o despliegue.

FINISH: La revisión final y documentación son parte de la entrega; no convierten V5 en aprobada. Capturas finales en `.impeccable/review`, revisión independiente en `docs/app-mapeo-2/geographic-explorer-v5/evidence/finish-review.md` y documentación de este pase en `evidence/design-documentation.md`. Detector manual ya ejecutado una vez: no repetir para borrar advisory. Ningún raster de producto nuevo requiere provenance en este pase.

## Authority and history

La autoridad vigente de composición es la solicitud V5 y `docs/app-mapeo-2/geographic-explorer-v5/DIRECCION.md`. El contrato técnico de presentación está en `CONTRATO_PRESENTACION.md`. DESIGN.md describe los valores realmente construidos y la separación de ámbitos. `DESIGN_ANTERIOR.md` conserva íntegra la historia V1–V4, incluida la composición224px, KPI y listado permanente que V5 reemplaza; esas descripciones no son requisitos actuales de Mapa. Los informes anteriores conservan valor histórico, sin implicar aprobación visual.
