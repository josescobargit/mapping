# Rediseño visual — laboratorio desechable

Propósito exclusivo `APP_MAPEO_VISUAL_PREVIEW`. VM/motor y volúmenes propios, socket verificado por engine ID. Runtime privado `/Users/joseescobar/Documents/NEXXT/.local/m5-20261110/source`; evidencias de trabajo en `.local/visual-refresh-20261110`. No usa Docker por defecto, datos de laboratorios anteriores ni Supabase Cloud.

Vista previa HTTP loopback `http://127.0.0.1:5251`; HTTPS de ensayo `https://127.0.0.1:5463` con CA privada no instalada y LAN deshabilitada. La revisión de esta mejora no requiere instalar certificados en teléfonos.

```sh
python3 tools/visual-lab/control.py status
node tools/visual-lab/serve.mjs
node tools/visual-lab/preview.mjs
```

No iniciar otro gateway si ya está escuchando. `preview.mjs` abre una ventana independiente de Chrome con una cuenta ficticia administrativa autenticada. El resto de las cuentas se consulta mediante `node tools/visual-lab/credentials.mjs` exclusivamente en una terminal interactiva privada. Nunca publicar la salida.

Reinicio de la VM creada, sin tocar otros motores:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/m5-20261110/source/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start lab
python3 tools/visual-lab/control.py up
node tools/visual-lab/serve.mjs
```

Pruebas: `npm test`, `npm run lint`, `npx tsc -b`, `node tools/visual-lab/build.mjs`. Recorrido de UI: `PLAYWRIGHT_BROWSERS_PATH=/Users/joseescobar/Documents/NEXXT/.local/online-pilot-20261110/browsers npx playwright test -c tools/visual-lab/playwright.config.ts`. Ese comando reutiliza únicamente ejecutables de navegador; perfiles, credenciales, sesiones y datos son nuevos. Las pruebas UI crean datos ENSAYO en este laboratorio. `security.mjs` verifica RPC, roles y Storage reales; `preservation.py` solo compara archivos/HEAD y escribe la evidencia actual.

Para detener exclusivamente la vista previa, cerrar su ventana de Chrome y terminar el proceso gateway cuyo PID está en este runtime, luego `python3 tools/visual-lab/control.py stop` y `limactl stop lab` con el mismo LIMA_HOME. No usar borrados de volúmenes, `reset`, `prune` ni órdenes sobre los sockets de otros laboratorios.

Publicación expresamente fuera de esta entrega. Las herramientas cloud heredadas rechazan su ejecución en esta rama. El informe explica lo que requeriría una autorización posterior; no aplicar las migraciones en el proyecto cloud para revisar la vista previa.

El punto de recuperación de esta entrega es `.local/visual-refresh-20261110/admin-map-ux-recovery.tar.gz` (SHA en `source-baseline.json`). `preservation.py` compara los siete worktrees anteriores y el archivo. No ejecutar `before.mjs`: el antes se conserva desde las capturas verificadas de la base, no desde el fallback de Fase 2. No ejecutar los helpers heredados `tools/operations-lab`: apuntan a su propio laboratorio y son parte del contenido preservado, no herramientas de este rediseño.
