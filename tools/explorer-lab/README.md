# Laboratorio independiente del explorador V5

Rama `codex/app-mapeo-2-geographic-explorer-v5`, derivada de V4 con sus cambios sin commit preservados. Worktree y respaldo verificado separados. Vista previa https://127.0.0.1:5471; redirección HTTP5267. Runtime privado: `/Users/joseescobar/Documents/NEXXT/.local/map-explorer-v5`.

El backend V5 es un clon desechable independiente, propósito `APP_MAPEO_EXPLORER_V5`, pasarela5253, motor Docker distinto y base `mapeo_explorer_v5_ready`. Las100 tablas se verificaron por filas/hash al clonar. La autorización «Autorizar solo en laboratorio V5» cubre `20261112010000_explorer_exact_presentation.sql`, aplicada una vez exclusivamente aquí. El backend V4 original5251 y sus funciones se conservan. No Cloud, LAN ni datos reales.

## Reanudar una instalación existente

No volver a clonar ni recrear secretos, fixtures o base. Si el VM está detenido:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/map-explorer-v5/backend/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start lab
python3 tools/explorer-lab/backend.py up
node tools/explorer-lab/backend-gateway.mjs
```

En procesos separados, desde este worktree:

```sh
node tools/explorer-lab/build.mjs
node tools/explorer-lab/serve.mjs
node tools/explorer-lab/preview.mjs
```

La ventana de revisión utiliza `viewport:null`: el área real cambia al redimensionar Chrome. Certificado TLS local privado, sin instalar autoridad en el sistema. El perfil temporal de revisión acepta ese certificado y accede con una cuenta ficticia sin imprimir su contraseña.

## Validación

```sh
npm test
npm run lint
npm run build
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/explorer-lab/playwright.config.ts
node tools/explorer-lab/contract.mjs
node tools/explorer-lab/presentation-fixture-contract.mjs
node tools/explorer-lab/security.mjs
node tools/explorer-lab/scroll-audit.mjs
node tools/explorer-lab/native-scroll.mjs
python3 tools/explorer-lab/preservation.py
```

Las pruebas heredadas de campo crean exclusivamente ENSAYO en V5. La bóveda, secretos, sesiones y URLs firmadas permanecen privados. `presentation-contract.mjs` conserva evidencia de compatibilidad previa a insertar las nuevas fixtures: no se debe repetir su comparación de snapshot después de cambiar deliberadamente los datos de ensayo. `presentation-fixture-contract.mjs` valida las dos presentaciones actuales e históricas sin escrituras.

La auditoría nativa cubre24 combinaciones y48 verificaciones rueda/teclado. Chrome nativo limita el ancho a500px en este equipo;320/390 se cubren con emulación Chrome/WebKit. `inspect.mjs` produce capturas internas, no una galería de entrega.

## Rendimiento comparativo

```sh
node tools/explorer-lab/performance-baseline-build.mjs
MAPEO_V5_BASELINE=1 node tools/explorer-lab/serve.mjs
```

Con esa pasarela comparativa5473 en otro proceso:

```sh
node tools/explorer-lab/performance.mjs
```

Se lee el código V4 intacto y se compila en una carpeta del runtime V5. Ambas compilaciones consultan el mismo clon V5; la medición no accede al backend V4. Los conjuntos sintéticos se interceptan solo en navegador. No representan miles de anillos simultáneos: el algoritmo agrupa por colisiones.

## Recuperación

Informe y pruebas: `docs/app-mapeo-2/geographic-explorer-v5/`. Copia V4 recuperable: `.local/recovery/map-explorer-v5/v4-source.tar.gz`,1783 archivos físicamente restaurados y comprobados. La V4 intacta permanece en su worktree y conserva su vista previa5469 cuando su propio servidor esté iniciado.

Para detener V5, comprobar comando/PID en su runtime y finalizar únicamente su ventana Chrome, servidor5471 y pasarela5253. Detener el VM V5 solo con su propio `LIMA_HOME`. No ejecutar reset/clean/purge ni borrar volúmenes; no detener otros servidores/VMs. No se ha realizado commit, push ni despliegue.
