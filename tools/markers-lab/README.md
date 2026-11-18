# Laboratorio de marcadores V5.1

Worktree `codex/app-mapeo-2-map-markers-v5-1`, copia verificada de los 1843 archivos V5, incluidos cambios sin commit. Frontend propio: https://127.0.0.1:5475, redirección HTTP5269. Runtime privado: `.local/map-markers-v5-1`.

Se reutiliza el **laboratorio V5 existente** (pasarela5253, motor independiente ya verificado). La migración de presentación exacta permanece allí; V5.1 no crea otro backend ni aplica migraciones. La vista previa V5 original5471 y su código se conservan. No Cloud, aplicación online, commit, push o despliegue.

Desde este worktree, con el laboratorio V5 activo, ejecutar en procesos separados:

```sh
node tools/markers-lab/build.mjs
node tools/markers-lab/serve.mjs
node tools/markers-lab/preview.mjs
```

La ventana de revisión usa `viewport:null`, certificado de laboratorio y una cuenta ficticia. No se imprimen secretos o sesiones. `common.mjs` copia únicamente metadatos de fixtures y el PNG de ensayo al runtime nuevo; la bóveda se lee en el laboratorio original y no se modifica. Las pruebas heredadas de campo crean nuevas farmacias/visitas/fotos ENSAYO mediante el flujo existente en ese laboratorio, no datos reales.

## Comprobaciones

```sh
npm test
npm run lint
npm run build
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/markers-lab/playwright.config.ts
node tools/markers-lab/contract.mjs
node tools/markers-lab/presentation-fixture-contract.mjs
node tools/markers-lab/security.mjs
node tools/markers-lab/scroll-audit.mjs
node tools/markers-lab/native-scroll.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/markers-lab/overlap-scroll.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/markers-lab/performance.mjs
python3 tools/markers-lab/preservation.py
```

`zoom-audit.mjs` registra encuadres con Leaflet real y las dimensiones intactas de V5. `inspect.mjs` captura estado nacional, individual y listado contextual a 1440/768/390/320; evidencia interna, sin galería de entrega. `tiles-review.mjs` verifica marcadores sobre teselas públicas del proveedor OSM ya configurado.

Rendimiento:50/500/1000/5000 establecimientos sintéticos, dos distribuciones (todos dentro y 80% dentro/20% fuera), dos modos y Chromium/WebKit. Las respuestas se interceptan solo en navegador. Cada UUID visible debe tener marcador individual en modo cercano; en modo lejano se conserva el agregado. No se insertan5000 filas ni se mide capacidad SQL de producción. Se registra el último frame de mutación de marcadores, el tiempo hasta asentamiento y todas las solicitudes, incluidas las repetidas por redimensionado/verificación de variante.

## Protección y reversión

Respaldo previo verificado: `.local/recovery/map-markers-v5-1/v5-source.tar.gz`. Manifest, SHA256 y restauración física completa junto al archivo. `preservation.py` comprueba los 12 worktrees anteriores y prohíbe cambios de fuente fuera de la lista de marcadores/soporte.

Para volver al comportamiento V5, abrir su URL5471 o su worktree preservado. Para detener V5.1, comprobar los PID y finalizar exclusivamente su ventana y servidor5475. **No detener la pasarela5253 ni el VM V5**, compartidos con la V5. No reset/clean/purge, ni borrado de volúmenes.
