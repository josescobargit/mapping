---
version: 1
slug: "src-features-commercial-office"
primary_target: "src/features/commercial-office"
related_targets: ["src/features/commercial-office/operations.css"]
---

# Centro de inteligencia comercial geográfica
Modo: Operate. Rediseño visual pedido por el usuario; datos y comportamiento del Centro de operaciones se conservan. Paleta verde y navegación lateral fijadas por el encargo. Móvil confirmado: Mapa, Visitas y Farmacias abajo, cuenta/administración aparte.

## Direction contract
THESIS: Cada recepción conduce a su farmacia y evidencia exacta. Ecuador y sus establecimientos son el área de trabajo, no un gráfico decorativo.
OWN-WORLD: Verde profundo #105C46, selección #E8F3EE, fondo #F5F7F6, tinta #1C2924; sistema sans, líneas suaves, controles de 44px, superficies blancas. Sidebar claro y marca APP MAPEO 2.0. Verde en selección, verificación y acción, nunca cantidades inventadas.
STORY: Encontrar la última recepción, situar su maestro y abrir la visita y fotografía privada. Visitas y farmacias abren áreas de trabajo reales; Equipo y catálogos lleva a la administración existente solo para admin.
FIRST VIEWPORT: Sidebar 224px, cabecera compacta, búsqueda y período, una franja de cuatro métricas; mapa de aproximadamente 600px de ancho junto a actividad de 320px a 1440. Tablet sin sidebar fija. Móvil de 320/390: cabecera breve, búsqueda y período compactos, mapa visible y navegación inferior de tres destinos. Detalle con regreso y foco conservados.
FORM: Dirección visual fijada en el encargo; code-led Operate. No ronda de mundos alternativos: se sigue reference/new-work.md sobre dirección fijada por usuario y mode-operate.md. Semilla Impeccable: none (brief-pinned). Taste accent-ladder elegido porque sus tonos verdes distinguen selección y evidencia en sesiones largas, manteniendo neutralidad de marcador general. Firma: fila de recepción con dos tiempos → selección del punto maestro y visita exacta.
QUALITY BAR: mapa y recepción findables, estados y geometrías legibles, filas desktop comparables y móvil apilado; foco/teclado y reducción de movimiento; sin desbordamiento a 320/390/768/1440; ninguna modificación de contratos SQL, cálculos, GPS, RLS, fotos u offline.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance


V3 status: pending user review; V2 was not visually approved by the user. Functional priority is document-owned page scroll, pointed geographical pins, truthful clustering, discoverable scoped filters, and viewport/focus restoration. Mobile uses a compact heading, two quick filters and a region selector; the KPI strip stays in Indicators. Deliver textual Problem/Change/Result/Verification per screen, no comparison galleries.

V4: user-approved circular markers, neutral initial state and automatic state colors for an unambiguous catalogue variant. True server aggregate composition rings, count-safe and page-independent. Product and flavor are quick controls. Ambiguous presentations remain neutral with a clear explanation, because current RPC filters cannot distinguish them. Preserve all V3 scroll and viewport fixes. No database/API/RLS/field changes, no commit/push/deployment. Textual Before/Now/Benefit/Verification delivery.
