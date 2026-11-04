# APP MAPEO · Aceptación funcional RC2

Esta rama conserva el ensayo funcional `20261103-functional-rc2`: administración de perfiles, visitas, reportes, evidencias privadas y cartografía real de Quito y Guayaquil, con operaciones persistidas en Supabase aislado. El commit no publica la aplicación, aplica migraciones cloud ni habilita trabajadores reales.

**Documentación actual:** [alcance, resultados, ejecución y límites de RC2](docs/functional-rc2/README.md). Los secretos, cuentas, fotografías privadas, respaldos y volúmenes del ensayo no se incluyen en Git. Las pruebas físicas y la recuperación externa siguen pendientes.

Las secciones siguientes conservan las instrucciones históricas de la demo y el entorno local anterior; no describen el aprovisionamiento del nuevo banco funcional ni autorizan operar sobre entornos existentes.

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

Primer administrador, códigos de un solo uso y persistencia por pestaña con cierre tras 24 horas de inactividad: [procedimiento de acceso local](docs/fase-2/ACCESO_LOCAL.md). El propietario elige un alias ficticio; no hay usuario, contraseña o código administrativo predeterminado. No se modifica Compose ni se habilita correo/contraseña.

```sh
npm run dev:auth
npm run build:auth
```

La configuración pública local se genera una sola vez con `node supabase/scripts/configure-auth-client.mjs` si `.env.supabase.local` no existe. Los secretos de servidor nunca se incorporan al frontend.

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
