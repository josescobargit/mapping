# Auditoría de la versión anterior

Base: worktree `codex/app-mapeo-2-visual-refresh`, HEAD `c7787e0ec415e6d357f1d3a8d4936f53378b618e` más sus cambios sin commit. Inspección realizada el 10 de noviembre de 2026, UTC−5. El HEAD por sí solo no contiene la versión visual: su snapshot completo se preservó antes de trabajar.

## Alcance y contexto

Modo Operate. React/TypeScript/Vite, Leaflet, CSS nativo y repositorio Supabase existentes. Administradores y supervisores buscan farmacias únicas, localizan su maestro y consultan una visita por UUID. El mapa, la actividad recibida, la fecha de visita y las verificaciones comerciales son hechos diferentes. Las cantidades de prueba salen del laboratorio desechable, sin representar actividad comercial real.

La pregunta principal es «¿Dónde está esta farmacia y qué evidencia llegó de su última visita?». La firma existente —recepción → farmacia → visita UUID → foto privada— se conserva. Identidad verde, sans de sistema, sidebar y destinos móviles Mapa/Visitas/Farmacias se mantienen. No corresponde elegir una identidad alternativa.

## Hallazgos y resolución

| Prioridad | Antes | Cambio de esta ronda | Evidencia |
|---|---|---|---|
| Alta | Agotado usa ámbar; No comercializa usa rojo, sugiriendo una alerta que no existe | Coral para Agotado; gris frío para No comercializa; símbolos y texto distintos | Dashboard, ficha y pruebas semánticas |
| Alta | Grupos próximos y farmacias con el mismo GPS pueden requerir explorar a zoom máximo; el callback de área del Centro no aplica un bbox al listado | Explorador paginado por límites originales, UUIDs independientes y coalescencia de símbolos que colisionan | Pruebas de grupo, toque y conservación |
| Media | Carga de indicadores muestra guiones y las consultas de ficha/actividad muestran texto genérico | Skeletons de estructura, finitos, con estado accesible; error separado, sin ceros inventados | Capturas de carga/error y pruebas |
| Media | Marcadores y grupos se parecen visualmente; selección carece de localización temporal | Punto neutral frente a contador redondeado; anillo persistente y pulso limitado al seleccionado | Selección y reducción de movimiento |
| Media | Sin control compacto de capas | Disclosure flotante: OSM claro y contornos existentes activables | Prueba de visibilidad de la capa y Escape |
| Media | Fecha de recepción se omite cuando coincide exactamente con la de visita | Se etiquetan ambos tiempos y se añade `<time dateTime>` | Historial y prueba UUID |
| Baja | Barras accionables no explican siempre su acción | Instrucción de filtro, títulos con magnitud/unidad y estado presionado | Dashboard |

## Lo que funciona y se preserva

Navegación y restauración de foco; rutas administrativas; selección exacta de visitas; consulta de GPS maestro; filtros y períodos UTC−5; identidad estable de farmacias; fotos autorizadas; listado de establecimientos sin coordenadas; formulario y sincronización de campo. Las barras son apropiadas para comparaciones; el contrato actual no entrega una serie temporal agregada. Los KPI sin destino siguen siendo estáticos y no reciben hover que sugiera una acción inexistente.

## Limitaciones conocidas

El bundle autenticado ya excedía 500 kB minificado y existía una importación dinámica inefectiva en cartografía heredada. La ronda conserva estos avisos; no amplía el alcance a reorganizar autenticación u otros módulos. Las capturas de comparación bloquean deliberadamente teselas OSM para ser repetibles y muestran la geometría Natural Earth local con su atribución. Una captura adicional registra la disponibilidad real de OSM, por separado.
