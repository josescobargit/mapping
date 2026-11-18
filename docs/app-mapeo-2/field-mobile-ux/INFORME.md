# APP MAPEO 2.0 — UX/UI móvil del impulsador

Implementación local terminada para revisión del usuario. No publicada ni declarada aprobada. iPhone/Safari y Android/Chrome tienen la misma prioridad, confirmada por el usuario.

Vista funcional: https://127.0.0.1:5481 (redirección http://127.0.0.1:5273). La ventana de revisión usa un impulsador ficticio y viewport nativo adaptable. No expone datos reales. Compilación anterior congelada: https://127.0.0.1:5483.

Rama `codex/app-mapeo-2-field-mobile-ux`; worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-field-mobile-ux`. Base real `codex/app-mapeo-2-filter-layout-fix`, HEAD heredado `c7787e0ec415e6d357f1d3a8d4936f53378b618e`, incluidos sus cambios sin commit. La comparación de esta ronda se hace contra el respaldo íntegro de 1979 archivos, no contra ese HEAD parcial.

## Recorrido y mejoras por pantalla

### Acceso

**Antes:** no se reprodujo un defecto funcional de ingreso; usuario/contraseña y aislamiento por rol funcionaban. La sesión existente dura la pestaña.

**Ahora:** autenticación, pantalla de ingreso y permisos intactos. No se incorporó persistencia de sesión nueva ni acceso administrativo para campo.

**Beneficio:** conserva identidad, autorización y pertenencia de pendientes sin introducir una excepción de seguridad para mejorar la apariencia.

**Verificación:** ingreso real de las cuentas ficticias en ambos motores; rol impulsador denegado en oficina y fotos ajenas. Archivos Auth y funciones de autorización idénticos al origen.

### Inicio y navegación de tres pasos

**Antes:** jerarquía compacta, contexto de nombre/GPS y navegación de tres pasos. Las operaciones compartían «Procesando…» y la acción inferior dependía del final del contenido.

**Ahora:** pasos conservados, indicador explícito «Paso n de 3», contexto persistente con farmacia/ciudad/cadena/referencia, mensajes de búsqueda/GPS/fotos/guardado diferenciados y acciones inferiores accesibles. Tipografía de sistema, pizarra/azul de campo y superficies existentes; sin copiar el escritorio verde ni añadir animaciones.

**Beneficio:** sabe dónde está trabajando y qué operación espera, con menos dudas al desplazarse.

**Verificación:** mismos recorridos y regreso en Chrome/Android y WebKit/iPhone; cinco tamaños y alturas reducidas; controles48px y campos de 16 px. El contenido largo no produce scroll horizontal.

### Farmacia existente

**Antes:** la lista ya distinguía por UUID, nombre, ciudad, dirección y cadena. Sin embargo, después de elegir quedaban26 botones de resultados y el GPS se situaba en y 4196 px para una ventana de844 px.

**Ahora:** la lista se pliega tras seleccionar; una ficha identificada y Cambiar farmacia permiten revisar o elegir otra. El contexto y resumen conservan la información diferenciadora. No se agrupan sucursales ni se cambian coordenadas maestras.

**Beneficio:** llega al GPS sin atravesar toda la lista, manteniendo una elección explícita por UUID.

**Verificación:** medida anterior en `selection-before.json`; nuevas regresiones exigen lista plegada y Cambiar farmacia tras elegir. Las pruebas de regreso conservan selección, GPS confirmado y disponibilidad. Búsqueda paginada y contratos originales intactos.

### Farmacia nueva

**Antes:** permitía crear junto con la visita o guardar solo la ficha, con validaciones y propuestas de cadena existentes.

**Ahora:** conserva esos dos caminos, con controles móviles más amplios, error visible y aviso de ficha guardada localmente con acceso a su estado de envío.

**Beneficio:** distingue una ficha de farmacia de una visita completa; no confunde guardar sin GPS con autorización para completar una visita sin GPS.

**Verificación:** crear ficha sin GPS, registrar después visita y comprobar por API que el maestro sigue sin coordenadas mientras la visita tiene GPS independiente. No se modificaron las funciones de creación ni sus validaciones de negocio.

### GPS

**Antes:** las guardias funcionaban; el estado de espera era genérico y los mensajes de permiso no explicaban la recuperación del navegador.

**Ahora:** Obteniendo ubicación, Ubicación capturada/falta confirmar, Ubicación confirmada y precisión reportada. Permiso denegado orienta a habilitar Ubicación para el sitio y volver a intentar. La advertencia de precisión mayor de 50 m y su confirmación expresa permanecen iguales.

**Beneficio:** entiende si necesita esperar, confirmar, reintentar o recuperar el permiso.

**Verificación:** denegación simulada, intento de continuar bloqueado, recuperación con 80 m y confirmación explícita; GPS de 8 m en los flujos completos. Reglas de fecha/precisión en la suite existente. Función `captureGps`, dominio y contratos GPS sin cambios. GPS físico no validado en esta ronda.

### Productos, sabores y presentaciones

**Antes:** cada etiqueta concatenaba todos los datos y repetía el nombre completo en el selector de disponibilidad.

**Ahora:** nombre principal y sabor/presentación separados; estado observado claramente asociado a esa presentación, selección visible y contador derivado. Se mantienen UUID exactos, estados Disponible/Agotado/No comercializa y ausencia de revisión como Sin información; no se añadió una cuarta opción de revisión no autorizada. Propuestas existentes conservadas.

**Beneficio:** diferencia370 y 750 ml y puede revisar lo seleccionado sin interpretar cantidades de inventario.

**Verificación:** selección370 ml/Agotado aparece en resumen y750 ml no aparece; volver conserva el mismo estado. Propuesta completa de producto/sabor/presentación con No comercializa llega a la visita y no publica un nuevo producto en el catálogo. No se modificaron tipos de disponibilidad ni reglas SQL.

### Actividades y observaciones

**Antes:** catálogo real y reglas correctas, pero la observación no aparecía en el resumen final.

**Ahora:** catálogo conservado, tamaños táctiles amplios, comentario de 16 px con contador hasta el límite existente y texto completo en revisión. Etiqueta y ayuda accesible separadas. Errores reciben foco y permanecen visibles.

**Beneficio:** revisa lo escrito y lo realizado antes de finalizar. Puede volver sin perder entradas.

**Verificación:** sin productos permite guardar con una actividad; sin productos ni actividades muestra exactamente el validador existente. Texto largo, categoría y actividad permanecen al regresar. Se reutiliza `validateSubmission`; el dominio y sincronizador no se editaron.

### Fotos opcionales

**Antes:** dos inputs nativos recortaban texto; las fotos adjuntas solo mostraban nombre/tamaño, sin vista previa.

**Ahora:** acciones amplias para cámara/selección, miniatura local, tamaño y Quitar. Preparación visible, errores recuperables y nueva selección. Las URLs locales se revocan al retirar/desmontar; no se publican ni se persisten como enlaces. Se conserva el Blob original, formato, límites y envío privado.

**Beneficio:** identifica qué imagen va a enviar y puede corregirla sin perder las fotos válidas.

**Verificación:** imagen válida, contenido inválido que conserva la anterior, quitar/reseleccionar y descarga privada. Foto pendiente sobrevive a recarga/cierre y su descarga tras reintento tiene el mismo SHA256 que el archivo inicial. Cámara física no ejercitada: se usa archivo ficticio y se conserva el atributo nativo de captura.

### Revisión y guardado

**Antes:** el resumen mostraba solo cantidades de productos/actividades/fotos; no permitía verificar el SKU, estado, observación ni GPS ahí mismo.

**Ahora:** resumen completo con farmacia, revisiones exactas, propuestas, actividades, observación, GPS y fotos. Acciones Editar farmacia/GPS y Editar productos regresan a pasos ya existentes conservando entradas. Guardar reutiliza la validación existente y anuncia primero el guardado en este dispositivo, con acceso al estado de envío.

**Beneficio:** corrige antes de enviar y distingue persistencia local de recepción real del servidor. No altera registros históricos.

**Verificación:** contenido completo, edición de ambos pasos, conservación de GPS/estado/comentario/foto y guardado real. Botón de 48 px, hover 9.53:1, último texto de revisión alcanzable sobre las acciones en los cinco tamaños y ambos motores.

### Pendientes e historial propio

**Antes:** los estados de cola eran correctos y se conservaban en IndexedDB. Cerrar la pestaña requería volver a ingresar, porque Auth usa sessionStorage.

**Ahora:** mantiene Pendiente de enviar/Sincronizando/Sincronizado/Error, confirmación del servidor y reintento. El aviso permite Ver estado de envío y se identifica como último guardado local. La ayuda explica la recuperación después de cerrar la pestaña, sin prometer una nueva sesión offline.

**Beneficio:** comprende qué está en el dispositivo y qué llegó al servidor; no se atribuye una sincronización inexistente.

**Verificación:** recarga offline en la misma pestaña; cierre real y reapertura offline con ingreso bloqueado correctamente; bytes pendientes y foto aún en IndexedDB; reingreso de la misma cuenta, fallo de red controlado, reintento con idéntico UUID, una visita en historial y foto privada idéntica. No se borran pendientes ni se cambia la política de sesión.

## Validación y protección

- Suite existente:317 pruebas unitarias aprobadas; TypeScript y ESLint limpios. Bundle local construido; avisos heredados de chunk grande/importación dinámica.
- Suite completa de navegador:34 aprobadas, sin omisiones. Incluye16 regresiones heredadas de campo/administración y18 móviles/reapertura. Después se amplió la misma prueba de reapertura con foto/bytes/SHA256:2 aprobadas adicionales como repetición de esos casos, no otros UUID de prueba contados aparte.
- Matriz:320/375/390/430/768px, alturas844 y 420. Teclado representado mediante viewport reducido y evento/inset visualViewport de 300px; no se afirma teclado físico. Datos largos, foco, selectores nativos, contraste, estado deshabilitado, acciones inferiores, reduced-motion y safe-area en CSS/emulación.
- 10 combinaciones visuales: campos de 16 px, acciones de 48 px, sin desbordamiento, foto y revisión exacta visibles, último texto alcanzable. Capturas de viewport inspeccionadas internamente; no galería de entrega.
- 18 comprobaciones de seguridad: denegación de oficina/fotos ajenas, bucket privado, lectura autorizada con SHA256 y maestro GPS intacto.
- Administración: capturas idénticas por SHA256 a 1440 y 390 px entre compilación congelada y nueva, con respuestas comerciales iguales, más regresiones funcionales. Archivos administrativos y globales intactos.
- Backend móvil independiente: motor `d3affaa6-5ed3-4fb4-ad1b-200254141d81`, propósito `APP_MAPEO_FIELD_MOBILE_UX`, base `mapeo_field_mobile_ready`, pasarela 5255. Se clonaron100 tablas y fotos sin mutar el origen 5253. Comparación posterior:221 funciones/propietarios/ACL,203 políticas y propietarios/ACL/RLS de 99 tablas idénticos. No nueva migración ni contrato.
- Respaldo físico de 1979 archivos, SHA256 `24de9bdec6d64ef6b218da25d29d6978f3829616576bd308e0a335cc0ece8b1e`;14 worktrees anteriores con HEAD/estado/hashes intactos. No commit, push, despliegue, Cloudflare, Supabase Cloud ni piloto online.

Evidencia y comandos: `evidence/VALIDACION.md`. Inventario exacto: `ARCHIVOS.md`. Auditoría anterior: `AUDITORIA_ANTERIOR.md`.

## Archivos funcionales modificados

`src/features/commercial/CommercialWorkspace.tsx`, `VisitForm.tsx` y `commercial.css`. Nuevos `PhotoPreview.tsx`, `VisitReview.tsx` y `useFieldViewport.ts`. `eslint.config.js` solo añade el entorno de las nuevas herramientas. Sin cambios a Auth, tipos/reglas de dominio, repositorio, sincronizador, IndexedDB, historia, Storage, código administrativo o dependencias. Herramientas y documentos nuevos aislados en esta rama.

## Skills y revisión visual

Impeccable: contexto cargado una vez para campo, modo Operate, auditoría renderizada anterior, craft-floor, endurecimiento de estados y revisión final. make-interfaces-feel-better: jerarquía, texto, áreas táctiles, foco, estados y contorno de fotos, utilizando CSS existente. No nuevas librerías/fuentes/animaciones.

Detector ejecutado una vez al terminar:3avisos advisory, sin bloqueantes. Color de alerta heredado, hover pizarra ya documentado como componente compartido y contorno negro10% funcional de foto se conservan intencionalmente. El sidecar de diseño previo sigue desactualizado y puede regenerarse con `document`; no se reparó como efecto lateral de esta ronda. Se conserva el sistema de campo existente.

## Límites y riesgos pendientes

No se ha validado iPhone ni Android físicos en esta ronda: GPS real, permiso de cámara, teclado del sistema, cambio de orientación/dispositivo y cierre/restauración de pestañas por el sistema operativo requieren prueba física. El emulador sí cubre geometría y eventos de foco/teclado reducido, no la presentación real de cada teclado.

**Cerrar la pestaña elimina su sesión.** Los pendientes permanecen y se recuperan al volver a ingresar con la misma cuenta con conexión. La recarga offline en la misma pestaña fue validada; no se amplió Auth para permitir un ingreso nuevo offline. No se promete sincronizar con la aplicación cerrada. No borrar datos del navegador con pendientes.

El laboratorio usa solo ENSAYO. No hay catálogos operativos reales ni aceptación para publicación. Las pruebas no sustituyen esa revisión física. La nueva interfaz sigue pendiente de tu revisión.

## Reversión

Para comparar con el diseño anterior, abrir5483. Esa dirección tiene un almacenamiento local distinto; no trasladar allí trabajo pendiente de5481.

Para revertir la interfaz en el mismo origen5481: sincronizar primero los pendientes, conservar el runtime y ejecutar desde este worktree `python3 tools/field-mobile-lab/rollback-ui.py --check`. Verifica los hashes actuales y la restauración. Si se desea revertir, ejecutar el mismo comando con `--apply`: restaura únicamente los tres archivos UI y recompila para5481, sin tocar Auth, backend, IndexedDB ni Storage. No se ejecutó la reversión; solo su comprobación de lectura. Las helpers nuevas quedan sin referencia. La PWA conserva su activación normal, sin forzar una actualización sobre una visita abierta.

El código administrativo aprobado sigue disponible intacto en5477. Para detener esta revisión, comprobar los PID/comandos de `.local/field-mobile-ux/preview.pid`, `before.pid`, `browser.pid` y `backend/gateway.pid`; detener únicamente esos procesos. No detener V5/otros motores ni borrar colas o volúmenes. No se requiere restaurar las ramas anteriores porque no fueron editadas.
