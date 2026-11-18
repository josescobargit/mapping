# Fase 3 — laboratorio de preparación de piloto

Rama `codex/app-mapeo-2-fase-3`, worktree `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-3`. No usar scripts anteriores `lab:*` u `office-lab:*`: pertenecen a otros ambientes y conservan sus guards. No crear usuarios reales ni desplegar.

Dos VMs propias con cuatro volúmenes nuevos cada una: origen `source` y recuperación `restore`, dentro de `/Users/joseescobar/Documents/NEXXT/.local/l3-20261109`. Su configuración privada, claves y backups están excluidos de Git. Los helpers verifican propósito, motor, socket, proyecto y origen. Nunca cambian el contexto Docker global.

## Reanudar

Desde el worktree de Fase 3:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/source/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start lab
python3 tools/pilot-lab/control.py up
npm run pilot:serve
```

El ejecutable oficial Lima se lee desde su ubicación disponible; `LIMA_HOME` selecciona únicamente la VM nueva. Mantener el gateway en su terminal. Si el puerto ya está ocupado por esa instancia, no iniciar otra. Aplicación: `http://127.0.0.1:5231`; HTTPS de prueba loopback: `https://127.0.0.1:5443`, con CA privada sin instalar en el sistema.

Para la recuperación, usar su propio `LIMA_HOME` con el mismo ejecutable, después:

```sh
MAPEO_PILOT_TARGET=restore python3 tools/pilot-lab/control.py up
MAPEO_PILOT_TARGET=restore node tools/pilot-lab/serve.mjs
```

Destino: `http://127.0.0.1:5232`; HTTPS loopback 5444 con certificado propio. La base recuperada es `mapeo_recovery`, indicada en su estado. **No ejecutar fixtures ni migrar para reanudar un ambiente existente.**

## Credenciales de ensayo y administración

```sh
npm run pilot:credentials -- admin
```

El helper solo muestra credenciales **ficticias** en una terminal interactiva local, nunca con redirección. Perfiles disponibles: `admin`, `supervisor`, `fieldA`, `fieldB`. La bóveda AES-GCM y su clave local están protegidas en el runtime; no hay un archivo de contraseñas de usuario en texto plano. Esa bóveda es material de pruebas, no una estrategia de custodia de credenciales reales. No ejecutar este comando en capturas o logs compartidos.

La interfaz usa Usuario/Contraseña. Administración crea cuentas, asigna contraseña inicial, suspende/habilita y restablece acceso. No hay alta pública ni recuperación por correo. Cada persona cambia su contraseña en Mi cuenta verificando la actual. Al cambiar/restablecer se invalidan las sesiones anteriores; el UUID y los pendientes se conservan. Las cuentas nuevas no exigen cambiar contraseña al primer acceso.

Un alta interrumpida conserva una reserva pendiente e identidad inactiva; su administrador solicitante puede completarla con los mismos datos. No tratar una reserva como cuenta habilitada, ni borrar filas manualmente. Una recuperación fallida puede cerrar sesiones sin completar el cambio: reintentar desde administración y verificar el acceso. Este comportamiento falla cerrado.

## Verificar

```sh
npm test
npm run lint
npm run pilot:build
npm run pilot:test:api
npm run pilot:test:browser
npm run pilot:preservation
MAPEO_PILOT_TARGET=restore node tools/pilot-lab/verify-recovery.mjs
```

Ejecutar suites y el inspector secuencialmente; no tomar un respaldo mientras se ejecutan pruebas que escriben. Los tests retienen sus datos ficticios y diagnósticos. Los controles GPS son emulados; la imagen es sintética. Los tests de mapa bloquean OSM para evitar barridos automatizados del servicio de teselas. No equivalen a ensayos físicos ni de carga nacional.

Para compilar el destino usar `MAPEO_PILOT_TARGET=restore npm run pilot:build`; no copiar el bundle con la anon key del origen. Solo la anon key llega al cliente. La clave privilegiada se mantiene en Node y GoTrue privados. El gateway rechaza flujos públicos OTP/signup/recover/password directo, exige JSON/mismo origen y valida la sesión administrativa para aprovisionar o restablecer cuentas. El límite de intentos es local al proceso y no sustituye una arquitectura distribuida para un despliegue futuro.

## Respaldo, Android y parada

[Recuperación ejecutada y procedimiento](../../docs/app-mapeo-2/fase-3/RECUPERACION.md). El helper se niega a restaurar sobre el destino ya activado; no desactivar los guards. [Guía de aceptación Android y HTTPS](../../docs/app-mapeo-2/fase-3/ANDROID.md). La escucha LAN queda apagada por defecto; la instalación de CA y todos los casos físicos están pendientes.

Para detener, Ctrl-C en cada terminal de gateway correspondiente; luego detener servicios y VM de ese objetivo, sin borrar volúmenes:

```sh
python3 tools/pilot-lab/control.py stop
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l3-20261109/source/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl stop lab
```

Para el destino, anteponer `MAPEO_PILOT_TARGET=restore` al control y usar su `restore/vm`. No ejecutar `down -v`, `prune`, `reset` ni restauraciones sobre RC2, main, Fase 1.1 o Fase 2. No hay autorización para commit, push o cloud.
