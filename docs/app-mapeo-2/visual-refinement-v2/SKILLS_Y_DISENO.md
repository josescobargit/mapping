# Skills y decisiones de diseño

## Herramientas utilizadas

- **Impeccable**: contexto del producto, sistema y superficie Operate; guía polish; craft-floor; detector mecánico una vez al finalizar fuentes. Ayudó a preservar el mundo existente, diferenciar estados y verificar el flujo entero. Su salida bruta está en `evidence/impeccable.json`.
- **make-interfaces-feel-better**: jerarquía y cifras tabulares, objetivos táctiles, foco, sombras en superposiciones, transiciones específicas y moderación de movimiento. Se emplea el CSS nativo existente.
- **design-taste-frontend**: reglas específicas de app screens y su inspector instalado en navegador real, sin cambiar su lógica de evaluación. Se conserva la dirección ya fijada `accent-ladder`; sin sorteo de identidad ni semilla nueva. Inspección a 1440/768/390 y capturas adicionales a 320.
- **Revisión independiente**: un agente separado revisó fuentes y capturas y emitió `REVISION_INDEPENDIENTE.md`; no escribió lógica ni ejecutó servicios.

`transitions.dev` no aparece entre las skills disponibles. GSAP no se usa: el centrado nativo de Leaflet y las microinteracciones CSS cubren el alcance sin dependencias nuevas. No se instalaron librerías ni se ejecutaron scripts descargados para esta ronda.

## Cobertura de pulido — modo full

| Categoría | Evidencia | Resultado |
|---|---|---|
| Tipografía | Fechas, métricas, tablas/filas, tooltips a cuatro anchos | Cifras tabulares, tiempos identificados y etiquetas legibles |
| Superficies | Mapa, capas, explorador, ficha y dashboard | Identidad verde conservada; profundidad reservada a superposiciones |
| Animación | Pulso de selección, centrado, skeleton y media query | Pulso 2 × 850 ms; skeleton 2 × 900 ms; reducción de movimiento comprobada en navegador |
| Iconos | Estados comerciales, mapa y control Capas | Sistema SVG existente y símbolos geométricos, siempre acompañados de texto |
| Rendimiento | Bundle, carga, filtros, 1000 entradas y 5000 farmacias agrupadas | Mediciones crudas y metodología en `evidence/performance.json` |

## Hallazgos corregidos durante la revisión

| Severidad | Ubicación | Antes | Después | Motivo |
|---|---|---|---|---|
| Alta | NationalMap / map-layout | Objetivos transparentes de grupos próximos interceptaban el centro de otro | Coalescencia de símbolos, suma exacta de grupos disjuntos, sin dispersar coordenadas | Un contador legible debe poder tocarse |
| Media | ClusterExplorer móvil | Panel debajo del mapa sin quedar visible | Desplazamiento al título, foco y regreso a origen | La respuesta al toque debe ser visible |
| Media | ClusterExplorer | Primera página filtrada podía declarar vacío pese a `has_more` | Continuación explícita y prueba con primera página ajena al grupo | No declarar ausencia sin terminar la exploración |
| Media | NationalMap / captura | Captura anterior a terminar moveend/debounce/RPC | Espera de consulta centrada y marcador dentro del mapa | Evidencia visual debe reflejar la selección final |
| Media | Dashboard | Sin información podía dibujarse como círculo sólido por cascada CSS | Círculo hueco específico, barra gris intacta | Coherencia de forma además de color |
| Baja | Pie del mapa | Contorno declarado aunque la capa se ocultara | Mensaje condicionado a capa visible | El estado debe describir lo que se ve |

## Opciones consideradas y descartadas

| Candidato | Motivo |
|---|---|
| Animar todos los puntos | No aporta información y escala con el número de farmacias |
| Área temporal con tendencia | No existe un contrato agregado temporal; inventaría continuidad |
| Hover elevado en los cuatro KPI | No tienen destino funcional; la elevación se limita a barras accionables |
| Oscurecer OSM con filtros CSS | Deforma cartografía y colores semánticos; no es una capa real |
| Heatmap de centroides de grupos | Suavizar centroides no equivale a densidad real de coordenadas |

## Avisos conservados y límites

El inspector registra una excepción `broken-image` porque las pruebas bloquean intencionalmente únicamente `tile.openstreetmap.org`; se conservaron el fallo inicial y la evaluación con la excepción declarada. No se simula que las teselas cargaron. Las seis imágenes del inspector se inspeccionaron visualmente.

Impeccable emitió ocho avisos advisory: colores de contorno/overlay heredados fuera de su catálogo, radios locales de regiones/chips/símbolos y el tamaño de fecha. Se conserva la salida completa y se explicitan estos valores como geometría o estilos heredados; no se presentan como cero avisos. No hay hallazgos de severidad bloqueante en ese detector.

Impeccable también informó que `buildPath` no está fijado para futuras superficies de landing/showcase. No afecta esta app Operate, que se trabaja en código; no se modificó esa configuración ajena a la ronda. No se verificó revisión de movimiento a 10 % en un dispositivo físico ni lectura con VoiceOver/TalkBack. Las comprobaciones automáticas de foco y contraste no sustituyen esa aceptación.
