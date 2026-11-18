# Validación de la ronda

## Resultado por caso

- Unitarias: 317 aprobadas,25 archivos, sin errores pendientes (`unit.txt`).
- TypeScript: `npx tsc -b`, salida limpia (`typecheck.txt`).
- ESLint: cero errores y cero avisos (`lint.txt`).
- Bundle local: construido con impulsador habilitado solo por comprobación privada del laboratorio (`build.txt`). Avisos heredados de importación dinámica/chunk grande.
- Navegador: 85 casos únicos aprobados y 1 omisión prevista, sin fallos pendientes. Transparencia: la ejecución completa produjo84 aprobados/1omitido/1fallo en una prueba sintética que presionaba Enter antes de concluir el debounce del último encuadre. Se corrigió únicamente la espera del helper de pruebas y se repitieron los8 casos de inteligencia en ambos motores:8aprobados. No cambió el producto después de la ejecución completa. Logs originales y repetición se conservan; `browser-cases-final.json` consolida por proyecto y nombre, sin ocultar el fallo inicial. La omisión es un gesto CDP específico de Chromium; WebKit cubre rueda, teclado, toque y safe-area en los otros casos.
- Nuevas regresiones: borrador AND, metadatos fallidos, modal/hover/foco, ciudad/cadena con todas las páginas, cambio rápido con respuesta tardía, vacío/limpieza, farmacias sin GPS y carrera de opciones de segunda página.
- Backend: nueve escenarios de todos los filtros, páginas de3registros, mapa/lista/suma de clusters iguales. Última lectura:132con GPS en general,113Quito,122independientes,1Agotado de la presentación,1combinación completa,0vacío; el laboratorio incorpora registros ficticios en los ensayos de campo, por lo que estos totales no son datos de producción ni constantes de aceptación.
- Impulsador: ocho escenarios completos de ambos actores contra lectura SQL independiente y cinco comparaciones sin actor idénticas antes/después. Conserva propietario, ACL, RLS y otras funciones.
- Seguridad después de SQL:18comprobaciones documentadas en `security.json`, incluyendo denegación42501, bucket privado, denegación de fotos ajenas, foto autorizada SHA256 y GPS maestro intacto. El servicio no recibió grants nuevos.
- Visual: ocho combinaciones de Chromium/WebKit ×320/390/768/1440 con alturas480/664/600/700; atribución y leyenda dentro de tarjeta, separación32px en esta muestra, cuatro estados, fila final sobre navegación móvil y ausencia de overflow horizontal. Teselas OSM reales cargadas. Capturas solo para QA local, sin galería entregada.
- Zoom real:100/125/150/200% mediante Settings nativo de Chrome en perfil temporal, ventana1280×760 y viewport:null. DPR y área útil cambian en proporción; acciones dentro del área. Captura nativa completa por CDP inspeccionada, sin emular el zoom mediante CSS/pinch/deviceScaleFactor.
- Scroll nativo:24pantallas/contextos×rueda y End=48comprobaciones, todas alcanzan el último elemento. Áreas útiles1280×673,900×553,500×633. Chrome limita el ancho nativo mínimo; los anchos320/390se verifican emulados. Evidencia base demuestra por qué un viewport fijo podía ocultar la parte inferior aunque DOM dijera visible.
- Marcadores: GPS idéntico conserva ambos UUID y coordenadas; selector contextual muestra colores propios; Agotado solo representa el UUID correspondiente. Agrupaciones2–8de zoom, individuos desde9; estados e historial se conservan.
- Capacidad de interfaz:32casos sintéticos con50/500/1000/5000, ambos motores/modos y100% dentro/80%dentro20%fuera. Todos los UUID visibles, sin descartes ni agrupaciones de proximidad en vista cercana. Peor última trama observada4898ms y espera estabilizada7915ms. Muestra local, sin throttling y con carga compartida: no es un benchmark del SQL ni promesa de rendimiento móvil físico.
- Protección:1899archivos restaurados y hasheados;13worktrees anteriores sin cambios de HEAD/status/archivos. No cambios de dependencias, Auth, campo, GPS, offline o fotos respecto a la base restaurada. Única función V5 autorizada aparte. `git diff --check` limpio.

## Comandos

Ejecutar desde `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-filter-layout-fix` con los servicios de laboratorio existentes activos:

```sh
npm test
npm run lint
npx tsc -b
node tools/filter-fix-lab/build.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/filter-fix-lab/playwright.config.ts
node tools/filter-fix-lab/filter-contract.mjs
python3 tools/filter-fix-lab/actor-fix.py --reference
node tools/filter-fix-lab/actor-contract.mjs
node tools/filter-fix-lab/security.mjs
node tools/filter-fix-lab/native-zoom.mjs
node tools/filter-fix-lab/native-scroll.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/filter-fix-lab/visual-audit.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/filter-fix-lab/performance.mjs
python3 tools/filter-fix-lab/preservation.py
```

El fixture de campo crea datos ENSAYO únicamente en V5. La prueba sintética intercepta respuestas en navegador, sin insertar5000filas. No repetir `reproduce.mjs` como validación final: conserva el experimento inicial de defectos anteriores. Los secretos y credenciales no forman parte de estos artefactos. `artifacts-sha256.json` permite verificar la entrega documental.

## Revisión de interfaz

Modo Operate, revisión completa del explorador y filtros. React/TypeScript, CSS existente. Tipografía y textos: opciones envuelven, disparadores con elipsis y título; superficies: modal nativo y leyenda en flujo; animación: sin nuevas, se conserva reduced-motion; iconos: SVG existente con estados y formas; rendimiento: cancelación/debounce y todos los UUID. Sin revisión de rediseño de otras áreas. No se cambian radio, paleta, navegación ni coordenadas para separar marcadores. Se rechazaron: rehacer layout V5 (fuera de alcance), desplazar GPS para separar puntos (prohibido) y ocultar fallos quitando filtros (amplía resultados).

Detector una sola vez: tres avisos heredados, todos advisory, sin bloqueantes. Revisión visual realizada sobre los estados reales y capturas de QA. Dispositivos físicos iPhone, VoiceOver y rendimiento bajo throttling no verificados. Versión pendiente de revisión/aprobación del usuario.
