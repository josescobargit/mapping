# Validación V5

## Resultado final

| Comprobación | Resultado |
|---|---|
| Unitarias | 302/302, 23 archivos |
| Navegador | 55 pasan, 1 omitida CDP en WebKit, 0 fallidas, 0 flaky |
| Motores | Chrome y WebKit emulado |
| Tamaños | 320, 390, 768, 1440 px; ventanas nativas 1280×673, 900×553, 500×633 |
| Lint / TypeScript / build general / build preview | Pasan |
| Scroll emulado | 32 combinaciones, rueda y teclado al final |
| Scroll Chrome nativo | 24 combinaciones, 48 comprobaciones; todas pasan |
| Presentaciones UUID | 12 casos de roles/SKU/períodos; rechazo de entradas y roles sin autorización |
| Contrato agregado | Conteos/estados completos comparados con todas las páginas; sin duplicar UUID; ficha temporal coincidente |
| Seguridad | Guardias oficina, fotos privadas, foto ajena denegada y hash autorizado comprobado |
| Preservación de archivos | 11 worktrees anteriores, 1783 archivos recuperados y comprobados |
| Clon previo a migración | 100 tablas verificadas por filas/hash; motor Docker independiente |
| Backend original auditado | 11 tablas comerciales y 3 funciones sin cambios; 203 RLS idénticas con V5 |
| Revisión independiente | Ambos materiales resueltos; `ship` exclusivamente para esa lista |

## Rendimiento local

Tres contextos fríos por compilación, mismo clon V5. La compilación de comparación lee V4 sin modificar su fuente y escribe en el runtime V5; no se consulta su backend original. Chrome sin limitación artificial de CPU/red, teselas bloqueadas, administración ficticia. Se midió mientras se ejecutaban otras regresiones locales: son observaciones de desarrollo, no un benchmark de producción.

| Código | Total JS/CSS gzip (bytes) | Login→mapa mediana ms | Cambio de período mediana ms | 1000 farmacias mediana ms | 5000 farmacias mediana ms |
|---|---:|---:|---:|---:|---:|
| V4 | 351,457 | 1358.5 | 64.3 | 45.2 | 60.0 |
| V5 | 356,440 | 1363.0 | 121.7 | 32.9 | 34.3 |

La selección de período incluye descubrir el control avanzado en V5: el alcance de la interacción difiere. El tiempo del filtro aumenta en esta medición; el mapa inicial queda en un rango parecido. El incremento global del bundle es de unos 5 KB gzip (aproximadamente 1,4%). Sin nuevas dependencias.

Cada carga sintética aporta 1000 features conectadas por colisión. La primera representa 1000 farmacias individuales; la segunda representa 5000 mediante 1000 features de cinco. En ambas versiones terminan en un símbolo y un anillo visible; se esperó a que el conteo representado coincidiera con el total y a que el anillo estuviera renderizado. Esto verifica procesado/agrupación, no 1000 anillos simultáneos ni rendimiento de red real. Las respuestas se interceptan solo en navegador y no escriben en la base.

## Evidencia y reproducción

Los archivos de `evidence/` contienen logs finales saneados, resultados JSON de navegador, scroll, contratos, seguridad, preservación, rendimiento y revisión visual. Las capturas internas actuales están en `.impeccable/review/`, no en una galería de entrega. `SHA256.json` inventaría los artefactos y fuentes V5 relevantes.

Los comandos de reproducción y reanudación segura están en `tools/explorer-lab/README.md`. La comparación de compatibilidad `presentation-contract.json` se hizo antes de insertar fixtures V5; no se confunde con el contrato actual `presentation-fixture-contract.json`.

Se conservaron los casos heredados: se ajustaron las rutas de acceso a paneles/filtros, gestos táctiles reales en WebKit, foco tras el cierre y las aserciones de campos ocultos deliberadamente mientras el panel móvil está abierto. La nueva prueba de primera vista exige al menos 200 px de cartografía visible en el viewport corto además de mapa ancho y altura propia mayor de 260 px. No se retiraron recorridos de UUID, visita exacta, foto privada, última revisión, permisos, GPS maestro, offline ni paginación.

## Límites

Emulación no equivale a dispositivo físico, VoiceOver o trackpad real. La prueba nativa demuestra el defecto que podía ocultar un viewport fijo y valida `viewport:null`. El fallback local muestra contornos geográficos y un aviso de teselas ausentes; no inventa cartografía callejera. La inspección visual acredita sus capturas; las pruebas funcionales se acreditan por separado.

La revisión y documentación se delegaron con contexto fresco usando los contratos alternativos `degraded` de Impeccable: el harness no expone un selector de sus roles shipped. El veredicto final califica únicamente las dos correcciones solicitadas. V5 sigue pendiente de aprobación visual del usuario.
