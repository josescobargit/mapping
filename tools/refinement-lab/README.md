# Refinamiento v2 — herramientas locales

Frontend/origen aislado; backend desechable existente APP_MAPEO_VISUAL_PREVIEW en127.0.0.1:5251. No usar con datos reales ni cambiar rutas a Cloud. `common.mjs` comprueba propósito y origen, y lee credenciales ficticias de la bóveda existente sin imprimirlas. No ejecutar las herramientas cloud heredadas.

Desde este worktree:

```sh
npm test
npm run lint
npm exec -- tsc -b
node tools/refinement-lab/build.mjs
node tools/refinement-lab/serve.mjs
node tools/refinement-lab/preview.mjs
```

La compilación va a `.local/dist-refinement`; HTTPS loopback5465 y redirección HTTP5261. `--before` en build/serve se usó ANTES de editar las fuentes para congelar `.local/dist-before`, con puertos5466/5262. **No reconstruir el antes desde las fuentes refinadas**: usar la compilación congelada, capturas y snapshot verificado.

TLS reutiliza certificados de ensayo locales; no instala CA ni abre LAN. La vista previa abre un contexto temporal de Chrome con cuenta de ensayo. Las pruebas usan Auth/PostgREST/Storage reales del laboratorio, crean ENSAYO para online/offline y no cambian registros históricos ni permisos.

```sh
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/refinement-lab/playwright.config.ts
node tools/refinement-lab/security.mjs
node tools/refinement-lab/capture.mjs --before
node tools/refinement-lab/capture.mjs
node tools/refinement-lab/states.mjs
node tools/refinement-lab/performance.mjs
node tools/refinement-lab/live-osm.mjs
python3 tools/refinement-lab/preservation.py
```

Ejecutar captura antes/después únicamente después de acabar las pruebas que añaden registros, para comparar el mismo conjunto. El estrés de performance intercepta respuestas solo en navegador; no inserta puntos sintéticos en DB. El inspector deja explícita la excepción broken-image por el bloqueo deliberado de teselas durante QA; live-osm.mjs comprueba teselas normales por separado.

Evidencias e informe: `docs/app-mapeo-2/visual-refinement-v2`. No imprimir bóvedas, sesiones, claves privilegiadas ni URLs firmadas. Para detener la ronda, identificar primero los PID/comandos del runtime `.local/visual-refinement-v2`, cerrar su Chrome y terminar solo estos gateways; conservar el backend compartido.
