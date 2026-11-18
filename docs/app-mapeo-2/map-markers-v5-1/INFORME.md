# APP MAPEO 2.0 — V5.1:  marcadores por zoom

Entrega local para revisión. Se conserva la distribución y navegación V5 confirmada en el nuevo encargo. No se declara aprobada la implementación V5.1.

**Vista previa: https://127.0.0.1:5475**, abierta en Chrome con viewport nativo y administración ficticia. V5 sigue disponible en 5471; su worktree y cambios sin commit se preservaron.

## Cambio enfocado

| Antes | Ahora | Beneficio | Verificación |
|---|---|---|---|
| La proximidad visual podía convertir farmacias de una ciudad en agrupaciones. | Zoom 2–8 conserva agrupaciones;9–19 muestra todas las farmacias individuales autorizadas dentro de la zona visible, sin coalescencia por proximidad. | Al acercarse a Quito o Guayaquil se consultan establecimientos y colores individuales. | Encuadres Leaflet medidos en cuatro tamaños; pruebas B/C en ambos motores comparan contador completo con todos los UUID dibujados. |
| El mapa recibía celdas del servidor que podían seguir agregadas incluso a zoom alto. | En vista cercana se descartan los centroides y se recorren todas las páginas del RPC existente de farmacias, 100 filas por página. Se valida el total antes de publicar. | Ninguna página parcial se presenta como el conjunto completo; no se inventan farmacias desde centroides. | Pruebas unitarias de paginación/cancelación/inconsistencia y prueba real de fallo intermedio con reintento. La carga sintética comprueba hasta 5000 UUID simultáneos. |
| Dos GPS iguales o casi coincidentes podían impedir elegir una farmacia concreta. | Todos los círculos conservan GPS/UUID; un indicador pequeño y «Elegir farmacia» resuelven las huellas superpuestas con nombre, estado/símbolo y revisión individual. | Se abre el establecimiento exacto con teclado o toque, sin dispersión artificial. | Casos D/E/F/I: coordenadas próximas distintas y coordenadas idénticas; selección, ficha, regreso y foco conservados en Chromium/WebKit. |
| Ajustar el encuadre de una agrupación grande podía quedarse en el mismo zoom. | Acercar al grupo garantiza avance progresivo cuando el rectángulo no basta. | El recorrido nacional→regional→establecimiento avanza sin modificar coordenadas. | Caso A comprueba incrementos reales y termina en individuales, sin clusters cercanos. |
| Cambiar la presentación podía ocultar qué estado corresponde al punto individual. | Neutral al ingresar; colores automáticos por variante exacta. Verde, coral, gris azulado y neutro conservan iconos, texto accesible y selección independiente del color. | Se reconoce la disponibilidad en el mapa y en las coincidencias; Agotado excluye los otros estados. | Casos F/G, contrato API de dos presentaciones y revisión sobre 18 teselas OpenStreetMap reales, 95 marcadores individuales y 0 clusters en Quito. |
| Un cambio de marcadores podía alterar el explorador aprobado. | Rail, filtros, panel plegable, ampliación, navegación móvil, indicadores e historial conservan V5. Solo se ajustaron lógica de puntos, contexto de superposición y soporte necesario. | El administrador mantiene su recorrido conocido. | Geometría inicial idéntica en 1440/768/390/320, sin overflow; regresiones generales, fotos privadas, roles, offline y scroll pasan. |

## Pruebas finales

- **310 unitarias, 24 archivos: pasan.** Se conservan las 302 V5 y se añaden ocho casos de lectura individual e índice de coincidencia.
- **72 casos de navegador:71 pasan, 1 omitido por diseño, 0 fallidos, 0 flaky.** Chromium y WebKit emulado. La omisión es la prueba CDP táctil exclusiva de Chromium; se ejecuta y pasa allí. Los recorridos heredados mantienen visita exacta, UUID, GPS maestro, fotos autorizadas, seguridad, recuperación offline, filtros, panel, foco y navegación.
- **Lint, TypeScript, build general y build de vista previa: pasan.** Sin nuevas dependencias. Permanecen los avisos heredados de tamaño de chunk y de importación dinámica de cartografía.
- **Contratos/seguridad: pasan.** Presentación exacta y estados actuales/históricos; agregados completos frente a todas las páginas; permisos de oficina; fotos ajenas denegadas y SHA256 de foto autorizada.
- **Scroll:**32 combinaciones emuladas de pantallas y 24 nativas, todas alcanzan el final con rueda/teclado. El selector nuevo se comprueba además en ocho combinaciones de motor/tamaño: teclado en las ocho y rueda en las cuatro Chromium; la API de rueda de WebKit móvil no está disponible. El último estado/revisión queda por encima de la navegación.
- **Rendimiento:**32 combinaciones:50/500/1000/5000 × todos dentro o 80% dentro/20% fuera × agregado/individual × Chromium/WebKit. Todos los UUID visibles quedan representados, los externos no se dibujan y los colores individuales coinciden. La vista nacional sigue agregada.

El ajuste de la prueba heredada de agrupación grande hace explícito «Todo Ecuador» antes de comprobar el grupo: limpiar filtros conserva correctamente el encuadre. También usa el contador mayor real, sin asumir un máximo de 99 ni leer el DOM antes de terminar la consulta. No se eliminaron sus aserciones de UUID, anillo completo o paginación.

Resultados detallados, metodología y límites: [VALIDACION.md](VALIDACION.md). Contrato y elección de zoom: [CONTRATO_Y_ZOOM.md](CONTRATO_Y_ZOOM.md). No se entrega una galería antes/después; las capturas son evidencia interna.

## Protección

Rama/worktree: `codex/app-mapeo-2-map-markers-v5-1`, dentro de `.local/git-delivery/app-mapeo-2-map-markers-v5-1`. Respaldo V5 anterior a editar: `.local/recovery/map-markers-v5-1/v5-source.tar.gz`, SHA256 **8e2b04525f7c6187797d6cf80912a59dafd97fd18deeb317f267fe4bfa75f2f5**. Sus 1843 archivos se restauraron físicamente y verificaron. La auditoría final comprueba código, HEAD y estado Git de los 12 worktrees previos, incluido V5.

No se aplicó ninguna migración. El frontend V5.1 reutiliza el laboratorio V5 existente; su migración de presentación exacta permanece únicamente allí. Las pruebas heredadas de campo crean ENSAYO mediante el flujo existente en ese laboratorio compartido; no se afirma que sus tablas de ensayo sean inmutables. No se cambió esquema, RPC, RLS, grants, autenticación, GPS, formularios de campo, sincronización offline ni código de fotografías privadas. Los archivos SQL y dependencias permanecen iguales al respaldo V5.

No se tocaron Cloudflare, Supabase Cloud o la aplicación online. **Sin commit, push ni despliegue.**

Para volver al comportamiento anterior, abrir V5 en 5471 o su worktree intacto. V5.1 puede detenerse cerrando su ventana y servidor5475, después de verificar sus PID; no detener la pasarela5253 ni el VM V5 compartido. Los comandos están en `tools/markers-lab/README.md`.

## Límites reales

En una posición idéntica o inferior a un píxel, unos círculos pueden cubrir otros: se conservan todos y el listado contextual resuelve la elección. No se falsea su separación ni se colorea un agregado como si fuera una farmacia.

Las pruebas de carga interceptan respuestas ENSAYO en navegador y verifican la lectura completa; no insertan5000 filas ni certifican capacidad SQL o red de producción. El caso de 5000 individuales tarda aproximadamente2,64s en Chromium y 1,74s en WebKit hasta el último frame de marcadores observado en este equipo compartido con otras pruebas. No se impone un límite artificial para mejorar esa cifra. Los dispositivos físicos y tecnologías de asistencia reales siguen pendientes.

Se registró el desajuste documental previo entre DESIGN.md y su sidecar; una actualización mediante `document` puede reconciliarlo aparte. No se amplió esta corrección de marcadores para rehacer el sistema visual.
