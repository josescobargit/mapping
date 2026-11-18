# Auditoría visual — APP MAPEO 2.0

10/11/2026. Alcance: centro administrativo, mapa, actividad, historial e indicadores; React/TypeScript y CSS existente. Modo full de make-interfaces-feel-better. El formulario de campo, persistencia, APIs, cálculos, RLS y Storage permanecen fuera del rediseño.

Se revisaron las capturas verificadas de la base a 1440, 768, 390 y 320 px, detalle y fotografía, el CSS y los componentes reales. Son capturas previas del laboratorio de Centro de operaciones, no datos Cloud. Se conservan sus hashes en el punto de recuperación. El enlace Figma Make fue accesible en navegador; se observaron Resumen, Visitas y Mapa nacional. Las cuatro capturas independientes mencionadas no estaban adjuntas. Se usa como inspiración visual, nunca como fuente comercial ni cartográfica.

| Categoría | Evidencia inspeccionada | Hallazgo |
|---|---|---|
| Tipografía | operations.css, office.css, capturas de lista/detalle | La jerarquía de actor, farmacia y fechas necesita más separación; cifras ya tabulares. |
| Superficies | Hoja, indicadores, filtros, navegación superior | Oficina sin sidebar operativa; las tareas se agrupan en dos pestañas. No hay un sistema verde compartido. |
| Movimiento | CSS, Leaflet, panel y detalles nativos | Se conserva el feedback estático; falta tematizar selección y foco. No se necesita GSAP. |
| Iconos | Cabecera, marcadores, acciones | Falta una familia discreta para reconocer destinos y evidencia. Las formas de disponibilidad sí existen. |
| Rendimiento | dependencias, carga lazy, consultas | Preservar paginación y consulta de negocio; no incorporar paquetes ni fuentes remotas. |

| Severidad | Ubicación | Antes | Después propuesto | Por qué |
|---|---|---|---|---|
| MEDIUM | OperationsWorkspace.tsx, cabecera | Navegación superior general, tareas del mapa mezcladas | Sidebar con áreas reales y tres destinos móviles | Reduce búsqueda de destinos sin crear funciones inexistentes. |
| MEDIUM | operations.css, filas recientes | Toda la evidencia apilada incluso en escritorio | Alineación comparable desktop, lectura vertical móvil | Permite distinguir farmacia, dos tiempos y acciones. |
| MEDIUM | office.css, detalle y mapa | Selección de marcador sin señal persistente propia | Aro seleccionado y ficha con jerarquía de visita | La selección se reconoce con forma, no solo color. |
| LOW | operations.css y office.css | Paleta pizarra heredada y radios de 4/8/16 | Tokens verdes y radios de control/panel compartidos | Consistencia visual sin reemplazar arquitectura. |

## Decisiones descartadas

- Copiar porcentajes, productos y geografía Figma: no proceden de nuestros registros.
- Añadir exportación, configuración territorial o endpoints nuevos: no están implementados ni autorizados.
- Instalar GSAP, otra librería UI o fuentes remotas: CSS y system sans resuelven feedback y rendimiento.
- Cambiar fecha de recepción o ordenar por fecha de visita: rompería el comportamiento confirmado.

## Skills revisadas y uso

Impeccable 4.8.0: contexto, dirección Operate fijada en el encargo, suelo de calidad, detector final y revisión/documentación independientes. design-taste-frontend: lectura de app-screens, sorteo y elección accent-ladder, inspector real a tres tamaños. make-interfaces-feel-better: tipografía, superficies, iconos consistentes, transiciones interrumpibles, cifras tabulares y controles táctiles. transitions.dev no aparece entre las skills disponibles; no se instaló. GSAP se consideró y descartó por ausencia de necesidad funcional. No se instalaron skills ni dependencias nuevas.

La dirección, límites y firma se registran en `.impeccable/surfaces/src-features-commercial-office.md`. La referencia no es una comp aprobada. El resultado requiere revisión visual del usuario antes de preparar publicación.
