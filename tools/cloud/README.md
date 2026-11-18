# Herramientas del piloto cloud aislado

Destino exclusivo: Worker `app-mapeo-2-piloto` y Supabase `pscextlnnehrzrzycijy`. No usar contra main, RC2 ni los laboratorios.

La configuración y bóvedas no forman parte del repositorio. Residen en `.local/online-pilot-20261110` del workspace propietario. `secrets.mjs` comprueba el propósito y el destino; nunca imprimir sus valores.

- `migrations.mjs`: prepara bundle SQL guardado, vacío/inicial e idempotente por hash.
- `bootstrap.mjs`: solo primer administrador de proyecto vacío, no recuperación ordinaria.
- `prepare.mjs`: build `pilot-cloud` y configuración de publicación sin clave privilegiada.
- `credentials.mjs admin`: entrega de credenciales ficticias solo desde una terminal interactiva del propietario.
- `security.mjs`: comprobación remota de cabeceras, rutas, PWA, Storage y escaneo de secretos del cliente.
- `smoke.mjs`: aceptación remota con escrituras de ensayo y restablecimientos de contraseñas ficticias; **modifica el nuevo piloto**. No ejecutar para una simple consulta de estado.
- `map-check.mjs`: navegación de una sesión real al mapa, responsive e indicadores, sin descarga masiva ni caché offline de OSM.
- `preservation.py`: compara solo archivos/HEAD y escribe evidencia en el runtime actual; nunca contacta bases anteriores.
- Tests de broker: `npx vitest run --config tools/cloud/vitest.config.ts`.
- Tests remotos: `PLAYWRIGHT_BROWSERS_PATH=RUNTIME/browsers npx playwright test -c tools/cloud/playwright.config.ts`. Crean únicamente datos ficticios y cuentas autorizadas de ensayo. GPS y cámara están simulados; el fixture de WebKit corrige exclusivamente la unidad del timestamp que entrega ese emulador.

Publicación autorizada mediante `wrangler deploy` con `--config RUNTIME/deploy/wrangler.json` y `XDG_CONFIG_HOME=RUNTIME/cli-config`. Nunca ejecutar con configuración de otro sitio. El secreto se administra con `wrangler secret put SUPABASE_SERVICE_KEY` por stdin protegido; no incorporarlo a variables públicas ni argumentos del proceso.

Entrega y procedimientos: [aceptación](../../docs/app-mapeo-2/online/ACEPTACION.md), [operación y recuperación](../../docs/app-mapeo-2/online/OPERACION_Y_RECUPERACION.md), [pruebas físicas](../../docs/app-mapeo-2/online/MOVILES.md).
