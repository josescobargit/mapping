# Capturas y alcance visual del piloto online

Todas las imágenes de `evidencia/capturas/` provienen de la URL pública real, revisión `online-pilot-20261110-v3`, más la recaptura de ambos flujos offline en `v4` (único cambio: referencia textual al bloque de pendientes), con Auth y registros ficticios de Supabase Cloud. No son maquetas. Fecha: 10 de noviembre de 2026. Las contraseñas permanecen ocultas; no se capturaron paneles de claves, sesiones ni URLs firmadas.

Se conserva la identidad Operate descrita en DESIGN.md: tipografía de sistema, pizarra/blanco, separación por líneas y formularios explícitos. La adaptación incorpora safe-area, controles táctiles, cámara/galería, mensajes del piloto y recuperación ante almacenamiento fallido. No se aprobó una identidad nueva ni se generó una comp. El brief `src-features-pilot` documenta la extensión y su exención de semilla.

| Evidencia | Qué demuestra |
|---|---|
| [Mapa de escritorio](evidencia/capturas/remote-map-osm.png) | Carga normal de teselas OSM, atribución, agrupación y listado sobre DB remota. |
| [Mapa móvil](evidencia/capturas/remote-map-mobile.png) | Viewport de 390 px desplazado hasta el mapa, sin cambiar artificialmente su altura durante la captura. |
| [Indicadores móviles](evidencia/capturas/remote-dashboard-mobile.png) | Conteos y gráficos apilados de datos ficticios reales del piloto. |
| [Acceso móvil](evidencia/capturas/remote-login-390.png) | Usuario/contraseña y recuperación por administración. También se comprobaron 320, 537, 768 y 1440 px. |
| [Usuarios](evidencia/capturas/remote-users-390.png), [catálogos](evidencia/capturas/remote-catalogues-mobile.png) y [Mi cuenta](evidencia/capturas/remote-account-mobile.png) | Organización confirmada y consultas terminadas, sin capturas transitorias de carga. |
| [Visita WebKit](evidencia/capturas/iphone-webkit-emulated-visit-before-save.png) | Actividad, observación, cámara y selección de fotografía sintética en motor WebKit emulado. |
| [Pendiente WebKit](evidencia/capturas/iphone-webkit-emulated-offline-pending.png) → [recuperado](evidencia/capturas/iphone-webkit-emulated-offline-recovered.png) | Mismo UUID conservado tras recarga offline; reconexión y foto privada recibida. |
| [Error de almacenamiento](evidencia/capturas/remote-storage-quota-recovery.png) | Error de cuota inyectado en un navegador de prueba: no se confirma guardado; actividad/foto permanecen. |
| [Campo sin oficina](evidencia/capturas/remote-field-office-denied.png) | Ruta administrativa rechazada y ausencia del mapa administrativo para ese perfil. |

Chromium ejecutado en el Mac y sus viewports móviles no equivalen a Chrome Android físico. El WebKit descargado para Playwright no es Safari en un iPhone real. La cámara utiliza un archivo sintético de damero; el GPS tiene coordenadas, precisión y fecha emuladas. La corrección del timestamp de ese fixture no modifica lecturas reales de la aplicación.

Los ocho casos repetidos evitan descargas OSM; la comprobación adicional de mapa utiliza una navegación normal, sin scraping, prefetch ni caché offline de teselas. La referencia Natural Earth está separada de OSM y no sustituye ubicaciones de establecimientos.

El detector se ejecutó una vez sobre los archivos en alcance, sin hallazgos de reglas regex. No midió DOM ni contraste: no se presenta como auditoría exhaustiva. El render se examinó en sus estados reales y se pidió la revisión independiente indicada por FINISH. La ronda inicial indicó `disposition: fix` por la referencia espacial equivocada del aviso offline. Se corrigió el texto, se recapturó el mismo estado y el veredicto del arreglo fue `disposition: ship`, sin pendientes visuales de esa revisión. Ambos informes se adjuntan en `evidencia/visual-review-initial.md` y `evidencia/visual-review.md`; la disposición no implica aceptación operativa.

El contexto heredado informa desfase en sidecar/buildPath de DESIGN.md. Se conserva sin reparación incidental; una actualización explícita de documentación de diseño puede reconciliarlo después. Las pruebas físicas y la aceptación operativa siguen pendientes, independientemente de la disposición visual.
