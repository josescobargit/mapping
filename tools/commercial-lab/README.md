# Laboratorio comercial · Fase 1.1

Supabase real desechable para este worktree. No utiliza Docker Desktop, Supabase cloud ni stacks previos. No es un instalador de producción. Informe y evidencias: [ACEPTACION.md](../../docs/app-mapeo-2/fase-1-1/ACEPTACION.md).

## Identidad y archivos privados

Directorio de trabajo:

```sh
cd /Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-1
```

Runtime privado: `/Users/joseescobar/Documents/NEXXT/.local/l11-20261108`. Contiene VM Lima `lab`, CLI Lima 2.3.0, configuración Docker propia sin credenciales heredadas, secretos recién generados, fixtures, respaldo y resultados brutos. No copiar ese directorio al repositorio ni a una aplicación cloud.

La descarga oficial de Lima se verificó con SHA-256 `b7af444bd8f91d3c307477e562f2cf3bd7595d62b9429185e4fa841563578cfc`. Motor `4abbac66-f601-4383-addf-724b9fa8e712`; proyecto `mapeo11-3c9426464603`. La VM solo monta de lectura `infra/supabase/upstream/volumes/db`; tiene claves SSH propias y no carga las del usuario. Cada servicio usa una imagen fijada por digest del lock del repositorio.

`control.py` está deliberadamente fijado a este runtime y al origen `127.0.0.1:5211`. Sus comprobaciones bloquean otro motor/proyecto/marca de base o migraciones divergentes. No cambiar destinos para apuntarlo a una instalación existente. Para otro laboratorio totalmente nuevo se debe preparar otro runtime/VM vacío, otros puertos y guardas, y generar nuevas credenciales; no clonar secretos ni volúmenes de este.

## Revisar y acceder

```sh
npm run lab:status
npm run lab:code -- fieldA
```

Abrir `http://127.0.0.1:5211/` y pegar el código de `access-fieldA.txt` del runtime privado. El comando escribe un código nuevo de un solo uso con permisos `0600`; no imprime credenciales. Perfiles disponibles: `fieldA`, `fieldB`, `supervisor`, `admin`, todos ficticios. El flujo comercial de captura es de campo. Los permisos de oficina se prueban por API; no hay nueva pantalla comercial de administración/supervisión.

El código debe generarse con GoTrue activo; no es una contraseña permanente. Las claves de API de este laboratorio caducan siete días después de su creación. Tras ese plazo se debe preparar un nuevo laboratorio con secretos nuevos; estos scripts no rotan silenciosamente claves ni reutilizan cuentas existentes.

## Detener y recuperar sin borrar datos

Detener solamente sus contenedores:

```sh
npm run lab:stop
```

Detener además su VM para liberar memoria:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l11-20261108/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl stop lab
```

La pasarela se detiene con Ctrl+C en su terminal. Si sigue activa mientras Supabase está detenido devolverá indisponibilidad de servicio.

Recuperar el laboratorio existente:

```sh
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l11-20261108/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start --tty=false lab
python3 tools/commercial-lab/control.py up
npm run lab:status
```

Si la pasarela no está activa, iniciarla en una terminal separada:

```sh
npm run lab:serve
```

Se probó el ciclo completo de apagar/encender esta VM: datos comerciales, GPS maestro, migraciones y bytes de una foto privada permanecen idénticos. Los cuatro volúmenes se conservan. No ejecutar `down -v`, `prune`, eliminar el disco o borrar datos del navegador durante la recuperación.

## Compilar y repetir pruebas

Con runtime existente, dependencias instaladas mediante `npm ci`, servicios saludables y pasarela activa:

```sh
python3 tools/commercial-lab/control.py migrate
npm run lab:fixtures
npm run lab:build
npm run lab:test:api
npm run lab:test:browser
```

El migrador verifica el ledger y omite migraciones ya aplicadas; no toca otros stacks. Los fixtures son repetibles dentro de esta marca de laboratorio. Las pruebas generan UUID nuevos: ejecutarlas de nuevo añade datos ficticios y no limpia registros previos. Ejecutar las suites API y navegador secuencialmente porque activan/revocan sesiones ficticias durante sus comprobaciones.

Las pruebas de navegador usan `@playwright/test` y Chrome instalado en `/Applications/Google Chrome.app/Contents/MacOS/Google Chrome`, con perfiles nuevos headless, GPS emulado y PNG sintético. No utilizan sesiones de navegación del usuario. No verifican cámara física ni el ciclo completo de una PWA móvil.

Configuración de laboratorio: modo `commercial-lab`, bandera comercial activada, URL y clave anónima nuevas inyectadas desde el runtime por `build.mjs`. El destino es `dist-commercial-lab`. El guard de entorno exige el origen exacto de API y navegador, y rechaza `54321`, `5203`, `localhost` y cualquier destino remoto. Los modos anteriores conservan sus reglas y su URL inicial de PWA.

Para regenerar el JSON bruto API además del reporte en terminal:

```sh
npx vitest run --config tools/commercial-lab/vitest.config.ts --reporter=verbose --reporter=json --outputFile=/Users/joseescobar/Documents/NEXXT/.local/l11-20261108/api-vitest.json
```

Los logs entregados se guardaron en el runtime durante los comandos y luego se copiaron saneados al informe. `collect.mjs` requiere los ocho logs, JSON API/navegador, respaldo y prueba de reinicio correctos; no realiza pruebas ni fabrica resultados. Verifica el árbol limpio y HEAD del checkout principal y RC2 antes de exportar. No es necesario repetir las pruebas correctas para acceder a la aplicación.

## Respaldo y fallos

Sin escrituras simultáneas de pruebas o interfaz:

```sh
npm run lab:backup
```

Genera `accepted-lab-backup.sql`, `accepted-lab-objects.tar` y `backup-result.json` privados, con hashes. SQL contiene Auth además del negocio; objetos contiene los archivos reales de Storage del laboratorio. No son una copia atómica bajo escrituras concurrentes. El reinicio con volúmenes conservados fue verificado; restaurar esos archivos en otro motor no se ensayó. Conservarlos y preparar otro laboratorio vacío antes de diseñar una restauración; no importar en RC2 o en bases existentes.

Ante otro motor, marca equivocada o checksum divergente, detenerse y revisar el destino; no desactivar las guardas. Ante foto pendiente, recuperar el mismo UUID y esperar confirmación del backend. Ante sesión vencida, volver a ingresar con el propietario. Ante fallo local de almacenamiento, conservar el formulario y resolver espacio/permisos antes de afirmar que se guardó. La recarga offline requiere que el service worker haya instalado los recursos y que esa cuenta haya preparado el catálogo con conexión.

No se incluye un comando de borrado del laboratorio para evitar eliminar por accidente las evidencias que aún deben revisarse.
