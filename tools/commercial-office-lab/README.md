# Laboratorio independiente de Fase 2

Solo datos ficticios. No usar estos comandos desde el worktree validado de Fase 1.1. No hay despliegue cloud ni dependencia de Docker Desktop activo.

Destino fijo: `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-2`, rama `codex/app-mapeo-2-fase-2`. Estado privado: `/Users/joseescobar/Documents/NEXXT/.local/l2-20261108`. Gateway: <http://127.0.0.1:5221>. Motor `cdf4a356-8f29-49b8-b489-14ef1dc8b6ba`, proyecto `mapeo2-c1d6e10958fe`. Los helpers verifican propósito, origen, socket, motor y proyecto; no cambian el contexto Docker global.

## Reanudar conservando datos

```sh
cd /Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-2
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l2-20261108/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl start lab
python3 tools/commercial-office-lab/control.py up
npm run office-lab:status
npm run office-lab:serve
```

`limactl` es un ejecutable local oficial ya disponible; se lee desde su ubicación previa, pero `LIMA_HOME` selecciona exclusivamente la VM nueva. No ejecutar `docker context use`, `docker compose down -v`, `create`, `fixtures` ni `migrate` para recuperar una pausa normal. Los volúmenes conservan datos. El gateway ocupa la terminal; no iniciar una segunda instancia si 5221 ya responde.

Para iniciar sesión, ejecutar `npm run office-lab:code -- supervisor` o `-- admin`. El helper guarda un código temporal de un solo uso en `access-supervisor.txt` o `access-admin.txt` dentro del runtime privado. Introducirlo en la interfaz de 5221. No copiarlo a documentación o Git. Los perfiles `fieldA` y `fieldB` sirven para comprobar denegaciones. No generar dos códigos simultáneos para la misma cuenta: GoTrue invalida el anterior. Las sesiones caducan y el código debe renovarse por este flujo real de Auth.

## Verificar y respaldar

```sh
npm test
npm run lint
npm run office-lab:test:api
npm run office-lab:test:browser
python3 tools/commercial-office-lab/collect.py
npm run office-lab:backup
```

Las pruebas HTTP y navegador agregan registros ficticios para probar idempotencia y aislamiento. No limpiarlos automáticamente. Ejecutar secuencialmente los procesos que inician sesión con una misma cuenta; no correr fixtures ni inspector junto a esas pruebas. El navegador automatizado bloquea teselas OSM: usa el contorno local explícitamente identificado; la carga OSM real se verifica mediante navegación interactiva normal. Las cifras de capturas anteriores pueden diferir de las del laboratorio después de otra regresión.

`collect.py` solo lee datos y verifica fuentes originales. `office-lab:preservation` también lee la base y los objetos originales para compararlos con su aceptación previa; requiere que aquella VM ya esté activa. No iniciar ni modificar el laboratorio original solo para recopilar evidencia.

`office-lab:backup` escribe `accepted-lab-backup.sql`, `accepted-lab-objects.tar` y `backup-result.json`, todos privados, en el runtime. El SQL contiene Auth y metadatos privados; mantenerlo fuera del repositorio aunque sus cuentas sean ficticias. El manifiesto identifica SHA-256. El respaldo no incluye el buzón Mailpit ni las claves de la VM: conservar el runtime completo y sus permisos. Una copia no constituye una restauración ensayada.

Si falta un volumen o difiere la identidad del motor, detenerse y conservar el runtime. Recuperar el SQL y objetos exige una **tercera VM vacía** con credenciales nuevas, restauración controlada y repetición de las pruebas; ese procedimiento no se ha ejecutado en Fase 2. No importar estos archivos sobre Fase 1.1, RC2 o una base existente. No se incluye un comando destructivo de restauración.

## Detener sin borrar

Interrumpir el gateway de esta terminal con Ctrl-C; luego:

```sh
npm run office-lab:stop
LIMA_HOME=/Users/joseescobar/Documents/NEXXT/.local/l2-20261108/vm /Users/joseescobar/Documents/NEXXT/.local/l11-20261108/tools/bin/limactl stop lab
```

Puertos loopback propios: Auth 55441, REST 55442, Storage 55443, PostgreSQL 55444 y Mailpit 55445. Las credenciales, respaldos y volúmenes no se comparten con los ambientes anteriores.

## Compilación y cambios futuros

`npm run office-lab:build` compila exclusivamente el modo aislado y comprueba el origen exacto de 5221. Requiere su `lab.json`; nunca extraer `service_key` al cliente. La aplicación operativa ignora las banderas comerciales. Cuatro migraciones `20261109…` son aditivas; se aplicaron solamente al laboratorio nuevo. Cambiar una migración ya aplicada provoca rechazo por checksum: añadir otra migración.

El proveedor de mapa está centralizado en `VITE_MAPEO_OSM_TILE_URL`. Cualquier proveedor diferente exige revisar CSP, atribución, licencia y capacidad antes de usarlo. La referencia Natural Earth es pública y local, sin calles; no sustituye una descarga offline de OSM. No hay prefetch, captura masiva ni cacheado de teselas por el service worker.

Informe: [aceptación de Fase 2](../../docs/app-mapeo-2/fase-2/ACEPTACION.md). No apto para producción ni uso en campo.
