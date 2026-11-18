# Validación final

Resultado: **317/317 pruebas unitarias y 42/42 recorridos de navegador aprobados**, sin omisiones ni reintentos flaky. TypeScript, ESLint y build terminan correctamente. El build conserva avisos heredados de tamaño de bundle e importación dinámica; no afectan esta reorganización y no se cambió la división de módulos administrativos.

| Comprobación | Resultado | Evidencia |
| --- | --- | --- |
| Unitarias | 25 archivos, 317 pruebas | unit.txt |
| Navegadores | 21 recorridos por motor, 42 total | browser-results.json, final-browser.txt |
| Tamaños | 320/375/390/430/768 × Chromium/WebKit | visual-qa.json, review-layout-*.json |
| Scroll y acciones | Final del resumen alcanzable; Guardar de 44 px visible | visual-qa.json |
| Selectores | 50 px reales en ambos motores, campos a 16 px | visual-qa.json |
| Contraste primario hover | 9.53:1 | visual-qa.json |
| Identificación | 31 UUID accesibles, hasta tres coincidencias, sin saltos 25/3 | identification-*.json |
| Repetición de visita | Dos UUID/fechas/GPS distintos, misma farmacia, maestro intacto | repeat-visit-*.json |
| Offline y fotos | Pendientes/bytes sobreviven recarga y cierre; reintento deja un UUID servidor; SHA privado idéntico | offline-reopen-*.json |
| Administración | PNG idénticos en 1440/390, sin consultas comerciales adicionales | admin-visual.json |
| Permisos/fotos | 18 controles de acceso y privacidad | security.json |
| SQL/RLS/ACL | 221 funciones, 203 políticas, 99 tablas idénticas al V5 | schema-protection.json |
| Respaldo | 2042 archivos restaurados y verificados | preservation.json |
| Otros worktrees | 15 HEAD/estados/hashes intactos | preservation.json |
| Reversión | Verificación sin ejecutar restauración | rollback-check.json |
| Cambio revisable | Diff respecto del respaldo de esta ronda | ui-changes.patch |
| Entrega | Hashes del código y del paquete servido | release-code.json, release-build.json |

## Reproducción

Desde el worktree de esta ronda, con el backend móvil existente en 5255 y ambos servidores locales activos:

```sh
npx tsc -b
npm run lint
npm test
node tools/visit-focus-lab/build.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npx playwright test --config tools/visit-focus-lab/playwright.config.ts
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/visit-focus-lab/inspect.mjs
node tools/visit-focus-lab/admin-visual.mjs
node tools/visit-focus-lab/security.mjs
python3 tools/visit-focus-lab/schema-protection.py
python3 tools/visit-focus-lab/preservation.py
python3 tools/visit-focus-lab/rollback-ui.py
```

No reconstruir mientras se prueba recuperación PWA: terminar el paquete antes de ejecutar los recorridos. Las pruebas escriben exclusivamente registros ficticios en el backend móvil 5255; no usan Cloud ni el backend administrativo 5253. No reinstalan dependencias.

## Límites

WebKit/iPhone y Chromium/Android son emulaciones. GPS y fotos de prueba son ficticios. No se verificaron cámara/GPS real, teclado físico, VoiceOver/TalkBack ni operación de calle. El cierre de pestaña conserva IndexedDB pero requiere reingreso online; Auth no se alteró. No hubo commit, push, publicación ni cambios de SQL.
