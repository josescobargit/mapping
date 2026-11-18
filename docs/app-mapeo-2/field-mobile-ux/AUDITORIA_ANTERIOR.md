# Auditoría de la interfaz de partida

Base real: `codex/app-mapeo-2-filter-layout-fix`, código sin commit incluido y respaldado íntegramente. Compilación congelada5483, laboratorio independiente5255. Recorrido Chrome y WebKit a390px, sin cambios visuales previos; guardados completos online/offline y foto se probaron después en4casos funcionales aprobados.

## Hallazgos reproducidos

- **P1 · Farmacia seleccionada y GPS lejano.** Buscar ENSAYO devolvió25 farmacias y Cargar más. Después de seleccionar permanecieron26 botones. El botón GPS quedó en y 4196 px con viewport844 px (`selection-before.json`). La búsqueda ya diferenciaba UUID, nombre, ciudad, dirección y cadena; conservar esa identidad y plegar la lista tras elegir, con recuperación explícita para cambiar.
- **P1 · Revisión insuficiente.** Tras elegir producto, estado, actividad, observación y foto, el resumen solo mostraba «1productos revisados ·1actividades ·1fotos». No incluía SKU/estado, observación ni GPS (`audit-before.json`, ambos motores). La persona no podía verificar lo observado sin regresar por los pasos. Mostrar el detalle existente antes de guardar, manteniendo el mismo modelo y validador.
- **P2 · Fotos sin vista previa.** Archivo válido adjunto:0imágenes dentro de las filas de fotos en ambos motores. Dos inputs nativos recortaban su texto de selección a390px. Proporcionar vista previa local y botones de cámara/selección amplios, conservando Blob, validaciones, privacidad y límites existentes.
- **P2 · Estados de operación genéricos.** Búsqueda, GPS, preparación de foto y guardado deshabilitaban el mismo fieldset con botón «Procesando…». Diferenciar mensajes de operación en la UI; conservar las mismas funciones y guardias.
- **P2 · Identidad seleccionada incompleta al continuar.** Contexto de pasos 2/3 mostraba solo nombre y precisión. Ciudad/dirección/cadena estaban en resultados del paso1. Ampliar contexto y resumen sin fusionar sucursales ni exponer GPS maestro al impulsador.
- **P2 · Acciones al final del formulario.** Revisión, fotos y observación precedían a Guardar dentro del flujo largo. Medir el acceso con foco, viewport reducido e inset de teclado; mantener las acciones a mano sin cubrir el último campo.

## Comportamiento correcto que se conserva

GPS obligatorio y confirmado; advertencia/confirmación con precisión >50 m. No continúa sin farmacia ni GPS. Se puede guardar ficha sin GPS y su visita conserva GPS independiente. Solo los productos marcados se revisan; disponibilidad no es inventario; sin selección queda sin información. Actividades proceden del catálogo. Una actividad permite una visita sin productos. Guardado anuncia dispositivo; sincronización, fotos y UUID se conservan. Regreso mantiene lo ingresado. Búsqueda ya pagina y diferencia establecimientos; historial y fotos respetan dueño.

## Límite de cierre/reapertura detectado

La autenticación existente usa sessionStorage en todos los modos. Cerrar la pestaña y abrir una nueva sin red muestra Ingresar; no es pérdida de la cola en IndexedDB. No se cambiará Auth ni se extenderá su autorización offline. Probar recarga offline dentro de la misma pestaña, conservación de bytes tras cierre y recuperación del mismo UUID al volver a ingresar con conexión. Informar este límite en la interfaz y entrega.

## Límite del laboratorio resuelto

La PWA no se preparaba porque la pasarela estática heredada no resolvía `/cartography-license` hacia su archivo HTML público, aunque el manifiesto de caché existente utiliza esa ruta. Se añadió esa resolución únicamente al nuevo servidor local. Los archivos PWA/sync no se editaron. El controlador y la caché se verificaron después. No es un cambio SQL ni de API comercial.

## Alcance de revisión

Acceso, home, búsqueda, nueva farmacia, GPS, productos, sabores/presentaciones, actividades, observaciones, fotos, revisión, guardado, pendientes e historial. Accesibilidad/móvil y jerarquía se verifican en el resultado final; sin atribuir fallos físicos de iPhone a una captura emulada. Datos, usuarios, cámara y GPS de ensayo. Sin publicación ni aceptación productiva.
