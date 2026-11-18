# Aceptación Android — Fase 3

**Estado: pendiente en dispositivo físico.** La automatización usa GPS emulado y un PNG sintético. No acredita permisos, cámara, precisión ni persistencia física. No usar cuentas ni fotografías reales en este laboratorio.

## Preparación y acceso HTTPS

Usar un Android de prueba, Chrome actualizado y una WiFi privada de confianza compartida con el Mac. Registrar modelo, Android, Chrome, fecha, operador y condiciones. No desactivar el firewall ni omitir advertencias TLS. Una red de invitados puede impedir comunicación entre dispositivos.

El gateway escucha por defecto solo en `127.0.0.1:5231` y `https://127.0.0.1:5443`. La CA de prueba dura 30 días; el certificado del servidor, 14. La CA no se instaló en el Mac ni en un teléfono. Se preparó un SAN para la IP privada del Mac y su cadena se comprobó mediante HTTPS con verificación de certificado, sin desactivar TLS.

Para habilitar una sesión física futura, desde el worktree de Fase 3:

```sh
cd /Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-fase-3
python3 tools/pilot-lab/prepare-lan.py
npm run pilot:build
```

`prepare-lan.py` detecta `en0` o acepta una IP explícita; admite exclusivamente RFC1918. No crea túneles ni abre un listener. Si cambia la IP, volver a emitir el certificado y compilar. Conservar la CA privada existente; no regenerarla encima de su clave.

Detener **solo** el gateway de Fase 3 de su propia terminal (Ctrl-C). Después, usando la IP que muestra `ipconfig getifaddr en0` y que figura en el certificado:

```sh
node tools/pilot-lab/serve.mjs --lan DIRECCION_IPV4_PRIVADA
```

Escucha HTTPS únicamente en esa IP y puerto 5443; no usa `0.0.0.0`. El gateway HTTP de desarrollo continúa limitado a loopback. Auth, PostgreSQL, REST, Storage y Mailpit permanecen en loopback y no se abren al teléfono. No publicar puertos del router, activar un túnel público ni exponer el motor Docker.

Copiar **solamente** `ca.crt` del directorio privado `.local/l3-20261109/source/tls/` al teléfono mediante USB o un canal local controlado. Nunca copiar `ca.key`, `server.key`, `lab.json`, la bóveda de fixtures o respaldos. Comparar su huella SHA-256 con:

```sh
openssl x509 -in /Users/joseescobar/Documents/NEXXT/.local/l3-20261109/source/tls/ca.crt -noout -fingerprint -sha256
```

La persona responsable debe instalar esa CA temporal desde los ajustes Android de certificados de usuario, según su versión y política corporativa. Esto otorga confianza a esa CA: usar un dispositivo de prueba, proteger su clave en el Mac y retirar el certificado al terminar. Si MDM impide instalarla, dejar el caso bloqueado; no omitir avisos de seguridad. No se ha realizado esta instalación.

Abrir `https://DIRECCION_IPV4_PRIVADA:5443` en Chrome. La cadena debe ser válida, la IP debe coincidir con el SAN y el navegador debe considerar seguro el origen; GPS/cámara requieren ese contexto. No continuar si aparece una advertencia TLS. El operador entrega individualmente una cuenta **ficticia** habilitada; no poner credenciales en URL, QR, capturas, archivos de resultados o mensajes de grupo. La administración de este laboratorio nunca crea usuarios reales.

Al terminar: sincronizar y verificar recibos; cerrar la sesión, detener la escucha LAN y volver al gateway loopback. Retirar la CA del teléfono de prueba y eliminar su copia pública si no se necesita. Conservar los pendientes antes de cualquier limpieza; no borrar almacenamiento para actualizar la app.

## Matriz de casos físicos

Todos los estados iniciales son **PENDIENTE**. Un fallo no se marca aprobado por haber pasado en emulación.

| Caso | Acción en Android | Evidencia y aceptación |
|---|---|---|
| TLS | Abrir dirección HTTPS exacta con CA instalada. | Sin advertencia de certificado; origen seguro. Modelo/versiones, huella y hora registrados. |
| GPS denegado | Denegar ubicación y luego retirar permiso desde ajustes. | Error comprensible; no se guarda un punto inventado ni se confirma una visita sin ubicación. |
| GPS permitido | Permitir ubicación precisa mientras se usa la app. | Coordenadas, precisión y hora reales visibles; distinguir permiso aproximado de preciso. |
| Precisión ≤50 m | Obtener lectura al aire libre con precisión reportada menor o igual a 50 m. | Puede continuar sin la confirmación especial de baja precisión. No inventar una lectura para completar este caso. |
| Precisión >50 m | Obtener una lectura real con precisión mayor a 50 m. | Advertencia; reintentar o confirmar explícitamente. Registrar el valor exacto y la decisión. A 50 m no corresponde esta advertencia. |
| Cámara | Fotografiar una hoja con texto ENSAYO, sin personas ni datos privados. | Miniatura correcta; MIME/tamaño admitidos; foto legible tras enviar y reabrir su visita. Captura desde cámara real, no solo galería. |
| Visita online | Crear farmacia ficticia o seleccionarla, revisar variantes, actividades, observación y foto. | Confirmación de sincronización y recibo UUID; misma visita en historial de dueño y supervisión. |
| Punto maestro | Hacer otra visita en la misma farmacia desde otra ubicación de prueba. | Se conserva el punto maestro; el GPS de la visita es independiente. Una farmacia cercana no se fusiona. |
| Sin internet | Desactivar WiFi/datos después de preparar el catálogo; guardar visita con foto. | Estado pendiente local inequívoco. No afirmar envío al servidor. Anotar UUID y cantidad. |
| Recarga offline | Recargar después de guardar el pendiente y con la carcasa previamente preparada. | Mismo UUID, contenido y Blob. Si el navegador no preparó la carcasa, registrar el fallo; no vaciar caché. |
| Cierre y reapertura | Cerrar la app/Chrome completamente y reabrir antes del plazo de autorización. Repetir tras reiniciar el teléfono. | Pendiente conservado o fallo documentado. La sesión es por pestaña; si se pide acceso, reconectar e ingresar con la misma cuenta. No se promete sesión al abrir otra pestaña ni trabajo con la app cerrada. |
| Recuperar internet | Reconectar con la app abierta e identidad autorizada. | Envío automático y una sola visita/foto confirmada. Comprobar UUID y conteo en servidor, no solo el aviso local. |
| Respuesta perdida | Cortar conexión durante envío y reintentar al volver. | Idempotencia: mismo UUID y un solo registro. Si foto queda pendiente, no perder la visita ya recibida. |
| Cambiar cuenta | Con pendiente local, salir e ingresar con otra cuenta ficticia. | La otra cuenta no ve ni envía ese pendiente. Volver al dueño con conexión y comprobar conservación. |
| Cambiar contraseña | Con pendiente conservado, cambiar o restablecer acceso con conexión. | UUID de usuario intacto; sesiones antiguas rechazadas; tras volver a ingresar, el dueño conserva y envía el mismo pendiente una sola vez. |
| Accesos | Ingresar como impulsador, supervisor y administrador ficticios. | Campo sin mapa nacional, visitas/fotos ajenas ni administración. Oficina autorizada ve evidencia privada. No reutilizar un enlace firmado después de su TTL para juzgar permisos. |
| Actualización PWA | Guardar/sincronizar, cerrar todas las ventanas de APP MAPEO y reabrir con conexión. | Versión nueva sin borrar pendientes. La ventana abierta puede conservar la versión anterior intencionalmente. |
| Suspensión/batería | Bloquear pantalla, suspender y activar ahorro de batería durante la cola. | Registrar comportamiento real y tiempo; no prometer envío en segundo plano ni tiempos no medidos. |

## Registro de evidencia y decisión

Por caso: `ID`, fecha/hora UTC−5, dispositivo/OS/Chrome, origen, cuenta ficticia y rol, pasos, esperado, observado, UUID de visita, precisión cuando corresponda, captura sin secretos, estado `PENDIENTE / APROBADO / FALLIDO / BLOQUEADO`, responsable e incidencia. Conservar el reporte de servidor y el del dispositivo.

La aceptación de un futuro piloto requiere resolver fallos, aprobar estos casos físicos, cargar catálogos aprobados y autorizar expresamente el ambiente y usuarios reales. Fase 3 prepara esas acciones; no declara ejecutadas ni aprobadas las pruebas físicas.
