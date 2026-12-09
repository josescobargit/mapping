# APP MAPEO · Demo y acceso local

Frontend local demostrativo para gestión de visitas de campo en Quito y Guayaquil. **DEMO / SIN DATOS REALES.** La demo conserva el esqueleto y navegación de fase 1; el acceso autenticado local de fase 2 funciona en otro modo explícito.

## Ejecutar

Requiere Node **22.12 o superior** y npm. Verificado con Node `26.1.0` y npm `11.13.0`.

```sh
npm ci
npm run dev
```

Abrir la URL que imprime Vite, normalmente `http://127.0.0.1:5173/`. El servidor escucha solo en la interfaz local. En modo demo no hace falta configurar `.env.example`; no se inicia el cliente Supabase.

```sh
npm run build   # TypeScript estricto y bundle en dist/
npm run lint    # ESLint
npm test        # Vitest: rutas, vistas, datos y fechas
npm run preview # servir localmente el bundle generado
```

La instalación requiere acceso al registro npm. La aplicación no consulta servicios externos ni carga fuentes, mapas o imágenes remotas. `package-lock.json` fija las versiones instaladas.

Supabase local funciona por separado mediante **Docker Compose**, basado en la release oficial `self-hosted/v0.8.3`, con imágenes ARM64 fijadas por digest y puertos publicados exclusivamente en `127.0.0.1`. Con Docker operativo: `npm run supabase:start`, `npm run supabase:status`, `npm run supabase:stop` y `npm run supabase:logs -- auth`. La demostración sigue independiente. M01 de identidad/territorio/supervisión y el control de sesión local están aplicados y probados; no hay cuentas predeterminadas ni cuentas de prueba activas. Operación, secretos locales y reversión al entorno CLI conservado: [entorno Compose](docs/fase-2/ENTORNO_COMPOSE.md).

## Acceso autenticado local

La demo continúa en `http://127.0.0.1:5173`. El modo autenticado se inicia con `npm run dev:auth` en `http://127.0.0.1:5174`; no carga registros ficticios ni cambia a demo si falla Auth. Reutiliza el diseño existente y muestra únicamente el inicio autorizado de cada perfil.

**Ingreso con usuario y contraseña** (reemplaza los códigos de un solo uso). No hay registro público: el administrador global crea las cuentas desde **Usuarios** (`#/admin/usuarios`), asigna rol y zonas, cambia contraseñas y activa/desactiva personas. Ahí mismo se crean ciudades y zonas.

Crear el primer administrador (pide la contraseña por teclado, sin mostrarla):

```sh
node supabase/scripts/usuarios.mjs crear-admin USUARIO "Nombre completo"
```

Restablecer la contraseña de cualquier cuenta desde este Mac si alguien queda fuera:

```sh
node supabase/scripts/usuarios.mjs clave USUARIO
```

Internamente cada usuario se guarda en Auth como `usuario@usuarios.mapeo.test` (nunca se envían correos). Requiere `ENABLE_EMAIL_SIGNUP=true` y `DISABLE_SIGNUP=true` en `infra/supabase/.env`, y la migración `20261208120000_password_login_users.sql`. La sesión se conserva en la pestaña y se cierra tras 24 horas sin actividad. Procedimiento histórico por códigos: [acceso local](docs/fase-2/ACCESO_LOCAL.md).

```sh
npm run dev:auth
npm run build:auth
```

La configuración pública local se genera una sola vez con `node supabase/scripts/configure-auth-client.mjs` si `.env.supabase.local` no existe. Los secretos de servidor nunca se incorporan al frontend.

### Impulsadoras en tiempo real

Mientras una impulsadora (personal de campo) tiene la app abierta, su celular envía la ubicación cada 30 s o al moverse 25 m. No ve ningún aviso mientras funciona; solo se le pide el permiso de ubicación cuando hace falta (o se le avisa si está bloqueado o el GPS está apagado). Supervisores y administradores tienen en su inicio un solo **Mapa de operaciones** con dos capas que se pueden apagar: **Impulsadoras** (cada 15 s; verde = en línea ≤2 min, ámbar = hace poco ≤15 min, gris = sin señal) y **Puntos marcados**. Cada supervisor solo ve a las impulsadoras de sus zonas; el admin global ve a todas. Solo se guarda la última posición, no el recorrido (migración `20261208150000_live_positions.sql`).

**La impulsadora solo tiene una pantalla, «Registrar visita»**: farmacia independiente o de cadena (o «otra cadena» escrita), nombre, dirección opcional, productos revisados con disponibilidad (Disponible / Agotado / No comercializa, y proponer otro producto), actividades realizadas, observación (categoría y notas) y hasta 5 fotos privadas. El admin global configura productos, actividades y categorías en «Catálogo de visitas»; las cadenas en «Cadenas». En el mapa, cada punto muestra el detalle de sus últimas 5 visitas con fotos (migraciones `20261209010000_point_visit_details.sql` y `supabase/storage/20261209010500_point_photos.sql`). Es su inicio, sin menú ni barra inferior. **Las impulsadoras marcan los puntos:** en el celular, «Registrar visita» toma su GPS (precisión máxima 100 m). El punto se crea en su zona, aparece al instante en el mapa de operaciones y la impulsadora queda con acceso a él. Cada marca es una visita: si ya hay un punto a menos de 25 m, no se crea otro, se suma la visita a ese lugar y el mapa lo señala en rojo con el número de visitas, más una lista «Lugares con más de una visita» (migraciones `20261208210000_field_mark_point.sql` y `20261208230000_point_visits.sql`). El mapa de operaciones muestra solo impulsadoras en vivo y puntos marcados.

**Marcar entrada/salida exige estar en el local:** si el local tiene coordenadas, la app no deja marcar sin GPS ni a más distancia que su radio (150 m por defecto), aunque se escriba un motivo (migración `20261208190000_block_far_checkins.sql`). Una marcación dentro del radio pero con GPS poco preciso, o una salida fuera de horario, queda «a revisar» con motivo.

Límites del navegador: la ubicación solo funciona con **https** (o localhost) y deja de enviarse si la app se cierra o el teléfono la suspende en segundo plano.

## Qué se puede explorar

- Acceso ilustrativo con tres perfiles, sin contraseña ni sesión real.
- Campo: Mi jornada, Mis visitas, Punto de venta, Registrar actividad y Mi historial.
- Supervisor y administrador: Dashboard, Mapa, Planificación, Locales, Revisiones, Incidencias, Formularios, Catálogos y Usuarios.
- Búsqueda local por nombre, ciudad o zona, fichas de PDV y ventanas horarias.
- Vista previa de los cinco tipos de actividad; sin envío, archivos ni guardado. El texto de prueba se descarta al abandonar la pantalla.
- Indicadores calculados desde tres visitas ficticias. Un reporte en revisión **no** cuenta como aprobado. Estados de visita, actividad e implementación separados y tipados.
- Mapa pendiente, con explicación y locales de referencia. Sin Leaflet, coordenadas ni proveedor de tiles durante esta fase.

### Refinamiento UX/UI de fase 1

Cada perfil tiene ahora un inicio propio: **Resumen operativo** para supervisión, **Mi jornada** con la próxima visita para campo y **Administración** con accesos a datos base. Se conservan las rutas anteriores, incluido `#/admin/dashboard`.

El resumen de supervisión incorpora cumplimiento de visitas, pendientes, ejecuciones parciales y verificaciones. El filtro local de ciudad afecta a ese resumen y a la vista de mapa; las demás secciones conservan su conjunto demostrativo completo. Una instalación solo se cuenta como verificada cuando tiene un reporte aprobado vinculado explícitamente. En esta muestra hay **0 verificadas**.

La navegación de oficina se agrupa por tareas y el personal de campo dispone de accesos inferiores en móvil. No se añadieron dependencias ni operaciones de negocio. Comparación, componentes, 40 pruebas y capturas: [informe de refinamiento](docs/FASE_1_REFINAMIENTO_UX.md).

Ejemplos de rutas: `#/field/jornada`, `#/supervisor/revisiones`, `#/admin/formularios`. Los enlaces, el historial del navegador y la recarga funcionan mediante fragmentos de URL; no requieren reglas de reescritura en el servidor. Una ruta desconocida vuelve al acceso demo.

**Los perfiles y la selección de ejemplos no implementan seguridad.** Cualquiera puede cambiar de perfil o inspeccionar los datos incluidos en el bundle. No introducir información personal, secretos o registros reales.

## Estructura y convenciones

```text
src/
  app/App.tsx                 Acceso demo, navegación y layout responsive
  components/                 Paneles, estados, acciones pendientes
  data/demo.ts                Única fuente de datos ficticios e indicadores
  features/DemoViews.tsx      Vistas ilustrativas conservadas
  features/OverviewPanels.tsx Inicios por perfil
  lib/                        Rutas y presentación de fechas
  types/domain.ts             Tipos de visitas, reportes e implementaciones
  main.tsx                    Entrada React
  styles.css                  Estilos compartidos, móvil/tablet/escritorio
tests/                        Pruebas originales y regresión de métricas/filtros
docs/APP_MAPEO_Codex/          Documentación original conservada
docs/FASE_1_ENTREGA.md         Alcance, decisiones, archivos y resultados
docs/verificacion/            Capturas e informes del inspector visual
docs/verificacion-ux/         Evidencias del refinamiento y galería
```

Interfaz en español, fechas de ejemplo en ISO UTC y visualización con `Intl` en `America/Guayaquil`. Componentes compartidos sin librería visual adicional. Tipografía del sistema para evitar descargas externas. Etiquetas textuales además de color, foco visible, enlace para saltar al contenido, formularios etiquetados y menú adaptable con cierre por Escape.

Los datos están fijados al **23 de octubre de 2026**: no representan la fecha actual ni una operación en tiempo real. El personal de campo ve dos ejemplos de Quito; las vistas de oficina muestran también el ejemplo de Guayaquil. Esta selección visual no sustituye autorización de servidor.

## Límites y siguiente paso

El modo demo no tiene autenticación ni persistencia. El modo local incorpora Auth, permisos y sesión, pero no GPS, cámara, evidencias, revisiones operativas, alertas, exportación o Realtime. M01 ya incorpora tablas, migraciones y RLS de identidad/territorio/supervisión en Supabase local; el modo autenticado consume sólo acceso/sesión y no quedaron identidades de prueba. Los controles de aplicación pendientes siguen deshabilitados. Tampoco se configura todavía instalación PWA, service worker o funcionamiento sin conexión.

M01 está documentado en [M01_IMPLEMENTACION](docs/fase-2/M01_IMPLEMENTACION.md), con comandos de migración local y pruebas. La autenticación local está descrita en [ACCESO_LOCAL](docs/fase-2/ACCESO_LOCAL.md). M02 y recuperación de contraseñas permanecen pendientes. **Requiere una nueva aprobación explícita antes de implementar.** Radios GPS, precisión, retención, identidad visual definitiva y presupuesto permanecen pendientes; no se han inventado valores aprobados.

Documentos de referencia: [README original](docs/APP_MAPEO_Codex/README.md), [prompt de fase 1](docs/APP_MAPEO_Codex/07_PROMPT_FASE_1_CODEX.md) y [plan de entregas](docs/APP_MAPEO_Codex/05_PLAN_DE_ENTREGAS.md).
