# Revisión independiente UX/UI — refinamiento v2

**Veredicto final: Approve para el alcance visual y estático revisado.** No quedan hallazgos accionables identificados en esta pasada. Esta aprobación de UX/UI no es aceptación operativa, autorización de despliegue ni validación física de dispositivos.

Revisor: agente independiente `independent_ux_review`. Modo full. Centro de operaciones, mapa/agrupaciones, estados comerciales, indicadores, historial, filtros, ficha y fotografía privada. React/TypeScript, Leaflet y CSS existente; comparación contra el worktree `app-mapeo-2-visual-refresh`.

El revisor abrió imágenes y leyó fuentes/resultados. No ejecutó servicios o pruebas, no escribió datos comerciales, no modificó fuentes y no accedió a Cloud. Los cambios de implementación y las pruebas funcionales pertenecen a la entrega principal.

## Evidencia final inspeccionada

- Las 14 capturas finales de `evidence/after`: overview 320/390/768/1440; selection, history, dashboard, filters y photo en 1440/390.
- Base regenerada: overview 320/390/768/1440, con los mismos valores de ensayo de la versión final: 56 farmacias, 80 visitas, 2 impulsadores y 36 variantes disponibles. También se compararon historial, selección y dashboard de la primera pasada.
- `evidence/states/cluster-context-{1440,390}.png`, `layers-{1440,390}.png`, `detail-loading-{1440,390}.png` y `empty-visible-{1440,390}.png`.
- Estados de carga y error de Chromium y WebKit emulado; el estado de error muestra guiones y recuperación, no ceros ficticios.
- `evidence/live-osm.png` y `live-osm.json`: mapa con cartografía real y registro de 15 respuestas 200 de teselas, sin interceptación en esa comprobación.
- Fuentes: `NationalMap.tsx`, `map-layout.ts`, `ClusterExplorer.tsx`, `OperationsWorkspace.tsx`, `PharmacyDetail.tsx`, `OfficeDashboard.tsx`, `OfficeSkeleton.tsx`, `office.css` y `visual-refresh.css`.
- Resultados funcionales consultados: `/tmp/mapeo-browser-final.txt`, 26 casos aprobados en Chromium/WebKit emulado en 53,8 s. El registro incluye toque por el centro de cada agrupación, regreso/foco, consulta por UUID, fotografía privada, denegación por rol y recuperación offline. El revisor leyó el resultado; no volvió a ejecutar esos casos.

| Categoría | Evidencia | Resultado final |
| --- | --- | --- |
| Tipografía | Vistas 320–1440, historial, filtros, ficha y dashboard | Jerarquía y vocabulario conservados; cantidades y tiempos legibles. No se observa desbordamiento en las capturas revisadas. |
| Superficies | Mapa, agrupaciones, ficha, capas y estados | Las cifras de grupos se leen completas. El explorador móvil aparece dentro del contexto de mapa y conserva acceso a cerrar/acercar/listar. |
| Animación | CSS, efectos de selección/carga y casos de reducción de movimiento | Pulsación y skeleton limitados a dos ciclos; reducción contemplada. Sin movimiento continuo en todos los marcadores. No se reprodujo al 10% ni se midió FPS por este revisor. |
| Iconos | Cuatro estados, marca, navegación y agrupaciones | Disponible círculo; Agotado rombo coral; No comercializa cuadrado neutral; Sin información hueco. El símbolo hueco ya coincide en dashboard, mapa y ficha. |
| Rendimiento | `map-layout.ts`, paginación, cancelación y evidencia de pruebas | Coalescencia de símbolos, sin alterar maestros; sumas y estados se conservan. Exploración paginada y solicitudes cancelables. Las mediciones pertenecen al informe principal. |

## Hallazgos iniciales y resolución

Las ubicaciones de origen corresponden a la primera pasada y pueden haber cambiado de línea tras las correcciones.

| Severidad inicial | Ubicación | Antes observado | Resultado final | Comprobación |
| --- | --- | --- | --- | --- |
| HIGH | `visual-refresh.css`, marcas de agrupación | Marca de 42 px tapaba parcialmente cifras de grupos cercanos. | Marca visible de 30 px y coalescencia visual por proximidad; se conservan cantidades de grupos disjuntos y se evita la interceptación entre centros. | Overview final en cuatro anchuras, lectura de `map-layout.ts` y resultado funcional de activación de cada grupo. |
| MEDIUM | `ClusterExplorer.tsx`, llegada móvil | Panel debajo del mapa sin desplazamiento al abrir. | Título y panel se hacen visibles en móvil; cierre regresa al mapa. | `cluster-context-390.png`, código de scroll/foco y pruebas registradas. |
| MEDIUM | `NationalMap.tsx`, pie cartográfico | Se afirmaba contorno local aunque estuviera oculto. | El texto depende de referencia cargada y visible. | Lectura de la condición `referenceLoaded && showReference` y control de capas real. |
| LOW | `office.css` / `visual-refresh.css`, dashboard | Sin información aparecía sólido por cascada CSS. | Icono hueco específico; la barra sigue gris. | Dashboard final 1440/390. |
| MEDIUM — evidencia | `capture.mjs`, selección | La primera captura se tomaba antes de terminar la consulta centrada. | Se espera el RPC centrado y la visibilidad del marcador. | Selección final desktop muestra grupo seleccionado y su anillo; foto/ficha conserva visita exacta. |
| MEDIUM | `NationalMap.tsx`, retorno desde grupo | Se desmontaba la lista y se guardaba retorno a un marcador individual inexistente. | Explorador montado, filtros/contexto conservados y restauración al botón de la farmacia. | Lectura del contexto persistente y resultado de prueba de regreso al grupo. |
| MEDIUM | `ClusterExplorer.tsx`, paginación por unión de áreas | Una página descartada por pertenencia podía anunciar ausencia aunque quedaran páginas. | Si `has_more` continúa, invita a continuar; vacío solo al agotar la consulta. | Código final y caso dedicado en `tests/commercial-office/cluster-explorer.test.tsx`. |

No se presentan estos hallazgos históricos como defectos pendientes.

## Decisiones consideradas y mantenidas

- Mantener barras para estados, provincias e impulsadores: no hay series temporales que justifiquen áreas o tendencias.
- Mantener métricas estáticas sin hover de tarjeta: no tienen destino funcional propio.
- Conservar CSS nativo para estas transiciones: no se justifica añadir una librería de animación.
- Mantener mapa oscuro y densidad como evaluación pendiente: no habilitar controles de una capa inexistente.
- Agrupar símbolos próximos en vez de desplazar establecimientos: los conteos se suman y los UUID/coordenadas maestras se preservan; el centroide solo posiciona una agrupación.

## Límites y pendientes de aceptación

No se verificaron por este revisor login real, RLS, Storage, sincronización, teclado completo, lector de pantalla o rendimiento nacional; se consultaron los resultados pertinentes de la entrega principal. Las capturas y pruebas de WebKit son emulación, no una prueba física en iPhone. GPS, cámara, tacto y accesibilidad en iPhone/Android reales continúan en la aceptación física correspondiente. El movimiento al 10% y una evaluación con lector de pantalla no forman parte de esta revisión realizada.

La evidencia general de comparación bloquea teselas deliberadamente y usa geometría local real de referencia; `live-osm.png` acredita por separado el mapa con teselas reales. Una captura no demuestra permisos de fotografías ni autorización de consultas: esas propiedades se apoyan en pruebas funcionales y de seguridad, fuera del dictamen visual.

**Cierre: Approve — revisión visual y estática completada, con los límites anteriores. Sin aceptación operativa ni autorización de publicación.**
