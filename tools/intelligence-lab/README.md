# Laboratorio local — mapa inteligente V4

Rama `codex/app-mapeo-2-map-intelligence-v4`, basada en los 1733 archivos de V3, incluidos cambios sin commit. Origen propio HTTPS 127.0.0.1:5469, redirecciónHTTP5265, runtime `.local/map-intelligence-v4`. Backend ficticio compartido APP_MAPEO_VISUAL_PREVIEW5251; no Cloud, LAN ni datos operativos.

```sh
npm test
npm run lint
npm run build
node tools/intelligence-lab/build.mjs
node tools/intelligence-lab/serve.mjs
node tools/intelligence-lab/preview.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/intelligence-lab/playwright.config.ts
node tools/intelligence-lab/contract.mjs
node tools/intelligence-lab/security.mjs
node tools/intelligence-lab/scroll-audit.mjs
node tools/intelligence-lab/native-scroll.mjs
node tools/intelligence-lab/performance.mjs
python3 tools/intelligence-lab/preservation.py
```

`common.mjs` copia únicamente el PNG ficticio de ensayo al nuevo runtime para las pruebas de fotos. La bóveda y claves permanecen privadas. Los recorridos de campo heredados crean ENSAYO solo en el backend desechable. No imprimir secretos, sesiones ni URLs firmadas.

La comparación de rendimiento sirve V3 en 5467 sin editarla; ambas versiones usan el mismo backend. La ventana de revisión usa `viewport:null`, conservando la corrección del recorte nativo. La prueba headful limita el ancho nativo a500 px en este Mac; las pruebas emuladas cubren320/390/768/1440. `inspect.mjs` genera capturas solo para QA interno. La entrega es textual en `docs/app-mapeo-2/map-intelligence-v4/`.

Para volver, usar V3 intacta y su5467. Detener exclusivamente el servidor V4 y su ventana tras comprobar comandos y PID del runtime. No reset/clean ni borrados de volúmenes, no detener el backend compartido ni otros worktrees. Respaldo verificado en `.local/recovery/map-intelligence-v4/`.
