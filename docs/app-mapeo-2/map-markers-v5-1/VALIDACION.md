# Validación V5.1

## Resultado final

- Unitarias:310/310 en 24 archivos (302 heredadas más 8 nuevas).
- Navegador:72 casos;71 pasan, 1 omisión prevista de CDP en WebKit;0 fallidos y 0 flaky. Se conserva y ejecuta la suite heredada y 16 casos adicionales entre ambos motores.
- Lint, TypeScript, build general y build de vista previa: pasan. Avisos heredados de chunk grande/importación dinámica; sin dependencias nuevas.
- Contratos: revisión conocida frente a ficha, totales completos frente a paginación, presentación por UUID actual/histórica y períodos; roles sin autorización rechazados.
- Seguridad: bucket privado, foto ajena denegada, foto autorizada comprobada por SHA256 y GPS maestro conservado.
- Scroll heredado:32 combinaciones emuladas y 24 nativas, rueda/teclado al último elemento;48 comprobaciones nativas. La prueba reproduce antes el falso positivo de viewport fijo y valida viewport nativo.
- Coincidencias nuevas:8 combinaciones de motor/tamaño. Último estado y fecha visibles sobre navegación; rueda y teclado en Chromium, teclado en WebKit móvil (su API de rueda no está soportada y figura null, sin declarar un pase ficticio). El caso I comprueba selección por toque real de la emulación.
- Revisión visual:12 capturas de cuatro anchuras×tres estados, inspeccionadas individualmente. La geometría inicial coincide con V5 y no hay overflow horizontal. Revisión adicional sobre 18 teselas OSM cargadas, 95 individuos y 0 clusters.

## Casos de aceptación

| Caso | Comprobación y resultado |
|---|---|
| A | Ecuador agrupado; acercamiento progresivo aumenta zoom real y termina en modo individual. Pasa en ambos motores. |
| B | Quito individual: contador del servidor coincide con todos los UUID dibujados; sin duplicados ni clusters. Pasa. |
| C | Guayaquil equivalente. Pasa. |
| D | La Alameda/San Blas tienen GPS distintos y separación muy pequeña; ambos círculos/UUID se conservan y cada ficha se abre por teclado. Pasa. |
| E | Dos farmacias V5 en GPS idéntico siguen siendo dos marcadores en la misma posición, con selector exacto. Pasa. |
| F | Presentación 370ml: cada UUID tiene su estado y símbolo antes de abrir ficha; lista muestra Disponible/Agotado individual. Pasa. |
| G | Solo Agotado excluye los demás y conserva UUID de presentación/búsqueda. Pasa. |
| H | Visita exacta, UUID de farmacia, ubicación maestra y foto privada se conservan en las regresiones heredadas. Pasa. |
| I | Lista contextual y filtros funcionan con toque móvil; cerrar conserva búsqueda y no bloquea scroll. Pasa. |
| J | Suite completa, roles, privado, offline, scroll y carga. Pasa al alcance de laboratorio/emulación documentado. |
| Fallo intermedio | Una página503 no produce centroides ni conjunto parcial; Reintentar recupera todos los puntos. Pasa en ambos motores. |

Las adaptaciones de pruebas no retiran aserciones comerciales: el grupo grande se elige por su contador real, se espera la consulta nueva y se pide explícitamente Todo Ecuador. Limpiar filtros conserva el encuadre, por lo que no debe asumirse que introduce clusters. Los originales permanecen intactos en V5.

## Rendimiento y exactitud de carga

32 combinaciones:dos motores×dos modos×cuatro cantidades×dos distribuciones. Una distribución tiene todos los establecimientos dentro de vista; la otra80% dentro y 20% fuera. Se verifica cada UUID visible, su color y la ausencia de UUID externos; no basta contar nodos.

| Establecimientos todos dentro | Marcadores reales dibujados en cada motor | Último frame Chromium ms | Último frame WebKit ms | Solicitudes de página Chromium / WebKit |
|---|---:|---:|---:|---:|
| 50 | 50 | 253 | 261 | 2 / 2 |
| 500 | 500 | 419 | 396 | 10 / 10 |
| 1000 | 1000 | 396 | 532 | 20 / 15 |
| 5000 | 5000 | 2640 | 1742 | 81 / 61 |

En las cargas mixtas se dibujan40/400/800/4000 individuales y quedan fuera 10/100/200/1000, respectivamente. En el modo lejano se muestra1 agregado y 0 marcadores individuales en cada carga, conservando el total y composición completos. No se mantiene todo el país como DOM individual.

Las respuestas ENSAYO se interceptan únicamente en navegador; la respuesta de mapa contiene deliberadamente un centro agregado que el modo cercano debe descartar. Se requieren todas las páginas individuales de 100. El backend real se usa para login/catálogo y los contratos funcionales de ensayo; no se certifica capacidad SQL con 5000 filas reales. No se realizaron5000 inserciones.

La métrica registra MutationObserver del pane de marcadores más requestAnimationFrame hasta el último frame observado; después se esperan margen de debounce y red quieta para comprobar el conjunto final. La verificación de variante y cambios de altura pueden cancelar/repetir consultas de viewport: la tabla cuenta también esas solicitudes, sin esconderlas. `settledWallTimeMs` conserva la espera completa. Son muestras locales únicas con CPU compartida con otras pruebas, sin throttling ni inferencia estadística o de producción. No se mejora la cifra ocultando puntos.

Total JS/CSS gzip de la compilación local: V5 357847 bytes; V5.1 359464 bytes. El cambio usa Leaflet/SVG/CSS existentes, sin paquetes nuevos.

## Revisión de interfaces — modo full dentro del alcance de marcadores

React, Leaflet y CSS existente. No se reevalúan ni rediseñan los módulos de administración, análisis o campo.

| Categoría | Evidencia inspeccionada | Resultado |
|---|---|---|
| Tipografía | Encabezado contextual, nombres, estados, fecha y contador en 320/390/768/1440 | Sin clipping del contexto final; último contenido alcanzable. Contador pequeño no interactivo sobre objetivo44px. |
| Superficies | Círculos32px, contorno, foco, badges, panel existente y OSM real | Conserva contraste y estructura; superposiciones intencionales se resuelven por lista. |
| Animación | Fuente, prefers-reduced-motion y regresión de movimiento reducido | Sin animación nueva ni pulsación permanente; se conserva el comportamiento V5. |
| Iconos | SVG de estado, colores, contorno seleccionado y texto accesible | Estados separados por forma/símbolo y texto; selección no redefine el color comercial. |
| Rendimiento |32 combinaciones y comparación de todos los UUID | Exactitud completa; coste de 5000 DOM registrado, sin truncamiento artificial. |

| Severidad | Ubicación | Antes | Después | Motivo |
|---|---|---|---|---|
| HIGH | Consulta/layout de mapa cercano | Centroides/coalescencia podían ocultar establecimientos | Paginación completa y círculos individuales desde zoom 9 | Exactitud y acceso a cada farmacia. |
| MEDIUM | Selección en huellas superpuestas | Ambigüedad de punto | Lista contextual con UUID/estado, teclado/toque y regreso | Elegir el establecimiento exacto sin mover GPS. |
| MEDIUM | Acercar agrupación | Ajuste de bounds podía repetir zoom | Avance mínimo de un nivel cuando hace falta | Facilitar el recorrido hasta individuos. |
| LOW | Nuevo contexto | Título de agrupación y cierre duplicado | Elegir farmacia y cierre único del panel | Evitar confundir coincidencia con cluster lejano y reservar lectura móvil. |

Se descartó dispersar coordenadas por contradecir el encargo; ampliar círculos por cubrir más calles; limitar puntos por esconder UUID; rehacer navegación/paleta por quedar fuera del alcance. Dictamen técnico de este pase:Approve en el alcance verificado, sin aprobación visual atribuida al usuario. Dispositivos/VoiceOver/trackpad físicos no verificados.

Detector manual ejecutado una vez:3 advisory, sin fallos bloqueantes. Registra tamaños/metadatos y color cartográfico de referencia del sistema previo; las excepciones locales se documentan, sin rehacer DESIGN.md/sidecar. Las capturas son internas y no se entrega galería.

## Protección y evidencia

Los logs finales saneados, JSON de navegador, performance, contratos, seguridad, scroll, zoom y preservación están en `evidence/`. `SHA256.json` inventaría fuentes/artefactos de entrega. La copia de seguridad V5 se verificó y restauró antes de editar;12 worktrees previos conservan HEAD/estado/hashes. No se aplicaron migraciones ni se cambió código fuera de marcadores/soporte. El laboratorio V5 compartido recibe únicamente ENSAYO por regresiones existentes; su código/backend SQL permanecen preservados.
