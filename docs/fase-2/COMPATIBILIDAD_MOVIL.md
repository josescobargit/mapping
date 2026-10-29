# APP MAPEO · Compatibilidad móvil multiplataforma

Fecha: 28-10-2026 (America/Guayaquil). Referencia recuperable: `app-mapeo-preandroid-tecnico-v0.2.0`, commit `35ebd0b00198323b90586d1e5fc18b9be6088408`. La etiqueta y el historial no se modificaron. Los ajustes de esta entrega están en el árbol de trabajo, sin un nuevo commit.

## Resultado y alcance

Se adopta la decisión **PWA mobile-first para Android, iPhone/iPad, tablets y escritorio**. Se conserva React, TypeScript, Vite, CSS propio, Leaflet, los contratos M01–M07 y la separación demo/Supabase. No se construye una aplicación nativa.

**Los ajustes pasan las comprobaciones en Mac y las regresiones automatizadas. No constituyen una certificación en Android/iOS ni una autorización de piloto.** No hubo teléfono físico, captura de ubicación, cámara real, firma personal ni cuentas de prueba en Supabase.

Se revisaron las implementaciones de Auth, jornada, ejecución, revisión de evidencias, mapa y trabajo offline. La inspección visual se centró en demo de campo, jornada autenticada, ejecución/formularios, espacio offline y supervisión. Las pantallas autenticadas se ejercitaron con sus componentes reales y repositorios ficticios en memoria, aislados de la API. Esto comprueba presentación e interacción, no el recorrido completo de negocio contra PostgreSQL.

## Compatibilidad comprobada por navegador

| Entorno real disponible | Comprobado | Límite de la evidencia |
| --- | --- | --- |
| Chrome instalado en Mac **156.0.8078.49**, inspector headless | Cinco pantallas a **390×844, 768×1024 y 1440×900**; jornada, ejecución y offline también a **320×200** (viewport corto elegido por el inspector). Revisión visual y mediciones: **0 FAIL / 0 WARN** en los informes finales. | Ventanas de navegador; no Android, teclado virtual, notch ni multitáctil físico. |
| Chromium integrado, agente Chrome **156.0.0.0** en Mac | Menú/Escape, apertura de actividad, edición de texto, barra inferior durante edición, trazo sintético mediante Pointer Events con ratón, apertura de marcador y medidas de zoom/cierre del mapa. Contexto seguro, SW activo/controlando el origen del build y una prueba real de IndexedDB temporal. | Los viewports efectivos comprobados fueron **433×938**, **320×640** vertical y **938×433** horizontal. A 320×640, jornada, formulario y espacio offline no desbordaron el ancho; la acción principal de la jornada quedó dentro del primer viewport. No se presentan las dimensiones solicitadas al control de viewport como si fueran las efectivas. No fue una prueba táctil física. |
| **Safari 26.5.2 real de macOS**, WebKit 605.1.15 | Carga de demo de jornada/PDV, acceso del build autenticado, formulario de ejecución ficticio y edición de texto. Contexto seguro y SW activo/controlando el origen del build. Escritura, cierre, reapertura y lectura idéntica en IndexedDB temporal, seguida de eliminación de esa base propia. | Safari de Mac no equivale a Safari de iPhone/iPad. No se validaron cámara, GPS, instalación standalone, teclado virtual, cuotas o conservación tras reinicio en iOS. |
| Safari/iOS, Chrome/Android y tablets físicos | **Pendiente**. | No se han ejecutado casos de campo ni se han aprobado dispositivos o versiones móviles. |

Las pruebas de IndexedDB utilizaron bases temporales con nombre propio aleatorio, un único valor `FICTICIO` y eliminación de esa misma base después de comprobar la lectura. No se borraron las bases de APP MAPEO. Los resultados no demuestran recuperación ante borrado del navegador, presión de almacenamiento ni expulsión de datos por el sistema.

En ambos navegadores de Mac se observó `isSecureContext=true` y un Service Worker `activated` controlando `http://127.0.0.1:5175/`. La demo 5173 no registra el SW autenticado. No se inició sesión con código en navegador: no hay cuentas en el origen principal y no se aprovisionaron para esta tarea.

## Problemas demostrados y correcciones

| Gravedad | Referencia | Antes | Cambio y motivo |
| --- | --- | --- | --- |
| Media | `index.html`; `src/styles.css`, reglas responsive y `.field-bottom-nav` | Faltaba `viewport-fit=cover`; el padding de contenido inferior era fijo aunque la barra incluía el área segura. | Se habilita el viewport completo y se consideran áreas seguras superior, inferior y laterales en shell, entradas y espacio offline. El contenido reserva también el inset inferior. Se mantiene el zoom del usuario. |
| Media | `src/styles.css`, formularios y navegación inferior | Inputs/selects/textarea heredaban 14 px en móvil; una barra fija podía seguir ocupando el área de edición. | Controles de 16 px hasta 1100 px. Al enfocar un formulario en teléfono, la navegación inferior vuelve al flujo; también en pantallas táctiles de poca altura. Sin detección de modelo ni manipulación de permisos del navegador. La apertura del teclado real sigue pendiente. |
| Media | `src/features/auth/AuthScreen.tsx` | Campo dependía del menú para acciones frecuentes; Escape y el enlace de salto no tenían el mismo comportamiento que la demo. | Accesos inferiores propios a Jornada, Agenda y Sin conexión; Escape cierra el menú y devuelve el foco. El salto enfoca el contenido sin cambiar la ruta hash. No añade acceso a otros roles. |
| Media | `src/features/dashboard/DashboardWorkspace.tsx`; `src/features/offline/LocalWorkStatus.tsx` | Los filtros precedían a la próxima visita; el inicio no resumía el trabajo local sin confirmar. | Para campo, próxima visita/estado/horario y acceso a actividades aparecen primero; los filtros se conservan en un desplegable posterior. «Continuar visita» distingue la ejecución en curso. Se muestran borradores, operaciones pendientes y estados que necesitan atención, leídos sólo para la identidad actual. Un fallo de lectura no se interpreta como cero pendientes. |
| Media | `src/features/execution/repository.ts:preparePhoto`; `ExecutionWorkspace.tsx:ActivityForm` | Dependencia directa de `createImageBitmap`; errores de decodificación o canvas podían producir mensajes poco útiles. Un fallo de carga refrescaba automáticamente la visita. | Se conserva validación de JPEG/PNG/WebP y 10 MiB; alternativa mediante `Image`/URL temporal cuando bitmap falta o falla, liberación de recursos y mensajes explícitos. Se mantiene reducción a 2048 px y salida JPEG. Un fallo no refresca automáticamente la visita; hay una acción explícita para revisar cargas pendientes. Seleccionar/cancelar sin archivo no inicia carga. |
| Media | `src/features/execution/Signature.tsx`; `ExecutionWorkspace.tsx:DynamicField` | Proporción CSS distinta del bitmap; los punteros no se aislaban y el lienzo desaparecía durante una carga ocupada/remontaje. | Lienzo proporcional 600×320 con tamaño responsive, captura de un puntero primario, cancelación y pérdida de captura. Se bloquea mientras está ocupado. El trazo terminado se conserva únicamente en el Map de borradores en memoria de la identidad, para remontajes; no va a IndexedDB, SW ni disco. Se elimina al cargar con éxito o limpiar; el Map se vacía al cerrar/bloquear la identidad como antes. Un cierre de aplicación puede perder un trazo no cargado y se advierte en pantalla. |
| Media | `src/features/execution/types.ts:readGPS` | Una excepción síncrona de la API de geolocalización podía rechazar la promesa y dejar un flujo sin respuesta comprensible. | Se devuelve GPS no disponible ante ese bloqueo, sin inventar coordenadas ni cambiar excepciones/reglas de servidor. Se conserva lectura puntual, alta precisión, sin caché y timeout de 12 s. |
| Media | `src/features/offline/storage.ts:IndexedStore.open` | Una apertura bloqueada podía terminar abriendo después una conexión sin consumidor; no se cerraba al recibir cambio de versión. | Se cierra la conexión tardía después del rechazo por bloqueo y se responde a `versionchange`. No se borra ni cambia el esquema de IndexedDB. |
| Media | `tools/offline-shell.ts`, evento `fetch` | La navegación podía sustituir el HTML de la caché activa por HTML de otra versión cuyos recursos aún no pertenecían a esa caché. | El documento servido corresponde a la caché de la versión activa y a sus recursos. La actualización conserva el ciclo normal de espera del SW; no hay `skipWaiting`, recarga forzada ni activación desde un formulario. La instalación de la nueva versión requiere descargar sus recursos correctamente. |
| Media | `tools/offline-shell.ts`; `tools/pwa-icons.ts` | El manifest sólo ofrecía SVG y no había icono Apple explícito. | PNG de 192 y 512 px para manifest, PNG Apple de 180 px y título. Se reutiliza la M existente, generada con Node/zlib sin dependencias. Los PNG se incluyen en la caché pública y su contenido binario en el hash de versión. Instalabilidad física aún pendiente. |
| Media | `SupervisionMap.tsx`; `src/styles.css`, Leaflet y controles | Marcadores de 32 px y controles por defecto menores de 44 px; varios contenedores podían forzar texto/acciones al estrecharse. | Marcadores, zoom y cierre de popup a 44 px; etiquetas de checks con zona táctil cómoda, títulos/acciones flexibles y ajustes de ancho mínimo. Popup y marcador se abrieron con ratón en navegador; no se activaron teselas externas. |

La base de diseño se conserva: paleta, tipografía del sistema, componentes, estructura de módulos, formularios nativos y listados. No se incorporaron bibliotecas de UI, animación, imágenes o almacenamiento.

## Auditoría de capacidades y diferencias entre plataformas

| Área | Verificado en código / pruebas | Riesgo o validación física pendiente |
| --- | --- | --- |
| Navegación, retrato, horizontal y tablet | CSS responsive; ausencia de desbordamiento detectado en pantallas medidas; navegación, foco y formularios ejercitados en Mac. | Notches, barras del sistema, zoom accesible, giro durante escritura, teclado numérico/fecha y botones con el teclado abierto en ambos móviles. |
| GPS y permisos | Una lectura explícita; denegado, timeout, ausencia y excepción síncrona cubiertos por pruebas. No se amplían ventanas ni radios. | Contexto seguro efectivo, permisos del SO/navegador, precisión, GPS sin red y denegación/reintento reales. No se capturó la ubicación del Mac ni del titular. |
| Cámara y archivos | Entradas de cámara y selector separadas; sin archivo no hay envío. Decodificación alternativa y errores cubiertos con dobles de navegador. Servidor/Storage conservan su contrato. | `capture="environment"` es una indicación, no garantiza una cámara concreta. Cancelación del selector, EXIF/orientación, imágenes grandes y memoria en teléfonos. HEIC/HEIF no se admite: seleccionar una copia JPEG compatible, como indica la UI; no hay conversión externa. |
| Firma | Pointer Events, `touch-action:none` limitado al lienzo, proporción constante, puntero individual y trazo en memoria. Trazo con ratón reconocido en Chromium; texto y trazo conservados al navegar/remontar y ante fallo simulado de carga del repositorio en memoria. | Firma con dedo/lápiz, varios dedos, rotación, interrupción de SO, carga interrumpida y legibilidad del resultado en móviles. El resto de la página debe seguir desplazándose. |
| Formularios y cantidades | Mismos tipos y validaciones; texto de controles móvil a 16 px, envoltura de acciones y foco. Texto introducido en Safari y Chromium. | Teclado virtual, coma/punto decimal según idioma, selectores nativos, autocompletado y formularios máximos en teléfono de gama media. |
| IndexedDB | Transacción completa antes de confirmar guardado, errores explícitos, límites de M07 e identidad del autor. Prueba de almacenamiento real en ambos navegadores de Mac; pruebas de cola con almacenamiento en memoria. | Safari/iOS y Chrome/Android pueden expulsar datos. Modo privado, poco espacio, borrado del navegador, suspensión y reinicio. No hay garantía de cifrado local ni recuperación de datos eliminados por el SO. |
| PWA/manifest/SW | Build autenticado, manifest standalone, iconos PNG/Apple y caché sólo de recursos públicos locales. SW activo en Chrome integrado y Safari Mac. La coherencia HTML/recursos se prueba automáticamente. | Instalación y actualización con borradores abiertos; arranque sin red en móvil; activación de nueva versión tras cerrar todas las ventanas; comportamiento de icono/standalone y separación de almacenamiento/sesión entre contextos. |
| Sesiones y reapertura | Se conserva `sessionStorage`, comprobación de permisos y cierre por 24 h de inactividad. No se cambia a `localStorage` ni se extiende el lease offline. Regresiones Auth/M07 aprobadas. | Reapertura de una ventana/PWA puede requerir nuevo código. No se promete continuidad de sesión al cerrar el contexto. BFCache, bloqueo prolongado, suspensión del navegador y retorno después de 24 h requieren prueba física. |
| Sincronización | Manual; UUID idempotente; confirmación sólo con recibo; rechazo conserva contenido y bloquea dependencias. Resumen local diferencia pendiente, aceptado y archivado. | Cortes físicos durante envío, cambio de red, revocación mientras está desconectado, reloj y repetición de gestos. No se ejecutó un nuevo laboratorio de datos. |
| Leaflet táctil | ResizeObserver, controles de 44 px, zoom de rueda deshabilitado, popup/listado alternativo y mapa base externo optativo. Se abrió marcador sin internet cartográfico. | Pinch/pan real, interferencia con scroll de página, rotación y rendimiento con volumen máximo de PDV. No se cambió el algoritmo de agrupación. |

WebKit documenta políticas de cuota/expulsión y soporte completo de Storage API desde Safari/iOS 17; una PWA standalone no elimina los límites ni garantiza conservar borradores. No se solicitan permisos de persistencia para prometer durabilidad que no podemos asegurar. [Política de almacenamiento de WebKit](https://webkit.org/blog/14403/updates-to-storage-policy/).

La elección del icono de pantalla de inicio y el tratamiento de instalación dependen de Safari/versión; `apple-touch-icon` tiene precedencia sobre el manifest según WebKit. Se incluyen ambos mecanismos sin instalar certificados ni cambiar protecciones. [Web Apps en iOS/iPadOS, WebKit](https://webkit.org/blog/13878/).

Loopback puede ser contexto confiable en el navegador del propio equipo; esto no hace que el `127.0.0.1` de un teléfono apunte al Mac. GPS/SW requieren comprobar el origen realmente utilizado. [Contextos seguros, MDN](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).

## Reglas M07 y seguridad conservadas

- Borrador local y operación pendiente nunca se presentan como registro confirmado. El resumen no envía operaciones.
- Sincronización manual, idempotencia y dependencias sin cambios; no hay envío automático por conexión, actividad, instalación o cierre de ventana.
- GPS offline sigue no verificado; tampoco se afirma presencia física por abrir un mapa o planificar.
- Fotografías y firmas se cargan sólo online. El guardado online rechaza ausencia de conexión detectada; el servidor sigue siendo la autoridad. Un trazo en memoria no es una evidencia cargada ni una copia offline persistente.
- Credenciales/lease siguen aislados por contexto y autor. No se cambian roles, RLS, RPC, 24 horas de inactividad ni autorizaciones temporales.
- El usuario recibe alternativas cuando no hay SW/contexto seguro, cuando no puede abrir/guardar almacenamiento o cuando el navegador no decodifica una imagen.
- El SW no guarda API, Auth, Storage, expedientes, teselas ni archivos privados. La demo mantiene su build y origen independientes.

Para actualizar desde v0.2.0: guardar los borradores, sincronizar manualmente cuando sea posible, cerrar **todas** las ventanas de ese origen y volver a abrir con conexión. No borrar almacenamiento para actualizar. El SW nuevo espera normalmente a que deje de usarse el anterior; el recorrido de actualización con trabajo real pendiente queda para ensayo controlado.

## Pruebas y evidencias

Regresión final ejecutada sobre los archivos de esta entrega:

| Comando | Resultado |
| --- | --- |
| `npm test` | **187 pruebas aprobadas**, 10 archivos. Las 174 anteriores y 13 nuevas: 12 en `tests/mobile.test.tsx` y una en `tests/execution.test.tsx`. |
| `npm run lint` | Aprobado, sin errores ni advertencias en la ejecución final. |
| `npm run build` | Aprobado, demo independiente en `dist/`. |
| `npm run build:auth` | Aprobado, PWA autenticada en `dist-auth/`. |
| `git diff --check` | Sin errores de espacios. |
| Comparación de infraestructura, migraciones y dependencias | `git diff --exit-code -- infra supabase package.json package-lock.json`: sin cambios. |

Casos nuevos: decodificación bitmap y alternativa Image, liberación de recursos ante errores, límite de tamaño/proporción de foto, rechazo de HEIC sin carga, navegación por rol, firma sin trazo/bloqueada, resumen de cola, iconos PNG, HTML y caché de la misma versión sin interceptar API, y cierre de apertura IDB tardía. Los dobles de API no se presentan como cámara o Safari físico. Los 15 resultados finales del inspector (cinco pantallas por tres tamaños) registran `consoleErrors: []`. La salida acumulada del servidor dev/HMR incluyó una advertencia React de desmontaje de un `div`; el recorte de salida no permitió recuperar su causa y no apareció en esos informes finales. No se presenta como corregida: si reaparece en un build limpio durante el ensayo, registrar el error completo y resolverlo antes del piloto.

Inspección de diseño: modo completo sobre el alcance indicado, React/CSS existente. Tipografía: controles móviles; superficies: tamaños táctiles y áreas seguras; iconos: marca conservada y PNG; animación: no se añadieron animaciones ni se aplicó un rediseño de movimiento; rendimiento: liberación de bitmap/URLs, con memoria y batería de teléfonos pendientes. Los informes finales no detectan problemas de layout en las pantallas medidas; no certifican accesibilidad completa ni durabilidad offline.

Se rechazaron: una nueva biblioteca de UI/gestos (no necesaria), activar inmediatamente un SW y recargar formularios (riesgo de pérdida), incorporar fotos/firmas offline (fuera de M07) y mover sesiones a almacenamiento persistente para facilitar reapertura (cambiaría el contrato aprobado).

Artefactos locales **ignorados por Git**, sin credenciales ni información personal:

- `.taste-skill/mobile-before/`: comparación inicial de la demo a 1440/768/390.
- `.taste-skill/mobile-final-{demo,field,execution,offline,supervisor}/`: informes JSON y capturas finales a 1440/768/390; revisión visual de las imágenes mediante hojas de contacto.
- `.taste-skill/mobile-320-{field,execution,offline}/`: informes/capturas adicionales a 320 px.
- `.local/mobile-review/`: banco visual ficticio con repositorios en memoria y diagnóstico de navegador. No se importa desde la aplicación ni el build; no es una herramienta de aprovisionamiento ni un fixture de Supabase. No debe desplegarse.

Los servidores temporales se iniciaron con los comandos **ya existentes** `npm run dev -- --strictPort` y `npm run preview:auth`, sólo en loopback 5173/5175. No se cambiaron puertos ni configuraciones. El dev autenticado 5174 preexistente no se detuvo. El diagnóstico HTML temporal del build y las pestañas/servidores creados para el ensayo se retiran al terminar; los informes/capturas quedan locales. Pueden permanecer las cachés públicas normales del SW en esos navegadores, sin cuentas ni expedientes; no se borran datos ajenos del navegador.

Comprobación de sólo lectura del entorno principal: **ocho servicios saludables**, publicaciones Docker en `127.0.0.1:54321/54322/54323/54324`; **cero** filas en `auth.users`, `auth.sessions`, `public.profiles`, `public.visits`, `public.evidence` y `storage.objects`. No se ejecutaron fixtures, migraciones, cuentas, OTP, cargas ni limpieza de datos en Supabase. No se modificaron secretos, Compose, firewall, configuraciones globales, respaldos ni volúmenes.

## Archivos modificados o nuevos de esta entrega

- `index.html`, `src/styles.css`: viewport, áreas seguras, controles, ajuste de layout y Leaflet.
- `src/features/auth/AuthScreen.tsx`, `src/features/auth/AuthenticatedApp.tsx`: navegación/foco y conexión del resumen local propio.
- `src/features/dashboard/DashboardWorkspace.tsx`, `SupervisionMap.tsx`: orden de campo/filtros y marcadores.
- `src/features/execution/ExecutionWorkspace.tsx`, `repository.ts`, `types.ts`; nuevo `Signature.tsx`: fotos, GPS, firma y recuperación de errores.
- `src/features/offline/OfflineWorkspace.tsx`, `storage.ts`, `types.ts`; nuevo `LocalWorkStatus.tsx`: instrucciones y estado de borradores, almacenamiento.
- `tools/offline-shell.ts`; nuevo `tools/pwa-icons.ts`: caché coherente e iconos.
- `tests/execution.test.tsx`; nuevo `tests/mobile.test.tsx`.
- Este informe `docs/fase-2/COMPATIBILIDAD_MOVIL.md`.

`ANDROID_USB_VERIFICACION.md` ya estaba sin versionar al comenzar esta tarea y se conserva sin editar. No se creó commit ni se alteró v0.2.0.

## Validaciones físicas indispensables antes de piloto

1. Autorizar un acceso seguro de ensayo para ambos sistemas y un backend ficticio aislado. El cliente actual sigue restringido a API `http://127.0.0.1:54321` (`src/features/auth/client.ts:browserAuthPort`); **no se modificó ese contrato**. ADB USB es una posibilidad Android cuando esté disponible, pero no es una solución para iPhone. La disponibilidad de la PWA en Mac no resuelve ese acceso físico. Cualquier alternativa HTTPS/acceso para iOS requiere una tarea expresamente autorizada; aquí no se configuró internet/LAN, proxy, certificados o túneles.
2. Ejecutar la lista de M07 en **un Android y un iPhone**, anotando modelo, SO, navegador, modo instalado/no instalado, versión de app y origen. Extender el registro a tablet si se incorpora al piloto; la lista Android histórica no constituye certificación de otros dispositivos.
3. Completar login ficticio, jornada, GPS con consentimiento y ubicación de prueba autorizada, foto no personal/rotación/cancelación, firma sintética, cantidades y cierre. Comprobar error de carga sin pérdida de borrador/trazo y acceso privado a las evidencias.
4. Probar desconexión efectiva, suspensión, cierre/reapertura, falta de espacio y actualización con borradores. La caída de Wi-Fi o modo avión no prueba que una API transportada por USB esté caída. Verificar contenido conservado, UUID/reintentos y recibos antes de afirmar sincronización correcta.
5. Verificar sesiones de 24 h, revocación y cambio de cuenta en navegador y PWA; borrar sólo datos de ensayo autorizados en su entorno aislado y retirar los accesos temporales propios.

**Siguiente incremento mínimo:** resolver el acceso de ensayo autorizado para Android/iOS y ejecutar estos casos físicos con datos ficticios aislados. No hace falta añadir otro módulo, nuevas funciones comerciales o aplicaciones nativas. Hasta entonces quedan pendientes la estabilidad física y la autorización de piloto multiplataforma.
