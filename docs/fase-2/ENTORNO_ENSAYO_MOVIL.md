# APP MAPEO · Entorno seguro de ensayo móvil multiplataforma

Preparación local del 28/29-10-2026. No es un despliegue ni autoriza un piloto.

## Estado y versiones

- Avances móviles conservados en **`app-mapeo-multiplataforma-v0.3.0`**, commit `7a1ee2a` (resolver el hash completo con Git). Las etiquetas v0.1.0 y v0.2.0 permanecen intactas.
- Código del entorno preparado: **`app-mapeo-ensayo-movil-local-v0.3.1`**. La etiqueta anotada resuelve inequívocamente el commit; el sellado y el manifest privado registran el hash completo. No hay remotos ni `push`.
- Ensayo local: **`mapeo-trial-7660d33747`**. Hostname de configuración **`https://mapeo-trial.example.invalid`**, deliberadamente no utilizable como enlace público. **No se ha emitido un certificado ni abierto un túnel.**
- Frontend compilado de producción, distinto de demo y `dist-auth`. En HTTP loopback el cliente de ensayo **rechaza** el origen de navegación; las comprobaciones locales de API/puerta no se presentan como navegación móvil HTTPS.
- El entorno principal no recibe identidades, sesiones, visitas ni archivos del ensayo. La comparación privada antes/después comprueba datos, roles, esquema, ledgers y estado de contenedores.

## Arquitectura elegida

```mermaid
flowchart LR
    M[Safari iPhone / Chrome Android / tablet] -. HTTPS futuro .-> C[Cloudflare Tunnel + Access\nNO conectado]
    C -. tras aprobación .-> E[127.0.0.1:5180\nEnvoy de ensayo]
    E --> F[Build autenticado inmutable\nrecursos públicos locales]
    E --> A[Gateway Supabase de ensayo\nlista cerrada de rutas]
    A --> R[Auth / REST / Storage]
    R --> D[PostgreSQL + archivos privados\nvolúmenes nuevos]
    S[Studio / metadata / Mailpit] --> D
    P[Desarrollo principal\napp-mapeo-compose]
```

El esquema no contiene una conexión entre el principal y el ensayo. La entrada reutiliza la imagen **Envoy ya instalada y fijada por digest** de la release Supabase self-hosted/v0.8.3; los ocho servicios usan las mismas versiones/digests aprobadas, con configuración y credenciales nuevas. No se descargaron imágenes ni se instaló un proxy adicional. Envoy sirve el pequeño build mediante rutas exactas/direct responses soportadas; mantiene esos archivos en memoria y se limita cada recurso a menos de 2 MiB. Para este tamaño es suficiente; no se usa como servidor de archivos arbitrarios. [Respuesta directa de Envoy](https://www.envoyproxy.io/docs/envoy/latest/intro/arch_overview/http/http_routing.html).

La red de backend es Docker `internal`. Sólo la entrada participa además en una red frontal propia, necesaria para que Docker publique efectivamente el puerto loopback. Los ocho servicios de backend no tienen publicaciones ni acceso a esa red frontal. No se reutilizan redes o volúmenes principales. Las escuchas `0.0.0.0` **dentro de contenedores** permiten comunicación interna; las publicaciones de host son exclusivamente `127.0.0.1:5180` para la entrada. No hay puerto Envoy admin, Docker socket, DB, Studio, Mailpit, metadata o SMTP publicados por el ensayo.

## Alternativas y costos

Consulta de fuentes oficiales: 29-10-2026 UTC. Precios publicados, sin contratación ni garantía de elegibilidad futura.

| Alternativa | Seguridad / uso móvil / PWA | Complejidad y costos | Decisión |
| --- | --- | --- | --- |
| **Tunnel con hostname estable + Cloudflare Access** | Navegador sin VPN en el teléfono, HTTPS confiable y participantes autorizados. Access protege todo el hostname; el conector valida su JWT antes de reenviar. Origen estable conserva la separación de sesiones/IndexedDB entre ensayos. | Cuenta, dominio controlado, política Access y cliente `cloudflared`. Free publicado: **USD 0 hasta 50 usuarios**; dominio/renovación pueden tener costo, no comprobado porque no se eligió uno. Plan pago publicado desde USD 7/usuario/mes si fuese necesario; no se autoriza gasto. | **Recomendada**, pendiente de autorización específica, hostname y participantes. |
| Quick Tunnel protegido por correo | La documentación actual incorpora `--allowed-mail`; no necesita cuenta/dominio y exige PIN por correo. Es distinto del Quick Tunnel abierto tradicional. | Menor preparación; URL cambia al recrear el túnel, sin garantía de disponibilidad y sin SSE. | Descartado para M07: el cambio de origen deja sesiones y borradores bajo el origen anterior, complicando recuperación/sincronización. Puede servir para una demo efímera sin borradores; no se habilita. |
| VPN privada + Tailscale Serve | HTTPS sólo para miembros de la red; permite revocar dispositivos y usuarios. Requiere cliente/perfil VPN en Mac y teléfonos. | Más incorporación por dispositivo. Personal: USD 0 hasta seis usuarios, **sólo uso no comercial**; Standard publicado USD 8/usuario/mes. No se asume que APP MAPEO sea elegible para Personal. | Buena si se acepta VPN y licencia apropiada; menos ajustada al acceso sólo con navegador solicitado. |
| Proxy HTTPS administrado propio + autenticación adicional | Puede conservar origen y control local, pero exige dominio/certificado confiable, conectividad hacia el Mac o hosting y mantenimiento de acceso/revocación. Basic Auth compartido no identifica bien a cada participante. | Costos de dominio/hosting/certificación y operación pendientes; puede exigir cambios protegidos de red. | No recomendable para este ensayo pequeño ni se improvisa exposición de router/firewall. |

Fuentes: [Cloudflare, planes](https://www.cloudflare.com/plans/), [Quick Tunnels y autenticación por correo](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/), [precios Tailscale y uso permitido](https://tailscale.com/pricing), [Serve para pruebas de aplicaciones](https://tailscale.com/docs/use-cases/application-testing/share-local-dev-server-with-team).

Cloudflare requiere cuenta, dominio y un conector con conectividad al proveedor para publicar una aplicación con hostname estable. Esto sigue **sin autorizar y sin ejecutar**. [Requisitos oficiales de Tunnel](https://developers.cloudflare.com/tunnel/get-started/).

## Controles implementados localmente

1. **Secretos nuevos:** generador existente ejecutado en carpeta nueva, sin leer/copiar la `.env` principal. Contraseñas PostgreSQL, JWT secret, claves anon/service y otros secretos independientes. Archivos privados 0600 y directorios privados 0700; nunca se imprimen claves/códigos/sesiones.
2. **Versiones y datos separados:** Compose JSON generado, volúmenes prefijados por proyecto, copia privada de bootstrap/gateway y build. No se monta ningún volumen principal ni se ejecutan fixtures principales. Las cuentas ficticias del ensayo se crean mediante `Operator` y las RPC M01, con la excepción inicial aprobada del primer global sobre instancia vacía.
3. **Orígenes de frontend:** `src/features/auth/environment.ts` mantiene el desarrollo en `http://127.0.0.1:54321`. En `mobile-trial`, API y navegador deben coincidir exactamente con el origen HTTPS compilado, sin rutas, credenciales, query, fragmentos ni puertos alternativos. No se toma el destino de parámetros URL, hash, almacenamiento web o cabeceras de petición.
4. **Claves públicas únicamente:** el cliente conserva rechazo de claves privilegiadas. Sesiones de pestaña, códigos de un uso, RLS, roles, reglas GPS, lease offline y 24 horas de inactividad no se cambian. No se crean nuevos contratos comerciales ni tablas/migraciones.
5. **Entrada cerrada por defecto:** rutas exactas para las RPC realmente usadas por el frontend y GET/HEAD de sus catálogos; Auth limita verify/token/logout y health/settings/user; Storage limita cargas/lecturas autenticadas y borrado en `mapeo-evidence`. Admin Auth, signup, buckets, objetos públicos, perfiles por DML, RPC de operador/roles y cualquier ruta no declarada devuelven denegación. RLS sigue siendo la autoridad, incluso en rutas permitidas.
6. **CORS/headers:** un `Origin` distinto del autorizado devuelve 403. El gateway interno usa ese origen exacto; la entrada retira CORS wildcard/cookies de upstream y no ofrece acceso cruzado. No se confunde Origin con autenticación: clientes no navegador pueden falsificarlo, y necesitan igualmente JWT/Access. Sin registro de URLs/referrers en los gateways del ensayo; `no-store`, `nosniff`, `no-referrer`, frame denial y CSP del mismo origen. GPS/cámara se permiten sólo para el propio origen. Teselas externas quedan bloqueadas por CSP en este ensayo; siguen disponibles marcadores/listado locales.
7. **SW:** se activa en build `mobile-trial`, separado por origen de la demo/desarrollo. Cachea sólo recursos públicos de su build; no API/Auth/Storage. Instalación no sigue redirecciones y valida MIME, evitando guardar una página de Access como JavaScript. No se fuerza recarga ni activación que borre formularios. La interacción Access/PWA instalada requiere validación real una vez autorizado el acceso.
8. **Operación técnica acotada:** scripts sólo aceptan `mapeo-trial-<10 hex>` y motor Docker local. Verifican salud, publicaciones efectivas/configuradas, pertenencia de volúmenes y redes. No hay comando de publicación, `prune`, reset, eliminación de volúmenes o rotación del principal.

`cloudflared.example.yml` es una plantilla **inactiva**, con marcadores, validación Access por regla y un catch-all 404. No tiene credenciales. [Configuración local de Tunnel](https://developers.cloudflare.com/tunnel/features/locally-managed-tunnels/configuration-file/) y [parámetros Access del conector, fuente oficial](https://github.com/cloudflare/cloudflare-docs/blob/production/src/content/partials/cloudflare-one/tunnel/origin-parameters.mdx).

## Comandos locales reproducibles

Desde la raíz del proyecto, con Docker ya disponible. No instalar herramientas mediante estos comandos.

```sh
# Crea configuración/secretos/build; no conecta ningún proveedor.
python3 -B tools/mobile-trial.py prepare
# Usar exactamente el ID que devuelve prepare:
python3 -B tools/mobile-trial.py start mapeo-trial-7660d33747
python3 -B tools/mobile-trial.py verify mapeo-trial-7660d33747
# Recompilar sin regenerar credenciales ni tocar datos; guarda el build anterior:
python3 -B tools/mobile-trial.py rebuild mapeo-trial-7660d33747
# Asociar el contenido de fuentes al commit exacto; falla ante diferencias:
python3 -B tools/mobile-trial.py seal mapeo-trial-7660d33747 --tag app-mapeo-ensayo-movil-local-v0.3.1
# Parada normal, conserva todos los volúmenes:
python3 -B tools/mobile-trial.py stop mapeo-trial-7660d33747
```

`prepare` siempre devuelve un proyecto nuevo; no se debe repetir el ID del ejemplo para crear otra instancia. Sólo puede ocupar 5180 una entrada a la vez. `start` reanuda su propio proyecto y verifica checksums; no migra sobre el principal. Los errores quedan en logs privados de `.local/`, sin volcar configuración resuelta en consola.

Aprovisionamiento: `node tools/mobile-operator.mjs PROYECTO bootstrap ALIAS_FICTICIO` sólo en ensayo completamente vacío; devuelve una ruta privada de código. Después, `login ARCHIVO_CODIGO`, `status ARCHIVO_SESION`, `apply ARCHIVO_SESION SOLICITUD_0600` y `logout ARCHIVO_SESION` reutilizan el formato y las autorizaciones de [APROVISIONAMIENTO_OPERATIVO.md](APROVISIONAMIENTO_OPERATIVO.md). Para regenerar acceso, usar una solicitud `kind: code` con global vigente. No imprimir ni pasar OTP/JWT como argumentos. No se habilita un segundo bootstrap si ya hay cuentas.

Prueba funcional exclusiva sobre un ensayo vacío:

```sh
node tools/mobile-trial-check.mjs PROYECTO_NUEVO
# Si ya guardó sample.json, retoma comprobaciones sin repetir altas ni limpiar datos:
node tools/mobile-trial-check.mjs PROYECTO_DEL_ENSAYO --resume
```

Crea cinco identidades `.invalid`, dos zonas y una visita completa con un PNG sintético de un píxel para comprobar Storage/restauración. No desarrolla captura fotográfica, no usa cámara ni exporta PPTX. Esta muestra permanece sólo en la copia local identificada, que se detiene al concluir.

## Verificaciones y límites de resultados

- Regresión frontend: **208 pruebas / 11 archivos**, incluidas las 187 anteriores; lint y builds demo/autenticado correctos. Se conserva la exclusión de demo del build autenticado mediante selección estática de modo.
- **Cuatro pruebas Python** del contrato de configuración/origen/proyecto/lista cerrada, sin Docker ni red.
- Ensayo: **nueve servicios saludables**, **35 migraciones de aplicación y dos de Storage**, checksums verificados, **45 tablas con RLS** y bucket privado/MIME/tamaño existentes.
- Aprovisionamiento mediante RPC de global; segundo bootstrap y reutilización de código rechazados. Roles global/zonal/supervisor/campo, otra zona sin expediente, denegación de escalamiento y DML directo, relación visita/actividad/reporte/evidencia y descarga privada idéntica por SHA-256 comprobados con datos ficticios.
- Entrada HTTP loopback: sirve build; bloquea admin/signup/buckets/rutas extrañas/Origin ajeno. Código de un uso → verify → start_session → my_access → Storage privado → end_session → logout se comprueba por esa entrada real. El 401 anónimo de `my_access` y el 204 de RPC sin retorno son respuestas válidas, no defectos que requieran debilitar permisos.
- PostgreSQL, Studio, SMTP/Mailpit y Docker no se publican desde el ensayo. `docker inspect` debe mostrar sólo `127.0.0.1:5180` y `lsof` corroborar esa escucha durante el ensayo, sin comodines. Se comprueban ambas vistas, no un fallo de conexión LAN.
- No se realizó una prueba HTTPS móvil, instalación PWA en teléfono, cámara, GPS físico, firma táctil o Gate Access real. No hay un enlace para compartir todavía.

Evidencias operativas privadas: `infra/mobile/.local/mapeo-trial-7660d33747/{identity,verification,checks,sample}.json`; inventarios del principal antes/después y acta final en esa misma carpeta. Contienen identificadores de muestra y resultados técnicos, y permanecen excluidas de Git. No compartir la carpeta: otros archivos/Compose resuelto sí contienen secretos.

Incidencias resueltas: RE2 rechazó una lista demasiado grande; se sustituyó por rutas exactas sin subir límites. Docker no materializó la publicación desde una red exclusivamente internal; se separó la entrada frontal del backend interno y se comprobó el binding real. Lint estaba recorriendo artefactos privados generados; se excluyen `**/.local/**`. La prueba adicional corrigió expectativas de 401 anónimo/204 sin retorno, conservando los contratos del servidor. Una interrupción de comprobación se retomó recuperando sólo metadatos de la muestra propia por lectura, sin limpiar/recrear sus datos.

## Respaldo y recuperación del ensayo

La sonda `tools/recovery-probe.mjs` consulta la jornada de la muestra/visita recuperada en vez del día actual, para que una restauración tras medianoche no produzca un falso fallo de reportes. No cambia reglas temporales de negocio. No se cambia `tools/recovery-local.py` ni su política de respaldo principal v0.2.0. Un adaptador exclusivo del ensayo reutiliza el dump/inventario, bloqueo consistente, verificación de archivos, restauración y sondas existentes.

```sh
python3 -B tools/mobile-trial-backup.py backup mapeo-trial-7660d33747
python3 -B tools/mobile-trial-backup.py restore backups/mobile-trial-ID_DEVUELTO
```

El respaldo exige fuentes registradas/selladas y genera paquete privado **nuevo**, sin sobrescribir anteriores. Incluye DB/Auth/auditoría/roles, Storage físico y metadatos, correo, configuración **del ensayo**, bundle Git, herramientas exactas, build y puerta. No incluye configuración o secretos principales. El manifest conserva hash de commit, 35/2 ledgers y SHA-256 de archivos.

La restauración utiliza la herramienta ya verificada: ocho servicios en otro proyecto `mapeo-recovery-*`, nueva DB `mapeo_recovered`, nuevas redes/volúmenes, cero puertos. El adaptador añade también la entrada con archivos copiados y **sin publicación**; verifica por HTTP interno el SHA-256 del HTML restaurado y por API las cinco identidades, RLS, relaciones y PNG privado. Detiene los nueve contenedores conservando datos. No llama fixtures ni `--clean`, reset, `down -v` o eliminación de volúmenes.

**Evidencia posterior a la congelación:** el resultado definitivo se registra en el paquete nuevo mediante `restore-mapeo-recovery-*.json` y en el acta privada `infra/mobile/.local/mapeo-trial-7660d33747/final-verification.json`. Sólo considerar comprobada la restauración cuando ambas actas indiquen `passed: true`, con el commit sellado y origen intacto. La referencia del paquete exacto y proyecto restaurado queda allí para evitar una referencia circular al commit del propio informe. Una exportación/integridad sola no acredita restauración.

Estos paquetes no están cifrados: permisos locales no sustituyen cifrado o respaldo fuera del disco. No contienen datos reales; no reutilizar esta autorización para trasladar secretos a un proveedor. Git conserva código, no DB/Auth/Storage ni borradores no sincronizados.

## Habilitación HTTPS pendiente — requiere autorización específica

1. Aprobar **Cloudflare Tunnel + Access**, el dominio/subdominio estable, titular de cuenta, participantes explícitos y condiciones/costo. No se han dado de alta cuentas, comprado dominios, cambiado DNS, emitido certificados o instalado `cloudflared`.
2. Elegir/fijar una release oficial compatible de `cloudflared`, verificar descarga y permisos. Usarlo como proceso local de ensayo, sin instalar un servicio global ni exponer Docker. Esa versión y esos comandos se verificarán al autorizar, no se inventa una versión ya instalada.
3. Crear primero una aplicación Access que cubra **todo** el hostname, con allowlist de participantes y denegación del resto; sin bypass para API/assets/Storage. Seleccionar autenticación adicional por correo/IdP y duración corta, distinta de las 24 h de APP MAPEO. Obtener equipo y AUD. No guardar service tokens Access en JavaScript.
4. Preparar otra copia con `prepare --origin https://SUBDOMINIO_APROBADO`, migrar/probar/sellar allí y copiar la plantilla a su `.local/`. No editar la `.env` principal ni regenerar en sitio los secretos de esta copia verificada. Mantener los orígenes de sesiones/IndexedDB estables durante el ensayo; no trasladar borradores entre hostnames.
5. Reemplazar marcadores en la configuración privada de Tunnel; credenciales nuevas del túnel separadas, 0600, nunca en Git/argumentos/logs compartidos. Validar las reglas antes de crear el routing público. Comandos previstos, **no ejecutados**:

   ```sh
   cloudflared tunnel --config /CONFIG_PRIVADA/config.yml ingress validate
   cloudflared tunnel --config /CONFIG_PRIVADA/config.yml ingress rule https://SUBDOMINIO_APROBADO/
   cloudflared tunnel --config /CONFIG_PRIVADA/config.yml run UUID_AUTORIZADO
   ```

6. Sólo tras permiso de publicación, crear la ruta DNS/túnel. El destino será **únicamente** `http://127.0.0.1:5180`, nunca 54321–54324 principales ni servicios administrativos. La conexión al proveedor será cifrada; el tramo HTTP de origen queda en loopback. No usar `noTLSVerify`, certificados auto-firmados o excepciones del navegador. Configurar bypass de caché CDN para toda la app/API y desactivar transformaciones/inyección de scripts de ese hostname.
7. Antes de compartir: demostrar acceso denegado a no participantes incluso con URL conocida, validar JWT Access en conector, certificado/origen seguro, login APP MAPEO, API/Storage y expiración de la sesión adicional sin perder borradores. El fetch no sigue redirecciones; una sesión Access vencida debe recuperarse abriendo el enlace con conexión y volviendo a autorizar al participante, sin convertir errores en envíos confirmados.
8. Ejecutar los casos físicos de [COMPATIBILIDAD_MOVIL.md](COMPATIBILIDAD_MOVIL.md) en iPhone/Android/tablet, con datos ficticios y consentimientos puntuales de GPS/cámara. No se presenta esta preparación como esa validación.

Los requisitos de Access y cookies se deben comprobar con PWA instalada/Safari y Chrome reales. [Aplicación self-hosted protegida](https://developers.cloudflare.com/cloudflare-one/access-controls/applications/http-apps/self-hosted-public-app/).

## Revocación y límites

- **Parada inmediata del acceso de red:** detener el proceso exacto `cloudflared` del ensayo y suprimir/deshabilitar el routing autorizado. Además, `mobile-trial.py stop PROYECTO` corta la entrada propia sin borrar datos. No detener ni alterar el principal.
- **Retirar a un participante:** quitarlo de la allowlist y revocar sus sesiones Access; si corresponde, desactivar su identidad ficticia por RPC M01 mediante global vigente. Revocar tokens sin retirar la regla puede permitir reautenticación. [Gestión y revocación de sesiones Access](https://developers.cloudflare.com/cloudflare-one/access-controls/access-settings/session-management/).
- Esto corta solicitudes **online**. No puede eliminar inmediatamente del teléfono desconectado copias/borradores ya autorizados: M07 los bloquea según lease/identidad, y su limpieza requiere acceso al dispositivo o acción del usuario. No prometer borrado remoto ni revocación física instantánea.
- Cloudflare terminará TLS y procesará tráfico/metadatos del ensayo. Sólo se autorizará contenido ficticio y tokens de sus identidades de prueba; ni claves de servicio/DB ni secretos principales saldrán en el frontend. La autenticación Cloudflare identifica participantes, no otorga roles de APP MAPEO.
- Disponibilidad depende del Mac, Docker, conexión y proveedor. Los respaldos locales siguen en el mismo equipo. No hay garantía de servicio ni preparación para datos reales.

## Archivos y decisiones

Cambios de configuración frontend en `environment.ts`, `client.ts`, `AuthenticatedApp.tsx`, `AuthScreen.tsx`, `main.tsx`, `pwa.ts`, Vite y generador SW; pruebas nuevas en `tests/environment.test.tsx`, `tests/mobile_trial_test.py` y ampliación de `tests/mobile.test.tsx`. Herramientas nuevas `tools/mobile-trial*.py`, `tools/mobile-trial*.mjs` y `tools/mobile-operator.mjs`. Plantillas en `infra/mobile/`, exclusiones locales en `.gitignore`/ESLint y este informe. Las migraciones, infraestructura principal, secretos principales y dependencias no cambian.

Pendiente de decisión humana: alternativa/proveedor, dominio disponible y su costo, participantes/IdP y quién administra revocación. Pendiente de comprobación posterior: TLS/Access reales, comportamiento PWA detrás de esa puerta y todos los casos físicos. No se desarrollaron módulos nuevos, captura fotográfica nueva ni PPTX. No se inició un piloto.
