# M07 · Lista de validación en Android físico

**Todas las pruebas físicas permanecen pendientes.** Chrome con emulación, IDB real en Mac y fallos simulados no equivalen a un teléfono Android. No se abrió red LAN/internet ni se configuró un teléfono.

## Condición previa de acceso

`127.0.0.1` en el teléfono apunta al propio teléfono, no al Mac. Antes de un piloto físico debe autorizarse un mecanismo de conexión de prueba seguro para frontend y Supabase que conserve las restricciones; no abrir 0.0.0.0, cambiar firewall, deshabilitar seguridad del navegador o instalar certificados por iniciativa del agente. Definir acceso HTTPS/seguro compatible, dispositivo de prueba y responsable. Hasta entonces **no hay autorización para ejecutar piloto físico**.

Usar únicamente identidades, PDV, ubicaciones y archivos ficticios autorizados; registrar modelo Android, versión de sistema/Chrome, modo navegador/PWA, origen/versión de app y ejecutor. No usar cuentas personales ni información comercial. Instalar sólo si se autoriza la prueba y el navegador lo permite.

| Caso físico | Acción y resultado esperado | Estado |
| --- | --- | --- |
| Arranque y primera copia | Ingresar online, preparar jornadas; copia propia, fecha y shell activo. | Pendiente |
| Nueva instalación sin copia | Abrir sin red; pide conexión, no inventa trabajo/login. | Pendiente |
| GNSS sin datos | Captura puntual con permiso; precisión/hora declaradas visibles, nunca seguimiento. | Pendiente |
| GPS denegado / timeout | Mensaje claro y opción explícita sin GPS; motivo conservado. | Pendiente |
| GPS fuera de radio / baja precisión | Sin certificación local; servidor valida y conserva excepción no verificada. | Pendiente |
| Cambio del reloj | Dato no oficial, diferencia visible; retroceso/copia vencida bloquea local sin borrar borrador. | Pendiente |
| Formularios y cantidades | Guardar datos y reiniciar vista; conserva versión y contenido. Campo obligatorio faltante impide confirmación de servidor. | Pendiente |
| Llegada/salida desconectadas | Sólo preparadas; la visita no figura finalizada antes de recibo real. | Pendiente |
| Modo avión y retorno | No envía solo. Verificación/sincronización explícita, sin duplicar. | Pendiente |
| Pérdida de red durante envío | Confirmación desconocida conserva operación/UUID y reintenta con seguridad. | Pendiente |
| Suspensión y pantalla bloqueada | Volver con batería/ahorro de energía; borrador guardado persiste; no sincroniza en segundo plano. | Pendiente |
| Cierre forzado del navegador/app | Recuperación tras reapertura; si perdió sesión, reingreso online de la misma cuenta recupera borradores conservados. | Pendiente |
| 24 horas de inactividad | Sin confirmaciones de servidor ni apertura de copia con lease vencida; requiere verificar sesión. | Pendiente |
| Revocación durante desconexión | Servidor rechaza; conserva borrador para resolución, no amplía territorio/equipo/ventana. | Pendiente |
| Reprogramación/formulario nuevo | Conflicto visible; no remapea datos ni sobrescribe automáticamente. | Pendiente |
| Visita excepcional | Contexto temporal sólo en vigencia; sincronización fuera de vigencia exige resolución. | Pendiente |
| Cambio de cuenta / dispositivo compartido | No muestra ni envía datos del anterior; salida sella copia; borrado explícito local comprobado. | Pendiente |
| Dos pestañas / repetición de toque | Mismo UUID no duplica visita, actividad, incidencia, revisión o recibo. | Pendiente |
| Espacio insuficiente / cuota | Error visible; no dice guardado/confirmado. No cerrar cambios sin guardar. | Pendiente |
| Borrado de datos del navegador | Advierte pérdida de copia; recibos sólo recuperan confirmaciones, no borradores no recibidos. | Pendiente |
| Cámara M04/M05 online | Permiso, normalización, reserva privada y confirmación existentes sin regresión. | Pendiente |
| Cámara/carga al perder red | No se añade a la cola offline. Resolver reserva/carga sólo con conexión; no declarar evidencia lista. | Pendiente |
| Firmas/anexos | No disponibles como nuevos registros offline; no se exponen públicamente. | Pendiente |
| Recorrido integral | Planificar → preparar → ejecutar borrador → sincronizar → revisar M05 → indicadores M06. Distinguir parcial/verificada/aprobada/GPS. | Pendiente |
| Actualización de PWA | Guardar/sincronizar antes de actualizar; verificar coexistencia de shell y borradores, sin vaciado automático de IDB. | Pendiente |
| Limpieza de laboratorio | Sin cuentas/sesiones/recibos/objetos ficticios restantes y sin almacenamiento local del perfil de prueba. | Pendiente |

## Registro mínimo y decisión de piloto

Para cada caso: fecha, versión/origen, pasos, resultado, evidencia sin datos personales y responsable; usar «aprobado», «falló» o «no ejecutado», nunca inferir aprobación de una emulación. Cualquier pérdida silenciosa, confirmación sin sesión, duplicación, acceso cruzado o GPS offline verificado automáticamente bloquea el piloto. Corregir y repetir el caso afectado y las regresiones pertinentes antes de autorizarlo.
