# Centro de operaciones — laboratorio desechable

Propósito exclusivo `APP_MAPEO_OPERATIONS_PREVIEW`. VM/motor y volúmenes propios, socket verificado por engine ID. Runtime privado `/Users/joseescobar/Documents/NEXXT/.local/m4-20261110/source`; evidencias de trabajo en `.local/admin-map-ux-20261110`. No usa Docker por defecto, datos de laboratorios anteriores ni Supabase Cloud.

Vista previa HTTP loopback `http://127.0.0.1:5241`; HTTPS de ensayo `https://127.0.0.1:5453` con CA privada no instalada y LAN deshabilitada. La revisión de esta mejora no requiere instalar certificados en teléfonos.

```sh
python3 tools/operations-lab/control.py status
node tools/operations-lab/serve.mjs
node tools/operations-lab/preview.mjs
```

No iniciar otro gateway si ya está escuchando. `preview.mjs` abre una ventana independiente de Chrome con una cuenta ficticia administrativa autenticada. El resto de las cuentas se consulta mediante `node tools/operations-lab/credentials.mjs` exclusivamente en una terminal interactiva privada. Nunca publicar la salida.

Reinicio de la VM creada, sin tocar otros motores:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/m4-20261110/source/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start lab
python3 tools/operations-lab/control.py up
node tools/operations-lab/serve.mjs
```

Pruebas: `npm test`, `npm run lint`, `npx tsc -b`, `node tools/operations-lab/build.mjs`. Recorrido de UI: `PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npx playwright test -c tools/operations-lab/playwright.config.ts`. Ese comando reutiliza únicamente ejecutables de navegador; perfiles, credenciales, sesiones y datos son nuevos. Las pruebas UI crean datos ENSAYO en este laboratorio. `security.mjs` verifica RPC, roles y Storage reales; `preservation.py` solo compara archivos/HEAD y escribe la evidencia actual.

Para detener exclusivamente la vista previa, cerrar su ventana de Chrome y terminar el proceso gateway cuyo PID está en este runtime, luego `python3 tools/operations-lab/control.py stop` y `limactl stop lab` con el mismo LIMA_HOME. No usar borrados de volúmenes, `reset`, `prune` ni órdenes sobre los sockets de otros laboratorios.

Publicación expresamente fuera de esta entrega. Las herramientas cloud heredadas rechazan su ejecución en esta rama. El informe explica lo que requeriría una autorización posterior; no aplicar las migraciones en el proyecto cloud para revisar la vista previa.
