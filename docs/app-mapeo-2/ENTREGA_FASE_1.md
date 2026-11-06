# APP MAPEO 2.0 · Entrega local de Fase 1

Fecha: 2026-11-06, America/Guayaquil. Rama: `codex/app-mapeo-2-fase-1`. Base y HEAD conservado: `1e208e7e4fb5e273274bb129d126c92a5a95ce55`, referencia local de `origin/codex/app-mapeo-functional-rc2`.

Trabajo sin commit, push, despliegue ni conexión a cloud. No se modificaron la rama RC2, el checkout principal ni los ambientes existentes. Carpeta permanente de trabajo: `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-1`.

## Qué está implementado

- Flujo móvil nuevo de tres pasos: farmacia y GPS → productos revisados → actividades y cierre. Regresar conserva los valores. Campo no tiene mapa, pin manual, proximidad, agenda ni aprobación obligatoria en esta experiencia.
- Búsqueda nacional por nombre, paginada desde servidor y con ciudad/dirección para distinguir sucursales. No se exigen zonas de RC2. Sin conexión se consultan solamente las farmacias previamente consultadas o pendientes propias del dispositivo.
- Farmacia nueva junto con la visita, o ficha independiente sin GPS. Cadena de catálogo, Independiente u Otra con propuesta. No se fusionan ni bloquean farmacias por cercanía.
- GPS puntual por visita, precisión y hora de captura; confirmación obligatoria y advertencia si supera 50 m. La farmacia nueva puede recibir ubicación inicial; una visita posterior nunca modifica el punto maestro, incluso si la farmacia carece de ubicación.
- Productos/sabores/presentaciones revisados con Disponible/Agotado/No comercializa, sin estado inicial supuesto. Propuesta Otro vinculada a la visita sin alta automática en catálogo. Varias actividades; una observación opcional con categoría de catálogo y comentario opcional. No se inventaron catálogos reales.
- Fotografías opcionales: hasta cinco JPEG/PNG/WebP de 5 MiB, validación de MIME, cabecera y tamaño en cliente, manifiesto con SHA-256, bucket privado y comprobación de MIME/tamaño de metadatos antes de confirmar carga. La huella del cliente no equivale a una verificación criptográfica del contenido por Storage.
- Historial propio, paginado y de lectura. Etiquetas de productos/actividades/categorías se conservan como instantánea histórica. Una visita repetida es otro ID; reintentar el mismo envío no crea otra visita.
- Cola IndexedDB separada de RC2, por identidad. Estados Pendiente de enviar, Sincronizando, Sincronizado y Error de sincronización. Conserva datos y blobs hasta acuse completo. Las fichas y las visitas pueden guardarse localmente; una visita lleva el mismo payload de creación de su farmacia dependiente, por lo que cualquier orden de reintento es transaccionalmente seguro.
- Sincronización al recuperar conexión con la aplicación abierta y comprobación periódica. Ante fallo de verificación de sesión, incluso con `navigator.onLine=true`, el formulario se mantiene en respaldo local dentro de la autorización previa vigente; no envía. Revalidación manual/automática conserva el formulario durante `checking`. Cuenta denegada, sesión cerrada, otro rol verificado o autorización local vencida no habilitan el respaldo.

## Arquitectura y seguridad

`src/features/commercial/` contiene contratos, validaciones, formulario, contenedor, repositorio Supabase, almacén IndexedDB y sincronizador. El repositorio comprueba identidad antes de enviar y antes de cada fotografía. Las reglas de negocio y autorización se repiten en PostgreSQL; ocultar controles no concede permisos.

La API nacional de búsqueda proyecta únicamente ID, nombre, ciudad, provincia, referencia y cadena. Campo no lee la tabla maestra directamente, ni visitas, productos observados o fotografías ajenas. Supervisor/admin tienen lectura comercial nacional, independiente de las zonas históricas. Correcciones, fusiones, seguimiento, mapa y dashboard comerciales se implementarán en fases posteriores.

Las funciones con privilegios usan el rol técnico `mapeo_commercial`, sin login ni BYPASSRLS, con permisos limitados a las nuevas entidades. Visitas, productos revisados y actividades se guardan en una transacción. Reintentos comparan actor y contenido; no aceptan reutilizar una clave para otra visita. Se conservan por separado captura GPS, registro cliente y recepción servidor. Hay auditoría privada de altas y cambios; no se alteraron auditorías ni políticas históricas.

Una visita puede estar recibida en servidor mientras una foto opcional sigue pendiente. El cliente conserva el envío local y sus archivos hasta confirmar todos los adjuntos. No se implementó editar/cancelar pendientes sellados porque esa política sigue sin definirse. Los cambios en el formulario antes de sellar un registro son locales.

## Migraciones propuestas

| Archivo | Contenido |
| --- | --- |
| `supabase/migrations/20261106010000_commercial_phase1.sql` | Catálogos comerciales, farmacias, visitas, revisiones de productos, actividades por visita, fotografías, recibos y auditoría. RLS, búsqueda reducida, RPC transaccionales e idempotencia. Funciones de fotos creadas por mantenimiento con propietario técnico limitado. |
| `supabase/storage/20261106010100_commercial_private_photos.sql` | Bucket privado, límites y políticas de objetos. Solo operaciones propias del propietario de Storage; probado como `supabase_storage_admin`, sin superusuario. |

Se ejecutaron únicamente en el laboratorio de PostgreSQL en memoria de las pruebas. **No se aplicaron a un servicio Supabase ni a bases existentes.** Los scripts heredados `supabase/scripts/*local*` tienen un destino local fijo; no ejecutarlos contra el stack anterior para probar esta entrega. La aplicación posterior exige un Supabase desechable identificado, respaldo y validación del migrador hacia ese destino.

Reversión preferida: retirar `VITE_MAPEO_COMMERCIAL_PHASE1`, reconstruir la versión RC2 y conservar las tablas comerciales para revisión. Así se revierte la entrada sin borrar datos. Una reversión de esquema o importación/fusión de `stores` se debe preparar tras revisar referencias y respaldos; no se incluyó un DROP destructivo ni backfill automático.

## Rutas y ejecución

Vista de evaluación ya iniciada en [http://127.0.0.1:5186/](http://127.0.0.1:5186/). Para volver a iniciarla:

```sh
cd /Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-1
npm ci
npm run dev:commercial-preview
```

El modo `commercial-preview` es exclusivamente visual: datos ficticios, botón de GPS ficticio de 51 m, sin cliente Supabase ni operaciones de escritura. El envío y el alta independiente están deshabilitados; no produce confirmaciones de servidor. [Estado visual de contingencia](http://127.0.0.1:5186/?estado=contingencia).

Flujo autenticado propuesto: `#/field/comercial`, opt-in con `VITE_MAPEO_COMMERCIAL_PHASE1=true` en build local/ensayo. El modo `operational` ignora esta activación. Cuando haya un Supabase de laboratorio nuevo con ambas migraciones y credenciales públicas propias en `.env.supabase.local`:

```sh
VITE_MAPEO_COMMERCIAL_PHASE1=true npm run dev:auth
```

El acceso inicial de campo pasa a comercial cuando se activa esa bandera. Las rutas anteriores siguen disponibles; en el menú histórico aparece un enlace al nuevo flujo. Al desactivar la bandera se recupera el recorrido anterior. No hay rutas comerciales de supervisión/admin en esta fase.

Auth sigue usando los códigos RC2 únicamente para el ensayo aislado. Usuario + contraseña requiere una fase posterior: aprovisionamiento administrativo con Supabase Auth, resolución segura del alias en backend, restablecimiento y cambio de contraseña, límites de intentos y pruebas de migración. No se guardaron contraseñas ni claves privilegiadas en frontend.

## Pruebas y evidencia

Línea base de RC2: build correcto; lint con 24 errores y una advertencia; 204 de 208 pruebas correctas. Se conservaron todas las pruebas. Correcciones: globals del backend y placeholders declarados para lint, temporizador const sin fallo por señal ya abortada, dependencia de recarga del mapa, rechazo temprano HEIC, prueba de permiso admin/usuarios acorde al permiso ya añadido por RC2, y doble de service worker con MIME raíz y eliminación de caché correctos.

También se distingue la denegación explícita de actividad (`42501`) del fallo de conexión: ambos bloquean contenido remoto; solamente el segundo permite respaldo comercial bajo lease previa válida. Hay pruebas de ambos casos y pruebas React del formulario durante revalidación.

Comprobaciones de aceptación:

```sh
npm run build
VITE_MAPEO_COMMERCIAL_PHASE1=true npm run build:auth
npm run build:commercial-preview
npm run lint
npm test
```

Resultado final: **257 pruebas pasan en 16 archivos, lint sin errores ni advertencias, y los tres builds correctos**. Matriz verificable y logs: `VERIFICACION.json`. El build autenticado conserva avisos de tamaño de bundle e importación estática/dinámica de cartografía de RC2. El suite incluye reglas GPS 50/51 m y ausencia de lectura, producto o actividad, propuestas, farmacias cercanas independientes, múltiples visitas, GPS maestro inmutable, aislamiento de identidad en cola, recuperación e idempotencia, permisos nacionales y privados, fotografías reservadas y auditoría. Dos pruebas de React DOM confirman que el mismo nodo y valor de entrada sobreviven a reintentos manuales/automáticos fallidos y exitosos.

SQL: todas las migraciones originales RC2 y las dos nuevas se ejecutan en PostgreSQL 18.6 mediante PGlite 0.5.15. Las tablas de Auth y Storage son fixtures del laboratorio; se utilizan las funciones de identidad/sesión y políticas reales de RC2. Storage se migra bajo su propietario sin superusuario. Esto **no** prueba JWT por HTTP, GoTrue, PostgREST, subida/firmas reales de objetos ni compatibilidad completa del servicio Supabase/PostgreSQL 17.

Pruebas visuales en navegador: pasos, búsqueda, GPS ficticio sin confirmar y confirmación de 51 m, disponibilidad sin estado preseleccionado, regreso conservando valores, alta, cierre, historial y contingencia. Viewports CSS medidos de 320, 390 y 1440 px sin desbordamiento horizontal. Capturas: `.impeccable/review/`. La revisión visual y su alcance están en `REVISION_DISENO.md`; aprobación inicial ship y corrección de continuidad puntuada resuelta en la revisión suplementaria. El detector devolvió `[]`.

## Pendientes antes de piloto

1. Integración real en un Supabase aislado nuevo: Auth por código temporal, PostgREST, catálogo aprobado, carga y firma de fotos, políticas y revocación con varias cuentas por HTTP. Docker local estaba instalado con motor inactivo; no se inició ni se alteraron stacks existentes.
2. Android físico con GPS/cámara: permisos, precisión, fotos reales, pérdida de red, recarga PWA, agotamiento de almacenamiento y recuperación con la aplicación abierta. El guardado local requiere almacenamiento disponible y no sobrevive a que el usuario borre datos del navegador.
3. Configurar productos, sabores, presentaciones, actividades, categorías y cadenas reales. El catálogo nuevo empieza vacío. Provincia/ciudad son declaradas; no se inventó un catálogo territorial nacional ni una importación de locales históricos.
4. Revisar migración/conciliación de establecimientos históricos, autenticación definitiva y políticas de corrección/cancelación, y después iniciar mapa/dashboard nacionales conforme a los requisitos.

No se declara listo para campo ni se presenta la evaluación visual como persistencia real. La Fase 1 entrega código, contratos, migraciones propuestas y pruebas reproducibles; el servicio completo y la aceptación física siguen pendientes.
