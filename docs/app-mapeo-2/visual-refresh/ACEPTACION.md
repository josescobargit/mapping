# Rediseño visual profesional — revisión privada

Fecha: 10/11/2026. Rama `codex/app-mapeo-2-visual-refresh`. Base: contenido completo sin commit de `codex/app-mapeo-2-admin-map-ux`; no se reconstruyó la aplicación.

Vista previa: http://127.0.0.1:5251/#/admin/comercial. Se sirve en este Mac, solo loopback, contra un Supabase nuevo desechable. La publicación HTTPS del piloto no cambia. No hubo commit, push, despliegue ni escritura en Supabase Cloud.

## Entrega

La nueva identidad usa verde profundo, superficies claras, system sans y tokens locales de color, espacio, radios, estados y transición. El mapa real Leaflet/OpenStreetMap sigue siendo el área principal. La marca identifica APP MAPEO 2.0; no se copian la identidad, cifras, productos, porcentajes ni geografía decorativa de Figma.

- Sidebar de escritorio: Mapa nacional, Visitas e historial, Farmacias, Indicadores, Equipo y catálogos (solo administrador), Mi cuenta y cierre de sesión. Equipo y catálogos lleva a Administración existente; no se inventan gestión territorial, exportación ni otra configuración.
- Móvil: Mapa, Visitas y Farmacias abajo, tal como confirmó el usuario. Menú nativo accesible para cuenta y destinos secundarios. Tablet repliega el sidebar.
- Búsqueda y filtros mantienen sus dimensiones y reglas. El listado de visitas presenta columnas comparables en escritorio y hechos apilados en móvil; usa la misma recepción paginada existente, no un nuevo contrato de consultas.
- Detalle e historial distinguen información maestra, disponibilidad y visita seleccionada. Fotos siguen requiriendo autorización y URL firmada de 60 segundos.
- Marcadores mantienen neutralidad general y las cuatro formas/etiquetas existentes al seleccionar producto. La selección se señala por contorno; si varios establecimientos comparten agrupación en esa ubicación maestra, se señala la agrupación, sin separar artificialmente puntos, cambiar cantidades ni mover coordenadas.
- Movimiento CSS limitado a feedback breve de controles; se respeta reducción de movimiento. No hay nueva librería, animaciones de entrada, predescarga ni caché offline de teselas.

## Comportamiento preservado

Actividad reciente sigue ordenada por `received_at` y UUID, filtrada por recepción dentro del período. Indicadores mantienen `recorded_at`; altas, `created_at`; disponibilidad conserva la última revisión hasta el final. No revisado no significa agotado. Fecha no oculta farmacias del mapa general salvo modalidad expresa.

Recepción → UUID de farmacia/visita → coordenadas maestras → visita exacta → fotografía privada mantiene el recorrido de la base. Sin coordenadas se abre la ficha y se explica la ausencia del marcador. Campo, formularios, GPS, IndexedDB, sincronización, modelos, SQL, backend y APIs se comparan por hash con el punto de partida.

Única modificación autorizada fuera de presentación/configuración de herramientas: añadir exactamente `http://127.0.0.1:5251` a la allowlist de ensayo `pilot-lab`. El usuario la autorizó expresamente. Sigue exigiendo allowlist compilada y navegador/API de mismo origen; no se amplía pilot-cloud ni un permiso de datos. Se añade regresión positiva y negativa de ese origen.

## Evidencia y pruebas

Resultados comprobados:

| Comprobación | Resultado |
|---|---|
| Vitest | 284 pruebas aprobadas, 18 archivos; incluye reglas comerciales, offline y SQL PGlite. Auth/Storage en PGlite son fixtures, no servicios HTTP. |
| Navegadores | 14/14 aprobados, sin omitidos ni flaky; Chromium escritorio y WebKit iPhone emulado. |
| Seguridad real | 18 comprobaciones con GoTrue, PostgREST y Storage de este laboratorio: admin/supervisor, denegación campo/anónimo, fotos ajenas y SHA de foto autorizada. |
| TypeScript / lint / build | Correctos; avisos heredados descritos abajo. |
| Inspector de diseño | 0 FAIL y 0 WARN a 1440, 768 y 390; 320 revisado en captura y recorrido responsive. |
| Detector Impeccable | Una ejecución: 53 advisories de paleta/tamaño/radio contra el sistema azul anterior, sin otros tipos. Se conservan en bruto y se contrastan con la nueva documentación; no se volvió a ejecutar. |
| Tamaño JS+CSS | 339,736 → 345,481 bytes gzip (cada archivo por separado): +5,745 bytes, +1.69%; mismas dependencias. No es medición de concurrencia ni tiempo de red. |
| Integridad | Siete worktrees previos preservados y 1.517 archivos de la base idénticos en su origen; código protegido del nuevo worktree comparado por hash. |

Los catorce recorridos cubren alta online por campo, foto, sincronización y cambio de rol; localización sin filtros, centrado maestro, visita exacta y foto; búsqueda/fechas/mapa/indicadores responsive; foco y bloqueo de campo; ficha sin coordenadas; destinos móviles y menú con teclado/Escape; error recuperable y supervisor sin administración; regreso por teclado desde Visitas, Farmacias y marcador, recuperando contexto y foco sin perder filtros. Se prueba error de consulta controlado, no se atribuye ese fallo ficticio al servidor real. La matriz bloquea service workers únicamente en el harness para interceptar respuestas con precisión; no modifica la PWA. El offline conserva pruebas automatizadas heredadas y hashes, sin nueva aceptación física.

Errores corregidos durante el trabajo: legibilidad y jerarquía de lectura mediante datos de 13 px; acción Buscar conectada al token primario; pestaña activa con subrayado recto; lista móvil con menos elementos por encima; resaltado de la agrupación cuando varios establecimientos comparten coordenadas. La revisión independiente pidió recuperar contexto y foco al volver de una ficha: se conserva su vista, panel, desplazamiento y disparador, con fallback al mapa si el marcador desaparece por agrupación; el texto de regreso ahora nombra su destino. La carga tardía de una ficha respeta el foco si la persona ya se movió. Enter/Espacio activan el mismo evento de los marcadores que el clic, sin un camino de negocio distinto. En el montaje se creó la foto de ensayo que faltaba antes de ejecutar fixtures, se añadieron globals Node al lint de herramientas nuevas y se adaptaron selectores a navegación/zonas visibles. No se corrigió ninguno de estos casos editando RLS, negocio u offline.

Los resultados finales se adjuntan en `evidencia/`, con manifiesto SHA-256, logs, revisión visual e identificación del laboratorio. Ver [auditoría](AUDITORIA.md), [comparación](COMPARACION.md) y [sistema visual](SISTEMA_VISUAL.md).

Las pruebas de navegador usan Chromium de escritorio y WebKit emulado iPhone. Su GPS y fotografía son sintéticos; no acreditan cámara, GPS, instalación PWA ni accesibilidad con lectores de pantalla en hardware real. La confirmación previa del usuario sobre el iPhone corresponde a la versión anterior.

Las capturas automatizadas bloquean exclusivamente teselas OSM para evitar descargas repetidas. Se ve contorno público de referencia real con atribución; el mapa no es una ilustración inventada. Navegación normal mantiene OSM. La excepción `broken-image` del inspector se limita a las teselas bloqueadas, no a fotos privadas.

## Protección y recuperación

Antes de editar se verificaron 1.517 archivos de código, documentos y dirección heredada. Archivo de recuperación privado: `.local/visual-refresh-20261110/admin-map-ux-recovery.tar.gz`. SHA-256: `6e79efa1126866333c1830b8758ea376315ba518297b0eb7dcd43c4554038ba3`. Cada archivo del tar se contrastó con su origen. No es un respaldo de datos Cloud ni contiene bóvedas de los laboratorios.

El laboratorio usa una VM/motor nuevos, proyecto Docker `mapeo-visual-991a5d0cac6f`, HTTP 5251 y HTTPS local 5463. HTTPS local tiene CA privada no instalada; la revisión utiliza HTTP loopback, contexto seguro permitido por navegadores. No hay escucha LAN. Credenciales, cuentas, discos y fotografías se crearon de nuevo. Se reutilizaron únicamente ejecutables instalados, dependencias locales y migraciones de código, no volúmenes ni cuentas.

Para volver a la experiencia anterior, conservar su worktree/laboratorio en 5241 y cerrar la ventana de revisión 5251. Para detener solo este laboratorio, seguir `tools/visual-lab/README.md`: verificar propósito/motor, terminar únicamente su gateway y detener su VM con su LIMA_HOME explícito. No borrar volúmenes de otros entornos. Para reconstruir el código anterior, comprobar SHA-256 del archivo y extraerlo en un directorio nuevo vacío; nunca encima de main, RC2, la base o el piloto.

Herramientas cloud bloqueadas también en esta rama. El informe de preservación comprueba los siete worktrees anteriores, contenido de la base y código protegido, sin cambiar sus estados Git. Ningún paso de publicación se preparó ni ejecutó.

## Riesgos y pendientes

Revisión visual del usuario antes de preparar publicación. Pruebas físicas del nuevo recorrido en iPhone/Android, lectores de pantalla reales y medición nacional representativa pendientes. Persisten avisos de compilación heredados de chunks grandes e importación dinámica ineficaz. La comparación de bytes no equivale a una prueba de carga. No se declara listo para producción ni personal de campo.

## Revisión final y archivos

La revisión independiente inicial pidió un único arreglo de regreso/contexto/foco. El verdict pass lo puntuó **resolved** y devolvió **disposition: ship**, limitado a ese arreglo; reabrió los once captures definitivos y comprobó la nueva regresión de teclado. No es autorización de publicación ni certificación física/productiva. Los dictámenes completos se conservan en evidencia.

Ver [archivos afectados y límites](CAMBIOS.md). El modo full de make-interfaces-feel-better queda verificado para tipografía, superficies, iconos y rendimiento de recursos dentro de oficina; feedback CSS breve y reducción de movimiento revisados en fuentes, pero no se realizó una reproducción manual al 10% de velocidad. Lector de pantalla físico y el resto del producto quedan fuera de este juicio visual.
