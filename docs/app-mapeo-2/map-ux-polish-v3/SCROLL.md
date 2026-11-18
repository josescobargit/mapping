# Scroll — reproducción, causa y verificación

## Problema reproducido en V2

La V2 se consultó en su origen local propio, sin editarla. La rueda situada sobre Actividad reciente dejaba el documento detenido y el contenido inferior fuera de alcance. En escritorio, la ficha también impedía alcanzar su final con rueda o End al permanecer el foco/desplazamiento en el panel.

La inspección DOM registró, a 1440×800:

- `.operations-feed`: área de 328 px para 2544 px de contenido, `overflow-y:auto` y `overscroll-behavior:contain`.
- `.operations-new`: área de 207 px para 485 px de contenido, también con contención de desplazamiento.
- `.operations-aside.operations-detail-open`: área de 766 px para 1798 px de contenido, `overflow-y:auto` y contención.

Las reglas de alturas máximas de `operations.css` y `visual-refresh.css` creaban varios propietarios de scroll dentro del documento. En el feed/ficha de escritorio, `contain` impedía propagar la rueda al documento al llegar al límite. En otros tamaños, los paneles con altura restringida obligaban a alternar regiones de desplazamiento y podían dejar información fuera del recorrido normal.

En la auditoría inicial con viewport emulado, Indicadores, Usuarios, Catálogos y Mi cuenta sí llegaron al final con rueda y End. Esa comprobación no detectaba el recorte de la ventana nativa descrito a continuación.

## Segunda causa: viewport emulado fuera de la ventana visible

El usuario aclaró que ocurría «casi en todas» las pantallas. Se revisó entonces la herramienta de vista previa, no solo los contenedores de la app. `preview.mjs` imponía 1440×900 a Chrome headful aunque su ventana real fuera menor. La primera medición encontró 900 px de viewport dentro de 841 px de ventana exterior, antes de descontar sus barras.

La reproducción controlada redujo la ventana exterior a 1100×700 sin cambiar el viewport emulado. En Indicadores, tras Fin, el pie quedó a 881,8 px y `lastVisible` del DOM fue true: la página no podía bajar más, pero ese pie estaba incluso fuera del alto total de la ventana. Así se explica por qué un test de scroll con viewport fijo podía pasar mientras la persona veía contenido recortado. Es una causa real de la vista previa; no se atribuye sin evidencia al navegador original del usuario.

La corrección elimina la emulación de tamaño exclusivamente en la ventana de revisión: `viewport:null`, con una función compartida por `preview.mjs` y la regresión `native-scroll.mjs`. El área web sigue las dimensiones reales de Chrome, también después de redimensionar. Las pruebas de dispositivos conservan sus viewports explícitos porque sirven para emulación, no para revisión manual.

`evidence/native-scroll.json` registra el falso positivo previo y 24 combinaciones de pantalla/tamaño real: ocho pantallas en 1280×673, 900×553 y 500×633. Las 48 comprobaciones de rueda y Fin desde el contenido aprobaron. Chrome impone 500 px como ancho mínimo nativo en este Mac; 320/390 permanecen cubiertos por la matriz emulada. El teclado se inicia desde el contenido principal: Chrome conserva el destino de scroll de la sidebar independientemente del blur, y Fin allí recorre esa sidebar deliberadamente desplazable.

Se reactivó el gateway ficticio local 5251, detenido durante la reanudación; no se cambió su código, motor ni datos para estas pruebas de lectura.

## Cambio realizado

Actividad, altas, listado y ficha de la oficina dejan de tener altura máxima/overflow propios. El documento es su único propietario de scroll. Se retira su `overscroll-behavior:contain`, y la ficha mantiene su cabecera de regreso sin recortar la historia.

La sidebar, el listbox de opciones y el diálogo conservan solo el desplazamiento que necesitan. No se aplica `overflow:hidden` al documento ni se modifica el comportamiento de arrastre del mapa. Se conserva espacio inferior para la barra móvil y `safe-area-inset-bottom`.

El menú devuelve explícitamente el foco al botón que lo abrió, incluido toque en WebKit. Aplicar filtros devuelve el foco al control de filtros; cerrar la ficha restaura centro/zoom, posición del documento y control de origen.

## Resultado y verificación

El JSON `evidence/scroll-baseline.json` registra la reproducción anterior y `evidence/scroll-final.json` la auditoría final. La matriz cubre Mapa, Indicadores, Visitas e historial, Farmacias, ficha, Usuarios, Catálogos y Mi cuenta a 320, 390, 768 y 1440 px. En V3, los últimos elementos quedan accesibles sin scrollables anidados de página.

La suite de navegador verifica también visitas/listados, filtros largos, cierre de menú, teclado y barra fija. En Chromium se usan eventos reales emulados de rueda y gestos táctiles nativos por CDP; un escenario controlado de 12 impulsadores comprueba el final del análisis largo. Es un fixture interceptado solo en el navegador, no una métrica comercial ni un cambio en DB.

WebKit móvil de Playwright no implementa mouse.wheel ni CDP. En ese contexto se comprueba el recorrido con teclado/End, la geometría final, controles táctiles, selección y foco. El caso exclusivo de gesto CDP está marcado no aplicable. No se presenta como prueba física de iPhone ni de trackpad real.
