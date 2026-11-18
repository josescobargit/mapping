# APP MAPEO 2.0 — Explorador geográfico V5

Entrega local para revisión del usuario, 16 de noviembre de 2026. V4 no está aprobada visualmente; este informe tampoco declara aprobada V5.

Vista previa: **https://127.0.0.1:5471**. La ventana Chrome de revisión sigue su área nativa al redimensionarse. Cuenta administrativa ficticia, backend independiente y datos ENSAYO. La URL es local al equipo; el certificado de ensayo no se instala en el sistema.

## Comparación textual

| Antes | Ahora | Beneficio | Verificación |
|---|---|---|---|
| Indicadores superiores y columna permanente reducían la cartografía a una tarjeta administrativa. | Explorador a todo el ancho, rail de 80 px, indicadores en su pantalla existente y panel inicialmente cerrado. Botón Ampliar funcional y restauración con Escape. | Ecuador y sus farmacias son el área de trabajo desde el ingreso. | Chrome y WebKit comprueban ancho, cartografía visible al entrar, ausencia de KPIs/panel, apertura/cierre y ampliación. Capturas internas de 1440/768/390/320, sin overflow horizontal. |
| Lista y ficha competían continuamente con el mapa. | Resultados, actividad, grupo o selección abren un panel opcional. En escritorio ocupa 350 px; móvil ofrece panel inferior 43dvh, ampliable a 78dvh y cerrable. | Se consulta el contexto cuando hace falta y se recupera el mapa mediante un control visible. | Pruebas de panel, grupo, detalle y Escape en ambos motores; el panel móvil conserva cartografía visible encima. |
| Producto/sabor con varias presentaciones mantenían el mapa neutral sin poder resolver la selección. | Presentación por UUID del catálogo existente, paginada y dependiente. La variante inequívoca se adjunta a las consultas y recolorea automáticamente. Estado se habilita solo cuando el contexto está verificado. | Se puede distinguir 370 ml de 750 ml y encontrar las farmacias correspondientes, sin elegir una variante arbitraria. | 12 comprobaciones API reales: administrador/supervisor × dos SKU × actual/histórico/período futuro. Farmacias con estados opuestos; UUID incorrecto/incompatible rechazado; impulsador/anónimo denegados. Recorrido UI exacto pasa en Chrome/WebKit. |
| Filtros y navegación hacia resultados restaban claridad al recorrido geográfico. | Búsqueda, ciudad/cadena, producto, sabor, presentación y estado organizados junto al mapa. En móvil Ciudad/Cadena se consultan desde Filtros. Chips dependientes, limpiar y Enfocar resultados conservan la búsqueda. | Del país a una variante, un estado y sus farmacias con acciones explícitas. | Pruebas de dependencias, errores de metadatos, búsqueda, eliminación de chips, limpieza, leyenda y solicitudes exactas por UUID. |
| Marcadores densos y agrupaciones hacían difícil interpretar y explorar el conjunto. | Círculos compactos, contorno de selección y anillos verde/coral/gris/neutro cuando existe una variante inequívoca. El contador corresponde a farmacias únicas y el anillo usa el conjunto completo del servidor. | Se entiende la composición comercial sin abrir cada farmacia; un grupo se explora por páginas sin monopolizar el mapa. | Fixture de 50 con proporción 20/15/5/10, comparación de agregados frente a todas las páginas, colisiones por tamaño y dos UUID con GPS idéntico. Centro táctil y teclado abren el grupo correcto. |
| La información de variante actual quedaba mezclada con el historial. | Resumen de variante seleccionada y última revisión antes de actividades históricas; acceso a la visita exacta y fotografías privadas conservado. | Se distingue el estado actual de los hechos de una visita anterior. | Regresiones de UUID de visita, selección, revisión histórica, fotografía autorizada, GPS maestro, filtros, encuadre y foco en ambos motores. |
| El usuario veía contenido inferior que no podía alcanzar. Una ventana de prueba con viewport fijo también podía ocultar el final fuera de su área nativa. | Documento con espacio reservado para navegación inferior; panel con scroll propio y propagación al documento. La ventana de revisión utiliza viewport nativo. Controles del explorador con objetivo mínimo de 44 px. | Última fila, ayuda y acción final alcanzables con rueda y teclado, sin quedar detrás de la navegación. |32 combinaciones de scroll emulado y 24 combinaciones nativas; todas pasan rueda y teclado. Matriz de regresión adicional en Chrome/WebKit a320/390/768/1440. La prueba nativa reproduce primero el falso positivo del viewport fijo y después verifica la corrección. |

## Validación cerrada

- **302 pruebas unitarias, 23 archivos: pasan.** Se conservan las 300 heredadas y se añaden dos casos de dependencias del UUID.
- **56 casos de navegador: 55 pasan y 1 omitido por diseño.** Chrome y WebKit; el caso omitido usa CDP táctil, disponible en Chromium. El mismo caso sí se ejecuta y pasa en Chrome. Las pruebas heredadas se adaptan a los accesos del panel V5; sus archivos originales permanecen intactos en V4.
- **Lint, TypeScript y build general: pasan.** Build de vista previa V5: pasa. Continúan los avisos heredados de tamaño de chunk y de importación dinámica de cartografía; no se incorporaron dependencias.
- **Contratos y seguridad: pasan.** Agregados del servidor frente a paginación completa, revisión conocida frente a ficha, períodos, neutralidad inicial, guardias de roles, bucket privado, rechazo de foto ajena y hash de foto autorizada.
- **Scroll: 32 combinaciones emuladas y24 nativas, sin finales inaccesibles.** El motor Chrome nativo limita el ancho a500px en este equipo;320/390 se cubren en emulación Chrome/WebKit. Esto no equivale a pruebas físicas de iPhone/Android.
- **Revisión visual independiente:** los dos materiales del revisor —objetivos44px y documentación vigente— se calificaron resueltos; disposición `ship` limitada a esa lista de correcciones. No es aprobación visual del usuario ni una certificación de toda la aplicación. Se usaron subagentes frescos con los contratos alternativos `degraded` de la skill Impeccable, porque el harness no permite seleccionar sus roles shipped por tipo. Detector manual ejecutado una vez; sus avisos documentales quedan registrados.

Evidencia y límites detallados: [VALIDACION.md](VALIDACION.md). La entrega no incluye una galería antes/después; las capturas quedan solo como evidencia interna.

## Alcance técnico autorizado

La respuesta **«Autorizar solo en laboratorio V5»** se ejecutó sobre un clon desechable independiente: motor distinto, base `mapeo_explorer_v5_ready`, propósito `APP_MAPEO_EXPLORER_V5`, pasarela5253. Se verificaron inicialmente100 tablas por filas/hash y los objetos privados se copiaron a un volumen distinto.

Migración `20261112010000_explorer_exact_presentation.sql`, SHA256 `60588184ec2ee93de606344fb8499463ab815207118523531a1eacbd223990bf`: añade filtro opcional `product_id` a tres funciones existentes: `private.c21_gate`, `private.c21_products` y `public.commercial_office_recent`. Se conservaron propietarios y contratos de respuesta. Sin cambios de tablas, grants o RLS; 203 políticas idénticas entre original y clon. La comprobación de compatibilidad sin UUID se efectuó antes de insertar las fixtures V5 y conserva su snapshot de evidencia.

La auditoría de preservación del backend original registrada al aplicar la migración comprobó 11 tablas comerciales por filas/hash y las tres definiciones originales sin cambios. Las herramientas de ejecución y pruebas V5 usan exclusivamente el clon; la medición comparativa también sirve código V4 contra el clon V5, sin acceder al backend original.

No se modificaron Cloud, datos reales, autenticación, GPS, sincronización offline ni políticas de seguridad. Los recorridos de campo heredados se ejecutaron como regresión contra ENSAYO en el clon. **No se realizó commit, push ni despliegue.** La autorización no cubre aplicar esta migración a V4, otros laboratorios o entornos remotos.

## Preservación y vuelta atrás

Worktree independiente: `.local/git-delivery/app-mapeo-2-geographic-explorer-v5`, rama `codex/app-mapeo-2-geographic-explorer-v5`. Se preservaron los cambios sin commit de la base V4. Verificación final: 11 worktrees previos intactos y 1783 archivos del respaldo restaurados físicamente y comprobados por SHA256.

Respaldo: `.local/recovery/map-explorer-v5/v4-source.tar.gz`, SHA256 `7e85d8bdb7db28f11131d5dd20ce47a2f31e458e3261e5db77a3d07eeaba37bc`. Manifest y restauración verificada permanecen junto al archivo. El respaldo excluye secretos, dependencias y cachés.

Para volver a revisar V4, abrir su worktree conservado; su vista previa5469 requiere que su propio servidor esté activo. V5 se puede detener sin modificar V4: finalizar únicamente los PID verificados de su ventana, servidor5471 y pasarela5253; el VM independiente se gestiona con su propio `LIMA_HOME`. No es necesario resetear ni borrar datos o volúmenes.

## Pendiente de revisión humana

La aprobación visual de V5 corresponde al usuario. Quedan por realizar pruebas físicas con dispositivos y tecnologías de asistencia reales. Las teselas OpenStreetMap dependen de conexión; las pruebas las bloquean deliberadamente y muestran el contorno local con aviso, sin simular detalle callejero. La medición de rendimiento es local, de tres muestras y sin throttling; su carga sintética no representa miles de anillos simultáneos.
