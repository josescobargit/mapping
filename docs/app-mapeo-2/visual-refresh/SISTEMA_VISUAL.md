# Sistema visual implementado

La oficina de APP MAPEO 2.0 adopta **Centro de inteligencia comercial geográfica**, en modo **Operate**, con dirección verde/sidebar fijada por el encargo. Es una extracción del código final y las once capturas finales abiertas; el detalle normativo de tokens está en [DESIGN.md](../../../DESIGN.md) y las extensiones/previews en [.impeccable/design.json](../../../.impeccable/design.json).

## Dirección, cara y pregunta

- **Dirección:** un plano de trabajo con cartografía real dominante, consulta y evidencia relacionadas. La recepción lleva a la farmacia maestra y a la visita exacta.
- **Cara:** verde profundo, blanco, tinta verde grisácea, bordes suaves, rail claro y sans del sistema; compacta y profesional para sesiones largas. No se carga una fuente remota ni existe una voz display independiente.
- **Una pregunta:** ¿puede administración encontrar la última recepción, situar su farmacia y abrir la visita/fotografía correspondiente sin perder contexto?

El mundo es **brief-pinned y code-led**; no hubo roll de Impeccable ni comp aprobada. El contrato está en [surface brief](../../../.impeccable/surfaces/src-features-commercial-office.md). Taste aportó la dirección `accent-ladder`, semilla `335779755`; su procedencia es independiente de Impeccable. La referencia Figma consultada en navegador se usó como inspiración; las cuatro capturas independientes mencionadas no llegaron adjuntas. No se atribuye reproducción literal de una composición ni de una marca ajena.

## Tokens y relaciones

| Familia | Implementación y uso |
| --- | --- |
| Color | `--accent` #105c46 para Buscar, foco y selección; `--accent-soft`/`--active` #e8f3ee para fondos seleccionados; `--ground` #f5f7f6 y `--surface` #fff para el plano y paneles; `--ink` #1c2924, `--muted` #596760 y bordes/contornos diferenciados. |
| Estados | Disponible, Agotado, No comercializa y Sin información conservan texto y geometría; mapa general neutral. La paleta de estados y fondos se extrae del CSS, sin inferir inventario o ventas. |
| Tipo | Pila `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. Título 26 px, móvil 22 px/estrecho 21 px, detalle 20 px, sección 17 px, feed 15 px, cuerpo 14 px y datos/etiquetas principales 13 px; cifras tabulares para comparación. |
| Espacio | `--office-space-1…6`: 4/8/12/16/20/24 px. Ajustes locales de geometría permanecen locales. |
| Radio | `--office-radius-control` 8 px, panel 12 px y diálogo 16 px. Pestañas/filas rectas; marcas de estado mantienen geometría propia. |
| Profundidad | Paneles por borde y tono; sombras reales para cluster, tooltip, diálogo y popup heredado. Valores exactos en `extensions.shadows`. |
| Transición | `--office-fast` 120 ms y `--office-ease` cubic-bezier(.2,0,0,1), solo colores/bordes; reducción de movimiento elimina transición, animación y scroll suave. |

`--accent-secondary` #27866e está declarado, pero no consumido en las fuentes inspeccionadas: se registra su existencia sin atribuirle una función. `active`, `positive-soft` y `accent-soft` comparten valor. Los aliases `--office-radius`, `--office-control-radius` y `--office-space` conservan valores idénticos a las familias consolidadas; extraerlos no cambió la composición.

Existen rótulos auxiliares de 11–12 px (marca, pies cartográficos y algunos detalles); no se canonizan como escala nueva para hechos principales. El texto pequeño heredado y los literales de tinta en atribución/escala de Leaflet se documentan como límites existentes, sin una ronda nueva de estilos.

## Ámbito y adaptación

El mundo verde vive en `.visual-office`, aplicado por [OperationsWorkspace.tsx](../../../src/features/commercial-office/OperationsWorkspace.tsx). [visual-refresh.css](../../../src/features/commercial-office/visual-refresh.css) se carga después de las bases `office.css` y `operations.css`, que siguen aportando estructura, estados y controles. Campo, acceso, cuentas y catálogos conservan su apariencia anterior; `legacy-*` en DESIGN mantiene sus decisiones previas separadas. Equipo y catálogos enlaza a administración existente y solo aparece para admin.

A 1440 px: rail 224 px y área de 1216 px; descontados gutters, mapa 812 px + gap 20 px + consulta 336 px. Hasta 1100 px el rail da paso a cabecera/menú; hasta 900 px se apilan mapa y consulta; hasta 600 px aparecen Mapa/Visitas/Farmacias abajo con espacio de seguridad. A 320 px gutters de 12 px; a 390 px de 16 px. El historial pasa de columnas comparables a filas apiladas.

Los snippets del sidecar resuelven a literales los valores de oficina para renderizar aislados: los tokens verdes están en `.visual-office`, mientras las variables homónimas de `:root` siguen siendo heredadas azules. Las rampas de ocho pasos del sidecar son metadatos de previsualización sintetizados; no son tokens adicionales de la aplicación. No se modifica CSS desde el panel para hacer coincidir un detector.

## Correspondencia y evidencia

Comprobación de correspondencia: YAML y JSON válidos; 15 variables de color coinciden literalmente con CSS, además de 3 radios, 6 espacios y la pila de fuentes normalizada. Se resolvieron todas las referencias de tokens, ocho previews y rampas; narrativa del sidecar y enlaces de este documento corresponden a sus fuentes.

Fuentes de extracción: [visual-refresh.css](../../../src/features/commercial-office/visual-refresh.css), [OfficeNavigation.tsx](../../../src/features/commercial-office/OfficeNavigation.tsx), [OfficeIcon.tsx](../../../src/features/commercial-office/OfficeIcon.tsx), [OperationsWorkspace.tsx](../../../src/features/commercial-office/OperationsWorkspace.tsx), [NationalMap.tsx](../../../src/features/commercial-office/NationalMap.tsx), [PharmacyDetail.tsx](../../../src/features/commercial-office/PharmacyDetail.tsx), [OfficeDashboard.tsx](../../../src/features/commercial-office/OfficeDashboard.tsx), las dos bases CSS de oficina y `src/styles.css` para legado.

Se abrieron `overview-1440`, `overview-768`, `overview-390`, `overview-320`, `history-desktop`, `pharmacies-desktop`, `dashboard-desktop`, `activity-mobile`, `photo-mobile`, `menu-mobile` y `advanced-mobile` (PNG). Origen local: `.local/visual-refresh-20261110/review/` fuera del worktree; copias y resultados de entrega en [evidencia](evidencia/).

- [Revisión inicial](evidencia/visual-review-initial.md): disposición fix, un hallazgo material de regreso/contexto/foco.
- [Verdict final](evidencia/visual-review.md): resolved y disposición ship limitada a ese arreglo, sin nueva ronda estética. Recupera la vista de origen, su posición y el disparador; foco lógico si el marcador desaparece.
- [Unitarias](evidencia/unit-tests.log): 284 pass. [Navegador](evidencia/browser-tests.log) y [resumen](evidencia/browser-summary.json): 14 pass Chromium/WebKit emulado, sin skipped, unexpected ni flaky.
- Inspector: 0 FAIL / 0 WARN informado para la misma composición; consolidación posterior de tokens con valores idénticos y recaptura completa.
- [Detector único](evidencia/design-detector.json): 53 advisories de paleta/tamaño/radio contra el DESIGN azul previo. No se repitió ni se atribuye al nuevo DESIGN un resultado distinto.

La cartografía de evidencia usa geometría de referencia real para sustituir teselas bloqueadas únicamente en la captura; producción conserva Leaflet/OpenStreetMap. Marca e iconos nuevos son SVG geométricos. No hay raster nuevo shipping: la imagen cuadriculada verde es un fixture privado recuperado en runtime para comprobar la fotografía autorizada, no una foto comercial ni asset de producción.

Las capturas y la matriz prueban oficina en navegador/emulación. No certifican aceptación física integral de Android/iPhone, GPS/cámara, rendimiento nacional, lector de pantalla físico ni despliegue. La prueba física de iPhone aportada por el usuario se conserva como antecedente separado. Este registro no publica Cloud, no modifica Auth/RLS ni amplía permisos; la única excepción Auth autorizada para la vista previa fue el origen exacto loopback 5251.
