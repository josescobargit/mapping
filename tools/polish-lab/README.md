# Laboratorio local V3

Rama/worktree de la ronda V3; frontend y origen independientes, sin Cloud. HTTPS solo127.0.0.1:5467 y redirección HTTP5263. Comparte el backend desechable APP_MAPEO_VISUAL_PREVIEW en127.0.0.1:5251 y su bóveda de cuentas ficticias. No cambia configuración, permisos ni datos operativos. Las pruebas heredadas crean registros ENSAYO online/offline exclusivamente allí.

```sh
npm test
npm run lint
npm run build
node tools/polish-lab/build.mjs
node tools/polish-lab/serve.mjs
node tools/polish-lab/preview.mjs
```

La compilación V3 se guarda en `.local/dist-refinement`. La comparación de rendimiento/scroll lee la V2 enhttps://127.0.0.1:5465 sin recompilarla ni editarla. No ejecutar flags de recuperación de herramientas heredadas para arrancar V3.

```sh
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/polish-lab/playwright.config.ts
node tools/polish-lab/scroll-audit.mjs
node tools/polish-lab/native-scroll.mjs
node tools/polish-lab/security.mjs
node tools/polish-lab/performance.mjs
python3 tools/polish-lab/preservation.py
```

Las capturas se limitan a QA interno en `.local/map-ux-polish-v3`; no son una galería comparativa de entrega. La entrega es el informe textual en `docs/app-mapeo-2/map-ux-polish-v3/INFORME.md`, con evidencia JSON y logs. `inspect.mjs` solo sirve para la revisión interna.

Los gestos de desplazamiento nativos se emulan mediante CDP en Chromium. WebKit móvil no soporta mouse.wheel ni CDP en Playwright: su matriz usa End/teclado y toque de controles; el caso CDP está marcado no aplicable. No sustituye dispositivos físicos.

La ventana de revisión usa `viewport:null` mediante `preview-window.mjs`; no imponerle una altura emulada. `native-scroll.mjs` reproduce el recorte del viewport fijo anterior y valida rueda/teclado con tres tamaños de ventana real. Abrir de nuevo con `preview.mjs` para recibir esta corrección; una ventana antigua ya abierta conserva su emulación anterior.

No imprimir la bóveda, claves, sesiones o URLs de fotos firmadas. No abrir LAN, instalar CA, ejecutar herramientas cloud, hacer commit/push o desplegar. Para detener, verificar antes el comando del PID en `.local/map-ux-polish-v3/preview.pid` y terminar solo los procesos de esta ronda; conservar los servidores V2 y el backend compartido.
