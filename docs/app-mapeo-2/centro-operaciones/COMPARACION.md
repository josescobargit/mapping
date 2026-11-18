# Comparación antes/después

La vista anterior y la propuesta se capturaron sobre el mismo backend de ensayo aislado, sin usar registros privados del piloto. Los siete estados finales son viewports completos de 844 px, no maquetas. Chromium en Mac con viewports responsive; WebKit móvil se comprobó por separado con emulación iPhone 13. Los estados desplazados se identifican como tales.

| Tarea | Antes | Después |
|---|---|---|
| Encontrar una visita recién sincronizada | Lista alfabética, sin recepción global. | Panel inicial de últimas recepciones, orden estable por recepción/UUID. |
| Buscar un establecimiento | Nombre dentro de filtros. | Buscador directo por nombre, ciudad, dirección o cadena. |
| Visita antigua recibida hoy | Puede quedar fuera de primeras páginas del historial. | Aparece según recepción y abre directamente su UUID. |
| Seleccionar farmacia | Ficha sin recuadrar el maestro. | Foco de mapa con coordenadas maestras y visita exacta abierta. |
| Usar período | Puede ocultar establecimientos. | Mapa general estable; ocultar sin actividad requiere opción expresa. |
| Reanudar supervisión | Actualización manual de partes del panel. | Refresco por ingreso, foco/visibilidad, red o botón, incluido detalle. |
| iPhone | Mapa/listado alternados y filtros con mucho espacio superior. | Controles compactos, mapa primero y botón «Últimas visitas». |

## Capturas

- Escritorio: [antes](evidencia/antes/1440.png) → [después](evidencia/despues/overview-1440.png).
- Tablet: [antes](evidencia/antes/768.png) → [después](evidencia/despues/overview-768.png).
- Móvil 390 px: [antes](evidencia/antes/390.png) → [después](evidencia/despues/overview-390.png).
- [Móvil 320 px](evidencia/despues/overview-320.png), [actividad recibida](evidencia/despues/activity-mobile.png), [foto privada autorizada](evidencia/despues/photo-mobile.png) y [filtros abiertos](evidencia/despues/advanced-mobile.png).

Actividad/foto/filtros son viewports desplazados hasta su tarea, no se presentan como primera pantalla. Las capturas finales se generaron con contextos nuevos y sin GPU después de detectar artefactos de captura al redimensionar; las imágenes defectuosas de diagnóstico no se usan como evidencia de diseño.

## Criterio visual

Se conserva framed-sheet, sistema sans y pizarra/blanco del sistema existente. La cara propia es Ecuador con sus establecimientos y recepciones reales del laboratorio, no tarjetas de métricas inventadas. El mapa ocupa aproximadamente la mitad del primer viewport de escritorio medido por el inspector. Las cifras se calculan en servidor y se alinean con cifras tabulares. Sin decoración, ventas supuestas ni fotos comerciales inventadas.

Los estados de red/API mantienen encabezados, mensajes recuperables y acciones explícitas; fecha, recepción y disponibilidad tienen significados separados. Inspector: 0 FAIL; aviso de alturas distintas defendido porque mapa y streams son áreas de trabajo diferentes. Teselas deliberadamente bloqueadas en automatización, con excepción `broken-image` limitada a ese escenario; la navegación normal usa OSM con atribución. No se aprueba rendimiento nacional ni hardware por estas imágenes.
