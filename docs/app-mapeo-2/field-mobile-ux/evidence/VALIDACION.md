# Validación reproducible

Desde `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-field-mobile-ux`:

```sh
npm test
npm run lint
npx tsc -b
node tools/field-mobile-lab/build.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npm exec -- playwright test --config tools/field-mobile-lab/playwright.config.ts
node tools/field-mobile-lab/security.mjs
python3 tools/field-mobile-lab/schema-protection.py
node tools/field-mobile-lab/admin-visual.mjs
PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers node tools/field-mobile-lab/inspect.mjs
python3 tools/field-mobile-lab/preservation.py
python3 tools/field-mobile-lab/rollback-ui.py --check
```

Mantener la compilación congelada5483 para la comparación administrativa. No reconstruir mientras se ejecutan pruebas de PWA: el service worker debe preparar un conjunto estable de recursos. No volver a clonar/recrear laboratorio o secretos existentes. Las herramientas de auditoría previa recorren la compilación anterior, no son regresiones de la interfaz refinada.

Resultados de entrega:317unitarias,34 casos completos de navegador y 2 repeticiones de reapertura ampliadas con foto, todas aprobadas; TypeScript/lint limpios. Se conservan logs originales de resultados finales y JSON. Las repeticiones no se suman como casos únicos. Los fallos intermedios de instrumentación se resolvieron: etiqueta del comentario consultada por rol accesible, historial leído por su RPC paginada, ruta HTML pública del servidor local y fallo de red inyectado antes de la PWA para que ambos motores lo observen. No se eludió la autenticación ni se otorgaron permisos para hacer pasar pruebas.

`offline-reopen-*` distingue recarga offline, cierre de pestaña que requiere nuevo ingreso, bytes persistidos, reautenticación y sincronización sin duplicar. Contiene la comprobación final de foto privada con SHA256. `keyboard-*` usa viewport reducido y visualViewport sintético, no teclado físico. `visual-qa.json` incluye geometría y contraste9.53:1. `admin-visual.json` confirma capturas administrativas idénticas con datos estables. `schema-protection.json` confirma seguridad/funciones iguales al origen en lectura. `preservation.json` confirma14 worktrees y1979 archivos respaldados.

El test de reapertura ampliado conserva el mismo nombre de caso y añade foto; volver a ejecutar la suite actual ejecuta esa variante reforzada. Todos los casos usan cuentas y datos ficticios y solo escriben el laboratorio móvil 5255. La versión administrativa5253 no recibe las visitas nuevas de estas pruebas.
