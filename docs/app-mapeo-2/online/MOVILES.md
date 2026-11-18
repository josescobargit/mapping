# Aceptación práctica Android / iPhone

URL del piloto: **https://app-mapeo-2-piloto.jose-escobar-d54.workers.dev**. Funciona desde internet; no necesita el Mac ni una CA privada. Usar únicamente cuentas autorizadas de prueba y establecimientos ENSAYO. No habilitar personal operativo real todavía.

## Preparación

Registrar responsable, fecha UTC−5, modelo, sistema operativo, navegador y versión, tipo de red y resultado por caso. Android: Chrome actualizado; iPhone: Safari actualizado. Probar también una tablet y orientación horizontal. No usar navegación privada para aceptar almacenamiento persistente.

Abrir la URL directamente en Wi-Fi y luego en datos móviles. Debe aparecer HTTPS válido sin advertencias ni certificados instalados manualmente. Ingresar con las credenciales entregadas individualmente por administración. No incluir contraseñas, sesiones o enlaces firmados de fotos en capturas compartidas.

La aplicación web funciona sin instalación. Cuando el navegador lo permita, probar además «Instalar aplicación» en Android o «Añadir a pantalla de inicio» en iPhone. La instalación, sus menús y sus permisos varían por sistema; una prueba de manifiesto no demuestra instalación física.

## Casos físicos — todos PENDIENTES

| Caso | Comprobación y evidencia requerida |
|---|---|
| Acceso en ambas redes | Abrir desde Wi-Fi y datos móviles, sin servicios locales activos. HTTPS válido e inicio por usuario/contraseña. |
| Perfiles | Campo sin mapa nacional, administración ni visitas/fotos de otro impulsador. Supervisor con oficina autorizada; administrador con cuentas/catálogos. |
| GPS permitido y denegado | Permitir ubicación precisa, denegarla y restaurarla desde ajustes. Mensaje claro, sin coordenadas inventadas; registrar lectura, precisión y hora reales. |
| Precisión ≤50 m / >50 m | Obtener ambos valores reales. Por encima de 50 m, advertencia y confirmación especial; a 50 m no corresponde esa advertencia. No marcar este caso con una lectura emulada. |
| Cámara real | Usar «Tomar fotografía» y fotografiar una hoja ENSAYO sin datos personales. Verificar orientación, miniatura, tamaño y lectura de la imagen tras sincronizar y reabrir. |
| Selección de fotos | Usar «Agregar fotografías» desde galería/archivos. Se admiten JPEG, PNG y WebP, hasta cinco imágenes de 5 MiB. Comprobar la conversión que realice el selector iOS; si entrega HEIC no admitido, registrar el mensaje y utilizar un formato admitido. |
| Registro completo | Farmacia nueva, producto/sabor, disponibilidad, actividad, observación y foto. Verificar UUID y datos en historial del dueño y mapa de supervisión. |
| Ubicación maestra | Segunda visita a la misma farmacia con otro GPS. Conservar marcador principal; establecimientos próximos permanecen separados. |
| Sin internet | Preparar catálogo y app con conexión; desactivar Wi-Fi/datos; guardar una visita con foto. Estado local pendiente inequívoco, sin afirmar recepción remota. |
| Recarga offline | Recargar con carcasa offline previamente preparada. Conservar UUID, campos y foto. La primera apertura sin haber cargado la app necesita conexión. |
| Cierre/reapertura | Cerrar navegador y app completamente; reabrir y repetir tras reiniciar teléfono. Registrar comportamiento real. La sesión se conserva por pestaña: si pide ingreso, reconectar e ingresar con la misma identidad para recuperar sus pendientes. |
| Reconexión | Recuperar internet con la aplicación abierta. Envío automático, una sola visita por UUID y foto confirmada; verificar servidor, no solo aviso local. No se promete envío con la app cerrada. |
| Respuesta perdida | Interrumpir internet durante envío y volver a intentar. Un único registro; no perder foto pendiente ni duplicar visita recibida. |
| Identidad y contraseña | Pendiente de A invisible e imposible de enviar como B. Cambiar/restablecer contraseña conserva el UUID; sesión anterior rechazada y A conserva sus pendientes tras volver a ingresar. |
| Espacio/almacenamiento | Probar poco espacio, almacenamiento bloqueado y errores de escritura. No mostrar guardado exitoso si falla; campos conservados. No borrar datos de APP MAPEO mientras existan pendientes. |
| Fotos privadas | Dueño y oficina autorizada abren la foto; otro impulsador no obtiene su URL. Una URL ya firmada puede funcionar hasta su vencimiento de 60 segundos. |
| Actualización y suspensión | Sincronizar antes de actualizar. Cerrar todas las ventanas y reabrir con conexión; no borrar pendientes. Probar bloqueo de pantalla, batería baja y suspensión sin prometer trabajo en segundo plano. |

Por caso: pasos, esperado, observado, UUID, precisión cuando corresponda, capturas sin secretos, responsable e incidencia, con estado PENDIENTE / APROBADO / FALLIDO / BLOQUEADO. Las pruebas automatizadas de Chromium y WebKit con viewports móviles son evidencia de motores/emulación, **no Safari iOS ni Chrome Android físicos**.

La aceptación práctica requiere aprobar Android y iPhone reales, resolver fallos, recibir catálogos comerciales aprobados y autorizar expresamente usuarios y ambiente operativos. Este piloto contiene exclusivamente datos ficticios.
