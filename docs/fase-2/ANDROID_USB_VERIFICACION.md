# APP MAPEO · Preparación y estado de prueba Android por USB

Fecha: **28-10-2026**, comprobaciones aproximadamente 22:36 UTC. Versión: `app-mapeo-preandroid-tecnico-v0.2.0`, commit `35ebd0b00198323b90586d1e5fc18b9be6088408`.

**Resultado: preparación diagnóstica completada; ejecución física bloqueada por falta de ADB disponible y ausencia de un Android autorizado identificable. Ningún caso físico se considera aprobado ni fallido: todos están no ejecutados.** No se instaló herramienta, se configuró teléfono, se creó mapeo USB ni se inició el piloto.

## 1. Dispositivo y comprobaciones iniciales

| Dato / comprobación | Resultado real |
| --- | --- |
| Modelo del teléfono | No disponible: ningún Android identificado para este ensayo. |
| Versión Android | No consultada; falta conexión ADB autorizada. |
| Versión Chrome | No consultada en teléfono. |
| Modo navegador / PWA | No iniciado en teléfono. |
| ADB en PATH | `command -v adb` no encontró ejecutable. |
| Rutas habituales | No encontrado en `/opt/homebrew/bin/adb`, `/usr/local/bin/adb`, `~/Library/Android/sdk/platform-tools/adb`, `~/Android/Sdk/platform-tools/adb` ni las ubicaciones adicionales conocidas revisadas bajo SDK/Android Studio. Esto no prueba ausencia de un binario en otra ruta. |
| Inventario USB macOS | `ioreg` y `system_profiler SPUSBDataType` se pudieron leer fuera de la limitación inicial del sandbox; no enumeraron dispositivos USB con los campos consultados ni indicadores de nombre Android. No equivale a certificar que físicamente no hay un teléfono conectado. |
| `adb devices`, estado `device` / `unauthorized` / `offline` | No ejecutado: no hay ADB disponible. No se puede confirmar autorización RSA ni depuración USB. |
| Servidor ADB | No se observó escucha TCP 5037 con `lsof`; no se inició uno. |
| Frontend existente | HTTP **200** en `http://127.0.0.1:5174/`; servidor de desarrollo autenticado. |
| Build autenticado | Existen `dist-auth/index.html`, `sw.js` y `manifest.webmanifest`. No se recompiló ni se arrancó preview para un teléfono inexistente/no autorizado. |
| Preview PWA en 5175 | No estaba escuchando; queda pendiente para el ensayo físico. |
| API / Auth local | `/auth/v1/health` y `/auth/v1/settings`: HTTP **200** con clave pública en memoria, sin crear sesión ni imprimir clave. La consulta inicial sin clave no fue suficiente por la protección del gateway; no era evidencia de servicio caído. |
| Supabase | Ocho servicios saludables. Docker publica únicamente `127.0.0.1:54321`, `:54322`, `:54323`, `:54324`; `lsof` confirmó esas escuchas loopback. |

No se registraron números de serie, IMEI, cuentas de Google, nombres personales de dispositivos, claves ni capturas de pantalla del teléfono.

## 2. Compatibilidad revisada, sin simular una validación física

**Confirmado en código:** `src/features/auth/client.ts:browserAuthPort` exige API `http://127.0.0.1:54321`. El acceso USB deberá conservar ese origen en el teléfono; usar la IP LAN del Mac no satisface el contrato actual. Frontend y API son dos destinos que necesitan conectividad propia.

**Confirmado en código:** `src/features/offline/pwa.ts` registra SW sólo en build de producción con modo `supabase`. El frontend dev 5174 disponible **no valida recarga offline/PWA**. El ensayo usará el build autenticado servido por `npm run preview:auth` en loopback 5175, una vez resueltos los requisitos. El manifest/SW existentes no demuestran instalación correcta en Android.

**Compatibilidad documental:** los orígenes loopback pueden ser contextos potencialmente confiables; se debe verificar `window.isSecureContext` realmente en Chrome Android antes de GPS/SW. No hace falta aceptar certificados inseguros como atajo ni cambiar flags de Chrome. GPS, permisos, disponibilidad y precisión siguen pendientes. [Contextos seguros y loopback (MDN)](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts).

La redirección de puertos puede transportar el acceso al servidor del Mac por USB; no depende de Wi-Fi. Por ello **activar modo avión no demuestra por sí solo que la API esté inaccesible si el túnel USB sigue activo**. El futuro ensayo debe controlar la caída de red del contexto de prueba y comprobar qué solicitudes fallaron. [Acceso a servidores locales por USB (Chrome)](https://developer.chrome.com/docs/devtools/remote-debugging/local-server).

No se comprobó en teléfono: CORS, contexto seguro efectivo, GPS, apertura de cámara, gestos de firma, almacenamiento, permisos, instalación, suspensión, reinicio ni ciclo de actualización de SW. No se reutilizan las pruebas emuladas anteriores como evidencia física.

## 3. Acceso USB previsto y límites de datos

**Mapeos creados: ninguno. Puertos USB redirigidos: ninguno.** No se modificaron mapeos ajenos ni ajustes de depuración inalámbrica.

Cuando ADB esté disponible y el titular haya conectado/desbloqueado el Android y autorizado la depuración USB, la secuencia de comprobación será:

```sh
# NO ejecutado en esta entrega. SERIAL es un marcador, no un identificador registrado.
adb version
adb devices -l
adb -s SERIAL get-state
adb -s SERIAL reverse --list
```

Seleccionar explícitamente un único equipo con transporte USB; detenerse ante `unauthorized`/`offline`, múltiples equipos sin selección o cualquier necesidad de cambiar ajustes sin autorización. No ejecutar `adb tcpip`, `connect`, `pair`, `-a` ni habilitar depuración inalámbrica.

Para una comprobación **sólo de acceso/lectura** de los servicios locales actuales, los únicos mapeos previstos son:

```sh
# Sólo después de comprobar que estos mapeos no existen; --no-rebind evita sobrescribirlos.
adb -s SERIAL reverse --no-rebind tcp:5175 tcp:5175
adb -s SERIAL reverse --no-rebind tcp:54321 tcp:54321
```

Abrir `http://127.0.0.1:5175/` en Chrome del teléfono; comprobar origen, contexto seguro y respuesta de API sin exponer claves en capturas. No redirigir PostgreSQL 54322, Studio 54323, correo 54324 u otros servicios. La sintaxis y retirada selectiva se contrastaron con el [manual oficial ADB](https://android.googlesource.com/platform/packages/modules/adb/+/refs/heads/main/docs/user/adb.1.md).

**Antes del recorrido mutador completo hay que seleccionar el backend del ensayo.** No se prepararon usuarios ni visitas en la instancia principal. Las recuperaciones actuales permiten datos ficticios aislados, pero no publican un puerto de host para conectar ADB directamente. No basta asumir que `54321` del Mac corresponde a una copia: actualmente corresponde al principal. Se debe acordar una ruta temporal compatible hacia una API de ensayo aislada, manteniendo intactos Compose/volúmenes/secretos y loopback; no se improvisó un proxy ni se reconfiguró infraestructura en esta entrega. El puerto del teléfono debe seguir siendo 54321, aunque un acceso aislado futuro pueda requerir otro puerto local de destino expresamente aprobado. No realizar altas/check-in/cargas contra el principal para eludir esta decisión.

Sólo se retirarán los mapeos **creados por ese ensayo**, comprobando su correspondencia con el inventario inicial:

```sh
adb -s SERIAL reverse --remove tcp:5175
adb -s SERIAL reverse --remove tcp:54321
adb -s SERIAL reverse --list
```

No usar `--remove-all` ni matar un servidor ADB preexistente. En esta entrega no hubo mapeos que retirar.

## 4. Registro de los casos físicos M07

Se conserva la lista original [M07_ANDROID_PILOTO.md](M07_ANDROID_PILOTO.md), sin marcarla como completada. La autorización actual permite preparar el ensayo USB, pero no elimina la condición de disponer de dispositivo, herramientas y permisos del titular.

| Caso físico | Estado en esta entrega |
| --- | --- |
| Arranque, código ficticio y primera copia autorizada | **No ejecutado** |
| Instalación nueva sin copia / acceso inicial sin red | **No ejecutado** |
| GNSS puntual sin datos, precisión y permisos | **No ejecutado** |
| GPS denegado / timeout | **No ejecutado** |
| GPS fuera de radio / baja precisión | **No ejecutado** |
| Cambio de reloj y diferencia de tiempos | **No ejecutado** |
| Formularios y cantidades / guardado y reapertura | **No ejecutado** |
| Llegada/salida desconectadas, sin finalización falsa | **No ejecutado** |
| Modo avión / caída real controlada y reconexión | **No ejecutado** |
| Pérdida de respuesta durante envío / UUID sin duplicación | **No ejecutado** |
| Suspensión, bloqueo de pantalla y ahorro de batería | **No ejecutado** |
| Cierre forzado y reapertura / reingreso si perdió sesión | **No ejecutado** |
| 24 horas de inactividad | **No ejecutado** |
| Revocación durante desconexión | **No ejecutado** |
| Reprogramación / cambio de formulario / conflicto | **No ejecutado** |
| Visita excepcional y vencimiento de autorización | **No ejecutado** |
| Cambio de cuenta y aislamiento de borradores | **No ejecutado** |
| Dos pestañas / toque repetido | **No ejecutado** |
| Espacio insuficiente / cuota IndexedDB | **No ejecutado** |
| Borrado del almacenamiento y advertencia de pérdida | **No ejecutado** |
| Cámara M04/M05, normalización y carga privada online | **No ejecutado** |
| Carga de imagen interrumpida / reserva pendiente | **No ejecutado** |
| Firma y anexos / restricciones offline | **No ejecutado** |
| Recorrido planificación → check-in → actividad → check-out → revisión → indicadores | **No ejecutado** |
| Instalación/actualización PWA, SW e IndexedDB tras reinicio | **No ejecutado** |
| Logout, limpieza y retirada efectiva de mapeos en teléfono | **No ejecutado** |

No hay casos físicos fallidos; hay una **precondición bloqueada**, que no se debe confundir con un defecto demostrado de APP MAPEO. Tampoco hay casos físicos aprobados.

## 5. Problemas, gravedad y requisitos para continuar

| Hallazgo | Gravedad para este ensayo | Qué falta |
| --- | --- | --- |
| ADB no localizado en PATH/rutas conocidas | **Bloqueante** | Indicar una instalación existente utilizable o autorizar expresamente instalar Android SDK Platform-Tools. No se descargó/instaló nada. ADB forma parte de ese paquete según [Android Developers](https://developer.android.com/tools/adb). |
| Ningún Android autorizado verificable | **Bloqueante** | Conectar teléfono con cable de datos; titular confirma modelo/Android y autoriza depuración USB/RSA cuando corresponda. No se cambiaron esos ajustes por el agente. |
| Preview PWA aún sin iniciar | **Precondición pendiente** | Servir el build autenticado en loopback cuando exista dispositivo listo. El dev 5174 no acredita M07 PWA. |
| Backend aislado y datos ficticios para el flujo completo | **Bloqueante para operaciones mutadoras** | Elegir destino y acceso USB compatible sin fixtures/datos de ensayo en el principal; no alterar Compose/secretos ni borrar historia para limpiar. |
| Ubicación real / capturas personales | **Autorización previa necesaria** | Aprobar captura GPS puntual si revela ubicación del titular; registrar sólo precisión/resultado sin coordenadas personales. Fotografiar únicamente un patrón/hoja de prueba sin personas, domicilio o información comercial; firma ficticia «PRUEBA», no firma personal. |

Permisos del navegador, cambios de conectividad/reloj e instalación de PWA no se deben imponer con ADB/appops/settings. El titular debe autorizar las acciones necesarias; no instalar certificados ni deshabilitar protecciones. La compatibilidad documental de loopback no garantiza una implementación concreta del teléfono.

## 6. Evidencias, preservación y limpieza

Evidencias generadas: diagnósticos de disponibilidad del Mac, HTTP local, inventario USB resumido y conteos SQL. No hay capturas, GPS, imágenes, firmas, códigos o logs de dispositivo. No se guardaron identificadores personales del teléfono ni valores de claves.

Conteos de sólo lectura en el principal al inspeccionar:

| Tabla | Filas |
| --- | ---: |
| `auth.users` | 0 |
| `auth.sessions` | 0 |
| `private.browser_sessions` | 0 |
| `public.profiles` | 0 |
| `public.stores` | 0 |
| `public.visits` | 0 |
| `public.evidence` | 0 |
| `storage.objects` | 0 |
| `private.operator_operations` | 0 |

No se crearon cuentas, sesiones, PDV, visitas ni evidencias del ensayo en el principal; por tanto no se ejecutó limpieza destructiva. No se crearon recuperaciones, mapeos ADB o procesos nuevos de frontend. Los servicios previos permanecen en ejecución; no se detuvieron procesos ajenos. No se modificaron código, migraciones, dependencias, Compose, secretos, firewall, respaldos, volúmenes o etiquetas Git. Se añade únicamente este informe, sin commit nuevo.

**Conclusión:** todavía no existe validación Android física. Para retomar, resolver ADB y teléfono autorizado, acordar backend aislado y permisos de captura, y ejecutar los casos con evidencia real saneada. No se inicia un piloto ni acceso por internet como consecuencia de este diagnóstico.
