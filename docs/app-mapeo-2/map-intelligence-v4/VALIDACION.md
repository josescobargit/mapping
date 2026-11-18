# Validación V4

## Resultados

| Comprobación | Resultado |
|---|---|
| `npm test` | 300/300, 23 archivos |
| `npm run lint` | Sin errores |
| `npm run build` | Correcto, incluye TypeScript |
| Build piloto V4 | Correcto; avisos heredados sin silenciar |
| Suite completa Chromium/WebKit | 47 aprobadas, 1 no aplicable, 48 casos |
| Nuevos casos V4 | 8 aprobados, 4 por motor |
| Ajuste final de columnas CSS | Regresión responsive repetida: 2 aprobadas, cuatro anchos por motor |
| Scroll emulado | 32 combinaciones; rueda y Fin alcanzan el último elemento |
| Scroll de ventana nativa | 24 combinaciones, 48 comprobaciones aprobadas |
| Contrato real | Conteos únicos/estados coinciden con todas las páginas y la revisión del detalle, admin/supervisor |
| Seguridad real local | Roles, foto privada propia/ajena y GPS maestro verificados |
| Integridad | Respaldo restaurado de 1733 archivos y diez worktrees anteriores preservados |

El único caso no aplicable es el gesto por CDP en WebKit, interfaz que ese motor no ofrece. El gesto se ejecuta en Chromium; WebKit comprueba toque, teclado, foco y geometría. No se presenta la emulación como teléfono o trackpad físico.

La suite heredada de V3 se conserva en el laboratorio nuevo. El caso de producto/estado ahora elige sabor antes de disponibilidad, conforme a la protección nueva; no se eliminó su comprobación. Los casos de campo registran ENSAYO online/offline y verifican recuperación con el mismo UUID, fotos autorizadas y GPS maestro. No se cambió código de campo para hacerlos pasar. En una primera ejecución faltó la copia del PNG ficticio en el nuevo runtime; se corrigió la preparación y se repitió la suite completa, con el resultado final de la tabla.

Las nuevas pruebas verifican neutralidad inicial y ambigüedad, anillo proporcional exacto, error/recuperación de metadatos, ausencia de solapamientos y objetivos de al menos44 px en 320/390/768/1440. Un total2 con una sola fila de catálogo no se interpreta como único. Los anillos reales usan agregados del servidor; el ejemplo50 es un fixture interceptado de navegador, identificado como tal.

## Rendimiento

Tres contextos nuevos por build, mismo Mac/backend local, sin throttling. Medianas de laboratorio:

| Medida | V3 | V4 |
|---|---:|---:|
| FCP, ms | 96.0 | 88.0 |
| Acceso listo, ms | 102.8 | 85.6 |
| Mapa autenticado, ms | 842.4 | 834.7 |
| Filtro, ms | 46.0 | 50.8 |
| 1000 entradas / 1000 farmacias, ms | 45.3 | 29.7 |
| 1000 grupos / 5000 farmacias, ms | 28.0 | 23.4 |
| JS+CSS gzip, bytes | 349613 | 351456 |

El aumento comprimido es **1843 bytes**, aproximadamente 1.8 KiB, sin dependencias nuevas. Los recorridos conservan el mismo orden de magnitud; el filtro aumenta unos 4.8 ms en esta muestra. Tres repeticiones no demuestran una mejora estadística ni sustituyen concurrencia nacional o dispositivos de campo.

El estrés selecciona el mismo producto/sabor inequívoco en ambos builds. Intercepta 1000 entradas solo en navegador y forma una nube conectada de 1000 o 5000 farmacias. Ambas versiones la coalescen en un símbolo; V4 dibuja además su anillo multicolor y conserva el total. No mide1000 anillos simultáneos ni inserta datos en DB. Las pruebas de layout comprueban adicionalmente1000 puntos separados e identidad/conteos. Datos crudos en `evidence/performance.json`.

## Accesibilidad y QA visual

Nombres accesibles incluyen estados y cantidades; Enter/Espacio abre agrupaciones, Escape cierra, regreso conserva foco, controles móviles tienen al menos44 px y los objetivos no coinciden en diagonal. Los símbolos acompañan al color. No se añadieron animaciones de entrada ni movimiento permanente. La selección hereda solo el pulso breve; `prefers-reduced-motion` lo elimina.

La inspección interna cubrió mapa neutral, mapa coloreado e indicadores en 320/390/768/1440, sin desbordamiento horizontal. La cartografía local permite el ensayo sin descargar teselas OSM; no se presenta ese fondo como una captura de las teselas. Los colores de anillos proceden de los mismos tokens contrastados que la leyenda. Una comprobación automática no sustituye revisión con lector de pantalla real. No se inspeccionó movimiento nuevo a10% porque no se introdujo animación nueva; el comportamiento heredado reducido está cubierto.

El detector Impeccable devuelve un aviso advisory sobre `#84978b`, color del contorno de referencia heredado en NationalMap. No hay bloqueantes. El sidecar de diseño desactualizado se conserva: puede actualizarse mediante `document` sin reemplazar DESIGN.md; no se reparó drift como efecto secundario.

## Límites

Presentaciones múltiples con el mismo nombre/sabor permanecen neutrales hasta autorizar un contrato de variante por UUID. La comprobación de unicidad y mapa no comparte snapshot transaccional. Revisión física con iPhone/Android/trackpad, VoiceOver/TalkBack y aceptación del usuario pendientes. El build piloto conserva advertencias heredadas de chunk grande e importación dinámica de cartografía; los logs las incluyen. No hubo Cloud, cambios de APIs/SQL/RLS, commit, push ni despliegue.
