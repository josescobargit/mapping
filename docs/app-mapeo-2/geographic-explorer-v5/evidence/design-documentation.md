# Documentación del sistema construido V5

Pase documenter separado de implementación. Se usó el contrato shipped de `reference/degraded/documenter.md` con `reference/document.md` porque el harness expone task_name sin agent_type. El contexto/detector no se volvieron a ejecutar. Se actualiza por fusión autorizada en el trabajo V5; no se inventa una identidad ni aprobación.

## Fuentes inspeccionadas

Solicitud original V5 (`Texto pegado.txt`), PRODUCT.md, DIRECCION.md, CONTRATO_PRESENTACION.md, DESIGN.md previo y sidecar previo; `OperationsWorkspace.tsx`, `QuickFilters.tsx`, `FilterSelect.tsx`, `NationalMap.tsx`, `cluster-symbol.ts`, `map-symbol.ts`, `geographic-explorer.css`, `visual-refresh.css`, `map-intelligence.css`, `office.css`, `operations.css` y estilos globales. También finish-review.md y design-detector.json existentes. Este pase no abrió nuevas capturas ni ejecutó tests; las recapturas posteriores al ajuste44px pertenecen a la validación del agente principal, que informó su copia final a `.impeccable/review`.

## Persistencia reconciliada

- DESIGN.md conserva los tokens globales/legacy previos y distingue la composición exclusiva V5: rail80px, panel opcional350/310px, panel inferior43dvh ampliable78dvh, filtros dependientes y mapa sin KPI.
- Coral #bd4638 queda acotado al explorador; #b42332 permanece en oficina fuera del mapa. Gris azulado #475569 y neutro #66716c corresponden a las sobrescrituras finales reales, sin promover antiguas declaraciones sobrescritas.
- Se incorporan título21/19px, ficha18px, controles13px junto a body14px, metadatos12px, caption11px y conteos15/12px. Los literales cartográficos10px se reconocen como excepción existente y no como escala de lectura principal.
- Sidecar schemaVersion2 regenerado con metadatos de extensión, rampas auxiliares derivadas, sombras/movimiento/breakpoints reales y8 ejemplos HTML/CSS autónomos. El primitivo vive en frontmatter, sin nueva copia en tokens del sidecar. Los literales de snippets son deliberados: el origen usa variables de ámbito `.visual-office`, no tokens globales en :root disponibles al panel aislado.
- El contrato de superficie ahora tiene una sola dirección V5 vigente. El DESIGN anterior íntegro se archiva explícitamente sin borrar historia y sin mantener sus restricciones de presentación como estado actual.
- Estado de aceptación: V4 no aprobada visualmente; V5 pendiente de revisión del usuario. La autorización de presentación exacta pertenece solo al clon V5 y no es aprobación de diseño ni despliegue.

## Advisory y límites no canonizados

El detector recibido informó12/11/18px fuera de la escala anterior y el contorno local #84978b. Los tamaños responden a roles reales ya descritos, con límites de lectura explícitos. El contorno es material cartográfico de Natural Earth: Ecuador usa stroke #84978b, otros países #c1cac2, fills #f3f5ef/#e5ebe3; es un conjunto de integración local, no una nueva paleta de acción y no se convierte en token global para borrar el hallazgo. Los10px del pie móvil no se canonizan. No se declara detector limpio.

La QUALITY BAR pide44px. La lectura final de `geographic-explorer.css` confirma un floor44px para button/summary/select del explorador, regiones y acciones de actividad; zoom Leaflet usa44×44px. Así quedan sobrescritos los mínimos heredados40px comunicados al agente principal. No se legitiman como tokens; la medición y recaptura final pertenecen a su pasada de implementación/QA, fuera del límite de escritura de este pase. No se afirma aprobación de suites aún en ejecución ni validación de fotos a partir de capturas parciales.

## Archivos de este pase

DESIGN.md; `.impeccable/design.json`; `.impeccable/surfaces/src-features-commercial-office.md`; `docs/app-mapeo-2/geographic-explorer-v5/DESIGN_ANTERIOR.md`; este archivo. Sin cambios de código, pruebas, backend, datos, commit, push o despliegue.
