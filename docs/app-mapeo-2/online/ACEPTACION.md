# APP MAPEO 2.0 — aceptación del piloto online

Fecha: 10 de noviembre de 2026, Ecuador (UTC−5).

**URL HTTPS:** [Abrir APP MAPEO 2.0](https://app-mapeo-2-piloto.jose-escobar-d54.workers.dev).

El frontend y el broker de identidad se ejecutan en Cloudflare; los datos, Auth y fotografías se guardan en el proyecto nuevo de Supabase Cloud. No hay túnel ni dependencia de un servidor en el Mac. El sitio es accesible desde internet; la información comercial requiere autenticación. Se han creado exclusivamente cuentas y registros ficticios autorizados para aceptación.

**Alcance de aceptación:** piloto privado remoto. Las pruebas físicas Android/iPhone, GPS, cámara e instalación PWA siguen pendientes. No se habilita personal operativo real ni se declara aptitud de producción o campo.

## Infraestructura y estado

| Componente | Recurso nuevo / estado |
|---|---|
| Frontend y API de acceso | Worker `app-mapeo-2-piloto`, subdominio workers.dev con HTTPS público válido. |
| Coordinación de identidad | Durable Object SQLite `IdentityCoordinator`: serialización de operaciones de cuentas y límites persistentes de intentos fallidos. |
| Supabase Cloud | `app-mapeo-2-piloto`, ref `pscextlnnehrzrzycijy`, región us-west-2, organización Free. |
| Base de datos | 51 migraciones registradas con hash y guard exclusivo del nuevo proyecto; Auth/PostgREST reales. |
| Autenticación | Usuario único y contraseña, administrador crea/restablece, sin cambio inicial obligatorio; Mi cuenta exige contraseña actual. Alta pública y anónimos deshabilitados. |
| Fotografías | Bucket `mapeo-commercial` privado, JPEG/PNG/WebP hasta 5 MiB por imagen; lectura autorizada y enlaces firmados de 60 segundos. |
| Mapa y dashboard | Misma base remota que captura las visitas; oficina para supervisores/administradores; paginación y agrupación de establecimientos. |
| PWA | Manifiesto, iconos y carcasa offline publicados; instalación opcional según navegador. APIs, Auth, fotos y teselas no se almacenan en el caché público del service worker. |

Versión cloud final: `online-pilot-20261110-v4`; Worker version ID `4cec711c-b7b3-4790-b412-1644c5a346a0`. Se mantiene el secreto privilegiado exclusivamente en `SUPABASE_SERVICE_KEY`, nunca en el bundle cliente. El frontend utiliza la clave publicable y rutas del mismo origen.

## Costos y límites

Costo esperado inicial: **USD 0/mes dentro de las cuotas gratuitas**, sin dominio comprado ni plan de pago habilitado. Workers Free tiene límite de 100.000 solicitudes diarias y CPU por invocación; este piloto pasa también sus assets por el Worker para aplicar cabeceras de seguridad, por lo que esas solicitudes consumen cuota. Durable Objects SQLite está disponible con cuota Free. Revisar consumo antes de ampliar el piloto. [Cloudflare Workers](https://developers.cloudflare.com/workers/platform/pricing/), [assets y facturación](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/), [Durable Objects](https://developers.cloudflare.com/durable-objects/platform/pricing/).

Supabase Free incluye 500 MB de base de datos, 1 GB de archivos y límites de transferencia; un proyecto gratuito puede pausarse después de una semana de inactividad. No se promete disponibilidad contractual ni almacenamiento ilimitado. Las fotos serán el principal consumo a vigilar. [Precios y cuotas oficiales de Supabase](https://supabase.com/pricing).

## Comprobaciones verificables

Las evidencias saneadas están en `evidencia/`. Las [capturas y su alcance](DISENO_Y_CAPTURAS.md) identifican motores, dimensiones y límites. Cada archivo entregado tiene un SHA-256 en `SHA256SUMS`; los runtimes privados, contraseñas, tokens, claves, enlaces firmados, dumps y configuración OAuth quedan fuera de la entrega.

| Validación | Resultado / evidencia |
|---|---|
| HTTPS y aplicación remota | HTTP 200, `/health`, CSP, HSTS y revisión activa; `security-evidence.json`. |
| Operaciones reales de nube | 13 comprobaciones de Auth, escritura, Storage, oficina y RLS; `remote-api-evidence.json`. |
| Seguridad del Worker | 10 pruebas de rutas, métodos, origen, credenciales privilegiadas y límites de cuerpo; 1 prueba workerd/SQLite de límites persistentes y concurrencia. Las respuestas Auth de esta última son simuladas; la prueba de Auth real es la remota. |
| Regresión de aplicación | 276 pruebas en 17 archivos; `unit-tests.log`. |
| TypeScript, lint y build | Aprobados; logs en la evidencia. Avisos heredados de tamaño de chunks e importación dinámica ineficaz, sin ocultarlos como rendimiento aprobado. |
| Navegadores contra URL pública | **8 de 8 aprobadas en v3**, más dos regresiones offline en v4 tras corregir únicamente una indicación de texto; registro en `browser-summary.json`; Chromium de escritorio, Chromium móvil emulado y WebKit móvil emulado. GPS e imágenes sintéticos. |
| Preservación | Fase 3: 1.384 archivos idénticos; Fase 2: 1.264; Fase 1: 1.177; main y RC2 limpios con HEAD intacto. `preservation-result.json`. |

Los casos remotos prueban: creación de farmacia y visita con producto, actividad, observación y foto; reintento con el mismo UUID; descarga de la misma imagen y hash por dueño/oficina autorizada; denegación a otro impulsador y anónimos; mapa, indicadores e historial sobre la misma base. Una segunda visita con otro GPS conserva las coordenadas maestras. Una visita sin revisión del producto no borra su disponibilidad previa. Las fechas se muestran sin inventar caducidad, ventas, ingresos ni inventario.

Los permisos se comprueban también directamente contra Supabase Cloud para evitar depender solamente del proxy o de botones ocultos: campo no obtiene mapa/dashboard, administración de cuentas/catálogos ni fotos o visitas ajenas. RLS y funciones de servidor rechazan esas operaciones. Las claves publicables identifican al proyecto y no son credenciales privilegiadas.

## Errores corregidos y límites observados

- Se separó el broker Node de su núcleo de identidad y se adaptó a Workers usando clientes oficiales de Auth/PostgREST y coordinación persistente; no se trasladó un servidor Node suponiendo compatibilidad automática.
- Se sustituyó `redirect: error`, no admitido por fetch de workerd, por redirecciones manuales que se rechazan explícitamente.
- Se incluyó `current_password` en el cambio de contraseña para cumplir la política real de Supabase, conservando UUID y aislando pendientes locales tras volver a ingresar.
- WebKit rechazó guardar Blob/File en IndexedDB. Ahora se guardan bytes binarios de forma transaccional y se reconstruye la imagen en memoria, manteniendo compatibilidad de lectura con registros anteriores. Prueba de contenido exacto y de aislamiento por cuenta.
- Se conservan los nombres de errores de cuota para indicar recuperación y no confirmar guardado cuando falla el almacenamiento. La prueba de interfaz correspondiente inyecta un error en el navegador; no representa un teléfono físicamente lleno.
- El GPS emulado de este build de WebKit devolvía un timestamp en microsegundos, generando un año imposible. Se corrigió únicamente la simulación de pruebas. La aplicación rechaza lecturas sin fecha reciente válida, sin convertir ni inventar la captura.
- Se corrigió el aviso offline para remitir al bloque «En este dispositivo», sin una orientación espacial equivocada.
- Se corrigió una expectativa de test que buscaba solo marcadores individuales: varios establecimientos próximos deben verse agrupados y continuar siendo independientes.
- Auditoría de dependencias: 9 avisos moderados de herramientas de desarrollo, sin hallazgos altos/críticos en el análisis realizado. No se aplicaron actualizaciones forzadas incompatibles. Consultar el resultado registrado; esto no sustituye una auditoría de seguridad exhaustiva.

No hay prueba de carga nacional ni garantía de rendimiento para miles de usuarios o registros. Los ocho casos repetidos bloquean las teselas OSM para evitar descargas repetidas; verifican Leaflet, referencia local, marcadores, filtros y atribución. Una comprobación adicional de navegación normal contra la URL pública sí cargó las teselas OSM y verificó su atribución (`map-osm-evidence.json` y `remote-map-osm.png`); también se capturaron mapa/dashboard a 390 px. No se hace scraping ni caché offline de teselas. Los gestos reales y la experiencia en redes móviles deben comprobarse durante la aceptación física. La aplicación dispone de referencia local cuando las teselas fallan; no inventa coordenadas para farmacias sin GPS.

La revisión visual independiente concluyó `disposition: ship` para el arreglo puntuado del aviso offline; la ronda inicial verificó las once capturas y su fidelidad. El dictamen visual no acepta hardware, producción ni campo. Ver `visual-review-initial.md` y `visual-review.md` en la evidencia. El único cambio posterior a la suite de ocho casos fue esa indicación de texto; las dos regresiones finales y el control de seguridad se realizaron sobre v4.

### Registros ficticios al cierre

El estado final de la base remota queda en `security-evidence.json` (`final_overview`): cinco farmacias y diecisiete visitas de ensayo tras los ocho flujos y las dos regresiones finales. Las capturas previas del mapa muestran quince visitas al momento de su captura; las dos regresiones finales agregaron dos más. Estos conteos son evidencia del corte, no cifras comerciales. Las farmacias se concentran deliberadamente cerca de Quito con GPS emulado; no representan cobertura real de Ecuador. Las ejecuciones previas y reintentos de aceptación se conservan como datos ficticios identificados ENSAYO.

## Acceso, respaldo y recuperación

La primera cuenta ficticia administrativa ya fue creada con Supabase Auth Admin y mantenimiento SQL guardado para este nuevo proyecto. No se publican sus credenciales en el chat o informe. El propietario puede consultarlas mediante el helper local interactivo y luego ingresar por la URL remota; ver [operación y primer administrador](OPERACION_Y_RECUPERACION.md).

Se creó **antes de modificar código** un archivo de recuperación verificado de Fase 3, SHA-256 `907462983eb6f91afe24bae5d149a8723461c4f161f1949d07e328e613e9d65d`. Se preserva privado en el runtime. El procedimiento para respaldar PostgreSQL/Auth y bytes de Storage, restaurar en otro destino vacío y revertir únicamente este Worker está en [operación y recuperación](OPERACION_Y_RECUPERACION.md).

**Restauración cloud completa pendiente:** no se ha solicitado la contraseña PostgreSQL ni ejecutado un dump/restauración cloud. El respaldo local validado de Fase 3 no se presenta como respaldo del proyecto remoto. La base de datos por sí sola tampoco respalda los bytes de fotografías.

## Pendientes antes de usuarios operativos

1. Ejecutar y registrar la [guía Android/iPhone](MOVILES.md) en dispositivos físicos, Wi-Fi y datos móviles: GPS real ≤50 y >50 m, denegación/restablecimiento de permisos, cámara/galería, orientación y formatos, cierre y reapertura, desconexión y reenvío sin duplicados.
2. Verificar instalación opcional PWA y suspensión por batería/sistema. La sincronización se promete con la aplicación abierta, no en segundo plano con la app cerrada.
3. Acordar catálogos comerciales aprobados, responsables, retención y respaldo; ensayar recuperación cloud en otro destino vacío antes de incorporar información operativa.
4. Revisar límites gratuitos, avisos de dependencias, carga esperada y soporte de navegadores usados por el equipo.
5. Autorizar expresamente usuarios reales y condiciones de operación después de aceptar los resultados físicos.

## Estado final y alcance de cambios

Rama aislada `codex/app-mapeo-2-online-pilot`; trabajo conservado sin commit ni push. El Worker y el nuevo proyecto Supabase permanecen activos con datos ficticios. No se modificaron el sitio Pages `mapping`, main, RC2, los worktrees anteriores, sus bases ni sus volúmenes. El runtime privado contiene las bóvedas locales de pruebas y la autorización CLI aislada; su revocación es decisión del propietario y no es necesaria para que la aplicación remota continúe funcionando.
