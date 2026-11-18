# Rendimiento antes/después

Tres contextos nuevos de Chrome por build, mismo Mac y backend local. Medianas, sin throttling de CPU/red, teselas bloqueadas y autenticación real de cuentas ficticias. Estas cifras describen el laboratorio; no equivalen a dispositivos físicos, red de campo ni concurrencia nacional.

| Medición | Antes | Después |
|---|---:|---:|
| Primera pintura de contenido (ms) | 96.0 | 92.0 |
| Pantalla de acceso lista (ms) | 95.1 | 86.4 |
| Mapa autenticado tras ingresar (ms) | 838.2 | 826.1 |
| Respuesta de filtro (ms) | 52.0 | 38.8 |
| Render de 1000 entradas / 1000 farmacias (ms) | 67.3 | 22.6 |
| Render de 1000 agrupaciones / 5000 farmacias (ms) | 102.7 | 29.8 |
| JS + CSS de todos los chunks (bytes) | 1235838 | 1252083 |
| JS + CSS gzip (bytes) | 342805 | 346386 |

El peso comprimido total aumenta **3581 bytes** (aproximadamente 3,5 KiB), sin dependencias nuevas. El mapa autenticado y la pintura inicial están en el mismo orden de magnitud; tres muestras no acreditan una mejora estadística de carga.

En el estrés se intercepta únicamente la respuesta del mapa en el navegador: 1000 entradas en una nube espacial conectada. Antes crea 1000 símbolos DOM; después coalesce esa nube en un contador correcto de 1000 o 5000 farmacias. La reducción medida corresponde a menos símbolos visibles, no a una promesa de que 1000 nodos individuales se dibujen más rápido. No se insertan estos puntos en la base de datos y sus cifras no aparecen en las capturas de comparación.

El algoritmo también se midió con **1000 puntos aislados**, manteniendo 1000 salidas y sus UUID, en 20 ejecuciones de Node: mediana **5.038 ms**. Esta última cifra mide procesamiento puro, sin DOM ni red. La suite incluye conservación de conteos, coordenadas, estados, UUID y límites originales de agrupación.

Se conservan dos avisos previos de Vite: chunk autenticado superior a 500 kB minificado e importación dinámica inefectiva de cityCartography. No se silenció ni cambió el umbral para ocultarlos. Quedan fuera de esta ronda los cambios de partición de módulos de autenticación/cartografía heredada.

Datos crudos y metodología: `evidence/performance.json`. Logs de compilación: `evidence/logs/build-*-stdout.txt`; los avisos anteriores fueron emitidos en stderr y se documentan aquí. No se presentan números sintéticos como métricas comerciales.
