disposition: fix

Entradas no disponibles: cuatro capturas Figma del encargo; la referencia observada por el padre era inspiración, sin comp aprobada ni decision comp. No leídos: comparativos before/overview-768.png y before/overview-320.png; inspección realizada sobre los once captures finales requeridos y las fuentes primarias facilitadas.

## persistence

Pass. PRODUCT.md existe. Build code-led Operate con dirección verde fijada por el usuario: no corresponden state/spec ni comp-diff. La excepción citada por el padre de new-work.md §3 permite dirección fijada sin concept-seed tras leer mode-operate.md; FORM declara esa procedencia, sin atribuir un roll inexistente. DESIGN.md y sidecar pertenecen al mundo azul anterior y se reemplazan mediante la extracción del documenter posterior a esta revisión; la revisión no certifica ese trabajo aún pendiente.

Evidencia válida: abiertos individualmente overview-1440.png (1440×844), overview-768.png (768×844), overview-390.png (390×844), overview-320.png (320×844), history-desktop.png, pharmacies-desktop.png, dashboard-desktop.png (1440×844 cada uno), activity-mobile.png, photo-mobile.png, menu-mobile.png y advanced-mobile.png (390×844 cada uno). Contenido y nombres concuerdan; foto y filtros son capturas desplazadas autorizadas; menú corresponde al dialog real. No hay captures ausentes, negros o vacíos. La geometría de referencia real sustituye las teselas bloqueadas únicamente en esta evidencia; no se interpreta como cartografía inventada.

## fidelity

| Elemento o promesa | Estado | Evidencia |
| --- | --- | --- |
| TYPE | match | Sans del sistema, títulos compactos con peso diferenciado y cifras legibles; responde al OWN-WORLD operativo, sin lettering expresivo prometido ni comp que reproducir. |
| MATERIAL | match | Superficies blancas, bordes suaves y SVG geométricos de iconografía; no hay textura, relieve ni ilustración física fingidos. La fotografía de ensayo se muestra como imagen privada real, no como efecto CSS. |
| GROUND | match | Fondo #F5F7F6, tinta #1C2924, acción #105C46 y selección #E8F3EE definidos en visual-refresh.css y coherentes con los captures; temperatura verde grisácea del contrato, sin deriva azul del diseño previo. |
| THESIS | match | Mapa y recepción ocupan el área de trabajo; acciones identifican visita y farmacia por UUID. Seguridad y matriz de navegador aportan evidencia de la visita exacta y fotografía autorizada. |
| OWN-WORLD | match | Marca propia APP MAPEO 2.0, rail claro, verde reservado para selección/acción y controles legibles; iconos SVG con trazo consistente. |
| STORY: recepción → maestro → visita/foto | match | Operaciones, NationalMap y PharmacyDetail conservan la separación entre coordenadas maestras y GPS observado; fila con dos tiempos y foto autorizada. ENSAYO está explícito en la información de prueba. |
| STORY / FIRST VIEWPORT: regreso y foco | contradicted | PharmacyDetail enfoca su h2 al cargar. OperationsWorkspace pasa back={()=>setSelection(null)}: el regreso desmonta el elemento enfocado sin restaurar el disparador. Además, open() fuerza view='map' desde Visitas/Farmacias, y «Volver a farmacias» no recupera la vista de origen. |
| FIRST VIEWPORT: escritorio | match | Sidebar de 224px, búsqueda/período, una franja compacta de métricas, mapa dominante y recepción visible. El ancho de mapa aprovecha el espacio restante sin alterar la prioridad prometida. |
| FIRST VIEWPORT: 768 / 390 / 320 | adaptation | Rail sustituido por cabecera en tablet; móvil con Mapa, Visitas y Farmacias en navegación inferior y menú de cuenta separado, según respuesta confirmada. Mapa visible, sin desbordamiento horizontal observable ni choque con zoom. |
| FORM | match | Operate code-led; la firma es el vínculo de recepción con selección del maestro y visita exacta. No hay obligaciones de reproducción de comp ni assets pictóricos adicionales. |
| Historial, farmacias e indicadores | match | Filas comparables con encabezados en escritorio, apiladas en móvil; indicadores describen disponibilidad declarada, no inventario ni cobertura nacional porcentual. |
| Truth / floor | match | Datos y evidencia fotográfica identificados como ensayo, sin claims comerciales inventados. No se observan eyebrows sobre encabezados, sombras duras, gradient text, glifos usados como iconos ni material orgánico simulado. |

Los comparativos abiertos de escritorio, móvil y fotografía muestran una mejora verificable de jerarquía, navegación y consistencia. Las diferencias numéricas corresponden a otro backend de ensayo y no se interpretan como crecimiento comercial. Logs: 284 pruebas unitarias, 12 pruebas de navegador sin skipped/flaky y permisos/fotos reales; inspector 0 FAIL/0 WARN. Los 53 hallazgos del detector son advisories de paleta/tamaño/radio contra el sistema anterior; no se ejecutó otra pasada. Esta evidencia cubre oficina y emulación, sin declarar hardware, producción, PWA física ni despliegue.

## ceiling

Reached para el QUALITY BAR operativo salvo el regreso accesible indicado. Marco, densidad, jerarquía y selección son consistentes; no necesita ornamentación, lettering expresivo, texturas ni movimiento continuo. Los estados de interacción y reducción de movimiento están presentes en fuentes; la claridad del trabajo gobierna la expresión visual.

## material_fixes

1. Check 4, STORY/FIRST VIEWPORT y floor de teclado: conservar el contexto de origen y el disparador al abrir una ficha; al volver, recuperar la vista/panel correspondiente y devolver el foco al registro o acción que la abrió (o a un destino lógico si desapareció). Hacer que el texto de regreso describa su destino real. Verificar por teclado desde Visitas, Farmacias y marcador del mapa, sin perder filtros ni selección comercial.

## keep

Conservar mapa dominante, franja compacta de métricas, navegación móvil de tres destinos, neutralidad del mapa sin producto, distinción recepción/visita y acceso privado a la evidencia exacta; las correcciones deben quedar en navegación local y presentación.
