# Validación V3

## Suite ejecutada

| Prueba | Resultado |
|---|---|
| `npm test` | 295/295, 22 archivos |
| `npm run lint` | Sin errores |
| `npm run build` | Correcto; avisos heredados documentados |
| Build V3 pilot-lab | Correcto; avisos heredados documentados |
| Playwright Chromium + WebKit | 39 aprobadas, 1 no aplicable, 40 casos totales |
| Suite heredada V2 | Sus 26 casos aprobados dentro de la matriz completa |
| Seguridad local real | Admin/supervisor permitidos; field/anónimo denegados; foto privada autorizada verificada por SHA |
| Integridad | Los nueve worktrees previos, incluida V2, verificados por HEAD, estado Git y hashes |
| Seguimiento: Chrome con ventanas nativas | 24 combinaciones, 48 comprobaciones de rueda/Fin aprobadas; falso positivo anterior reproducido |

El seguimiento cambió exclusivamente la herramienta de apertura de la vista previa y añadió su regresión nativa; no cambió el frontend compilado ni sus contratos. Se volvió a ejecutar lint e integridad. La suite funcional completa de la tabla corresponde a la implementación V3 ya verificada; no se presenta como una segunda ejecución tras el ajuste de la ventana. La evidencia adicional está en `native-scroll.json` y `logs/native-scroll.txt`.

El único caso no aplicable es el gesto nativo por CDP en WebKit, que no dispone de esa interfaz. No es una prueba funcional fallida ni se oculta como aprobada. El gesto sí se ejecutó con éxito en Chromium táctil. En WebKit móvil se cubrieron toque de marcadores/opciones, teclado, End, foco y geometría de final de página. Su implementación Playwright no admite mouse.wheel móvil; la matriz usa End allí.

Los casos cubren registro online y offline de ENSAYO, recuperación con el mismo UUID, roles, consulta privada de foto, selección exacta de visita, GPS maestro, ausencia de coordenadas, grupos compartidos, filtros/chips/limpieza, producto y disponibilidad, errores y reintento, retorno de encuadre y foco, menú, teclado de opciones y análisis largo. No cambiaron datos operativos ni código de campo.

La auditoría de scroll se registra por pantalla y ancho en `evidence/scroll-final.json`, con reproducción previa en `scroll-baseline.json`. La revisión visual interna cubrió 320/390/768/1440 sin desbordamiento horizontal; no se entrega una galería de imágenes. La apariencia sigue pendiente de revisión del usuario.

## Rendimiento

Tres contextos nuevos de Chrome por versión en el mismo Mac/backend local, sin throttling. Se lee el build V2 intacto y el build V3. Son medianas de laboratorio, no promesas sobre teléfonos físicos o concurrencia nacional.

| Medida | V2 | V3 |
|---|---:|---:|
| FCP, ms | 112.0 | 84.0 |
| Acceso listo, ms | 105.1 | 90.1 |
| Mapa autenticado, ms | 1334.5 | 827.9 |
| Filtro, ms | 53.1 | 45.5 |
| 1000 entradas / 1000 farmacias, ms | 26.7 | 24.2 |
| 1000 grupos / 5000 farmacias, ms | 29.2 | 29.3 |
| JS+CSS gzip, bytes | 346386 | 349613 |

El total comprimido aumenta **3227 bytes**, aproximadamente 3,2 KiB, sin librerías nuevas. Filtros y mapa quedan en el mismo orden de magnitud; tres muestras no prueban una mejora estadística, pero no muestran un deterioro significativo en estos recorridos.

El estrés intercepta respuestas solo en el navegador: una nube conectada de 1000 entradas, con 1000 o 5000 farmacias sumadas. Ambas versiones reducen esa nube a una agrupación, conservando el total. No mide 1000 pines individuales simultáneos ni se extrapola ese resultado a otra distribución. Las pruebas unitarias comprueban además 1000 puntos separados, identidad/coords y conteos, y que la oficina anterior no recibe controles ni presentación V3 sin solicitarla explícitamente. Ningún punto de estrés se inserta en DB ni se presenta como métrica comercial.

Datos crudos: `evidence/performance.json`. Los avisos Vite sobre chunk >500kB e importación inefectiva de cityCartography se conservan en logs; no se ajustó el umbral para ocultarlos.

## Alcance de seguridad y dispositivos

El frontend, worktree y origen V3 son nuevos. Se reutiliza el backend desechable local APP_MAPEO_VISUAL_PREVIEW con cuentas ficticias y Auth/PostgREST/Storage reales. Las pruebas heredadas añadieron ENSAYO; no se cambiaron permisos, RLS, migraciones, fotos autorizadas, sincronización o formularios de campo. No hubo Cloudflare/Supabase Cloud, commit/push ni despliegue.

El backup de 1690 archivos se restauró y comprobó antes de editar. `evidence/preservation.json` registra la preservación. Quedan pendientes teléfonos y trackpad físicos, VoiceOver/TalkBack y aceptación del usuario. Una suite aprobada o un detector sin bloqueantes no equivale a aprobación visual u operativa.
