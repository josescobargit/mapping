# V5.1 — comportamiento y contrato de datos

El encargo confirma la estructura/navegación V5 y cambia solo presentación/exploración de marcadores. No se reinicia el diseño visual. La aprobación de esa estructura no se presenta como aprobación de la entrega V5.1.

## Rangos medidos

Leaflet instalado, `fitBounds`, padding 32px y dimensiones reales del mapa V5; cuatro anchuras320/390/768/1440. La evidencia original está en `evidence/zoom-audit.json` y conserva coordenadas y resoluciones.

| Escenario | Escritorio 1440 | Tablet 768 | Móvil 390 | Móvil 320 |
|---|---:|---:|---:|---:|
| Ecuador continental | 6 | 6 | 5 | 5 |
| Sierra centro, encuadre regional de revisión | 7 | 7 | 7 | 7 |
| Quito, encuadre urbano de revisión | 10 | 10 | 9 | 9 |
| Guayaquil, encuadre urbano de revisión | 11 | 10 | 10 | 10 |
| Extensión amplia de cartografía Quito existente | 9 | 9 | 8 | 8 |
| Extensión amplia de cartografía Guayaquil existente | 9 | 8 | 8 | 8 |

Las extensiones cartográficas completas son áreas de cobertura más amplias que los encuadres urbanos usados para revisar la ciudad. No se atribuyen límites administrativos nuevos a estos rectángulos. Se escoge **zoom 2–8 agregado;9–19 individual**, de forma determinista sobre el zoom real. El umbral permite que incluso el encuadre urbano más amplio de Quito en teléfono ya sea individual, manteniendo agregada la revisión regional/nacional. No depende de cuántos puntos se encuentren ni de su distancia visual.

## Auditoría de consultas

`commercial_office_map` devuelve agregados en cuadrícula; puede bajar su `effective_zoom` para conservar un máximo de 1000 features. Incluso a zoom alto, dos UUID con GPS idéntico pueden seguir en una sola celda. Por tanto sus centroides no se reinterpretan como establecimientos.

El RPC existente `commercial_office_pharmacies` ya admite filtros, bounds, cursor y `page_size` de 1 a 100. Devuelve UUID, GPS maestro, nombre, estado comercial y última revisión individual. Conserva guardia de oficina, RLS, regla temporal y presentación exacta aplicada en el laboratorio V5. **No hace falta ampliar el backend.**

Lejos: se conserva el agregado completo del servidor, composición y coalescencia visual de V5. Cerca: se usa el total autorizado de la consulta de mapa como comprobación y se recorren todas las páginas de 100 filas del mismo viewport/filtros. No se publica el resultado hasta terminar. Se rechazan UUID duplicados, filas fuera de bounds, paginación repetida, error/cancelación y diferencia frente al total esperado. Cada feature cercano tiene count1, UUID y coordenadas originales de una fila real.

La paginación existente no ofrece un snapshot transaccional entre solicitudes: una modificación concurrente puede producir reintento explícito si cambia el total. No se promete consistencia transaccional nueva ni se oculta una página fallida. Cambiar zoom/filtros cancela la consulta anterior y los resultados tardíos no se publican.

Se evita activar todo Ecuador como DOM individual: el servidor delimita la zona visible; el modo nacional usa agregados. No se introduce un límite arbitrario de marcadores cercanos ni se utiliza solo la primera página.

## Superposiciones

Los círculos permanecen todos en su GPS. El índice espacial solo encuentra candidatos dentro de la huella tocada; no fusiona UUID, no desplaza coordenadas y no produce un nuevo centro geográfico. Si varios objetivos coinciden, abre «Elegir farmacia» en el panel existente, con nombre, estado/símbolo y revisión individual. Elegir un nombre abre su UUID y conserva acceso a visitas/fotos. La lista presenta20 nombres por tramo y conserva el tramo abierto al volver de una ficha.

Un contador pequeño en la esquina indica superposición; el círculo y su color siguen perteneciendo a una farmacia individual. En coordenadas idénticas o separación inferior a un píxel algunos círculos se cubren físicamente: se resuelve la ambigüedad con la lista contextual y foco individual, sin simular dispersión. Los objetivos44px pueden solaparse en ese caso intencional exigido por el encargo; el selector ofrece el acceso inequívoco. Los clusters nacionales siguen siendo símbolos mayores con contador central/anillo.

La selección añade contorno y eleva el símbolo enfocado; conserva el color comercial. No hay pulsación permanente ni dependencias nuevas. «Acercar al grupo» aumenta al menos un nivel cuando el ajuste al rectángulo por sí solo no avanza, hasta el máximo de Leaflet. Se cambia el encuadre, nunca las coordenadas maestras.

## Alcance preservado

Rail, distribución, filtros, panel plegable, ampliación, navegación móvil, indicadores, historial, fotografías privadas y scroll conservan V5. El resumen semántico de la leyenda distingue individuales de anillos lejanos. El UUID verificado no se vuelve a copiar a un objeto de filtros nuevo si ya coincide con el UUID seleccionado; esta estabilización evita consultas redundantes sin cambiar el contrato comercial.

La migración de presentación exacta permanece exclusivamente en el laboratorio V5 existente. V5.1 no modifica funciones, tablas, RLS, grants, Auth, GPS, formularios de campo, sincronización offline ni código de fotografías. Las regresiones de campo usan exclusivamente datos ENSAYO de ese laboratorio. Cloudflare, Supabase Cloud y la aplicación online quedan fuera de estas herramientas.
