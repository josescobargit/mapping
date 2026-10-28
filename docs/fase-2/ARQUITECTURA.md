# APP MAPEO · Arquitectura propuesta para fase 2

**Estado: PROPUESTO, pendiente de aprobación.** Documento de diseño; no se han creado tablas, instalado paquetes, conectado cuentas ni modificado el frontend. Fecha: 25 de octubre de 2026, `America/Guayaquil`.

Lectura recomendada: este documento → [modelo](MODELO_DATOS.md) → [permisos](MATRIZ_PERMISOS.md) → [autenticación](AUTENTICACION.md) → [plan](PLAN_IMPLEMENTACION.md) → [decisiones](RIESGOS_Y_DECISIONES.md).

## 1. Base confirmada y límite de entrega

Se mantienen React, TypeScript estricto y Vite. Backend seleccionado: Supabase Auth y PostgreSQL con RLS. Storage privado, PostGIS, funciones de negocio y Realtime forman parte de la arquitectura objetivo; no se conectan en esta tarea ni se implementan todos en la fase 2.

La futura fase 2 se limita a identidad, permisos, ámbitos, catálogos base, establecimientos, solicitudes de alta y auditoría. Rutas operativas, asignaciones, GPS, reportes, evidencias, revisión y mapas siguen en las fases del plan original. Diseñar sus dependencias ahora no autoriza su implementación.

Fuentes locales revisadas: documentación original `docs/APP_MAPEO_Codex/README.md` y `01`–`07`, informes de fase 1/refinamiento, `src/`, `tests/`, configuración y dependencias. Ninguna instrucción antigua de ejecución amplía el alcance documental solicitado ahora.

## 2. Inventario y compatibilidad

| Elemento actual | Diagnóstico | Integración futura propuesta |
| --- | --- | --- |
| `src/app/App.tsx` | Acceso por perfiles demo, layout, filtros y navegación por fragmentos | Conservar layout; interponer proveedor de sesión y resolver acceso antes de montar vistas persistentes |
| `src/lib/navigation.ts` | 5 destinos de campo y 9 de oficina; el fragmento incluye un rol | Conservar enlaces; validar el rol desde servidor. Cambiar `#/field/...` por `#/admin/...` no concede permisos |
| `src/features/DemoViews.tsx` | Fichas, búsqueda, formularios y operaciones deshabilitadas | Extraer acceso a datos progresivamente; mantener vistas futuras como demo o pendientes |
| `src/features/OverviewPanels.tsx` | Tres inicios por perfil | Conservar composición; no presentar indicadores ficticios como resultados del entorno persistente |
| `src/components/` | Paneles, estados, indicadores, filas y mapa pendiente reutilizables | Recibir DTO y estados de consulta, sin importar el cliente Supabase |
| `src/types/domain.ts` | Tipos de presentación reducidos; IDs demo y ciudad en texto | Conservar como contratos de UI inicialmente; mapear UUID, relaciones y estados desde tipos de DB separados |
| `src/data/demo.ts` | Fuente ficticia, sin persistencia | Mantener para modo demo y pruebas; prohibir fallback automático cuando falle la DB |
| `src/lib/operations.ts` | Métricas calculadas directamente desde fixtures | Inyectar datos autorizados o sustituir adaptador; los agregados de DB deberán respetar RLS |
| `src/lib/format.ts` | ISO UTC a `America/Guayaquil` | Reutilizar; SQL entrega `timestamptz`, sin reinterpretar como hora local del navegador |
| Pruebas | 32 originales + 8 de regresión, Vitest y render estático | Preservar las 40; añadir pruebas de sesión, adaptadores y permisos reales cuando exista implementación |
| Dependencias | React/React DOM; herramientas Vite, TS, ESLint y Vitest | Añadir solamente `@supabase/supabase-js` tras autorización; sin ORM, nuevo router o gestor global obligatorio |

El campo `Activity.status` actual será una proyección del reporte vigente; `Implementation.status`, de su revisión vigente. La ciudad de `Store` se obtendrá por `store.zone.city`. No se impone la estructura plana de los mocks a las tablas.

## 3. Límites de confianza

```mermaid
flowchart TD
    UI[React existente: vistas y componentes] --> SESSION[Proveedor de sesión y acceso]
    UI --> REPO[Repositorios y adaptadores tipados]
    SESSION --> AUTH[Supabase Auth]
    REPO --> READ[Data API con JWT del usuario]
    READ --> DB[PostgreSQL: GRANT, RLS, restricciones]
    REPO --> RPC[RPC de negocio con JWT del usuario]
    RPC --> DB
    UI --> EDGE[Función administrativa autenticada]
    EDGE --> CHECK[Verificar identidad y permiso actual en DB]
    CHECK --> ADMIN[Auth Admin API: sólo servidor]
    CHECK --> DB
    DB --> AUDIT[Auditoría transaccional]
    FUTURE[Evidencias futuras] --> PRIVATE[Storage privado y autorización por objeto]
    PRIVATE --> DB
```

La navegación protege la experiencia; RLS y las operaciones de servidor protegen los datos. Lecturas ordinarias usarán JWT de usuario. Cambios sensibles tendrán una RPC transaccional que compruebe ámbito, transición, concurrencia y auditoría. Las funciones administrativas son necesarias para Auth Admin, pero no se propone un servidor general nuevo ni acceso privilegiado para todas las consultas.

Esquemas propuestos: `public` para tablas/API de negocio autorizadas y `private` no expuesto para roles, control de acceso, ámbitos, operaciones de identidad y helpers. `auth` y `storage` son administrados por Supabase: no escribir directamente en sus tablas. Las tablas de negocio privadas también tendrán privilegios mínimos y RLS, aunque no estén expuestas. El inventario exacto está en [MODELO_DATOS](MODELO_DATOS.md).

Las claves públicas identifican la aplicación y no reemplazan la autorización. La documentación actual recomienda claves **publishable** en cliente y **secret** en servidor. Se propone actualizar en una implementación aprobada el nombre reservado `VITE_SUPABASE_ANON_KEY` a `VITE_SUPABASE_PUBLISHABLE_KEY`; `.env.example` permanece intacto en esta entrega. Ninguna variable `VITE_*` puede contener credenciales privilegiadas. [Claves de Supabase](https://supabase.com/docs/guides/getting-started/api-keys).

## 4. Organización futura, sin crear archivos ahora

```text
src/
  app/                    App y layouts existentes; guardas de acceso
  features/auth/          AuthProvider, login, recuperación y cuentas
  features/stores/        Consultas y cambios de establecimientos/solicitudes
  data/demo.ts            Muestra actual, exclusivamente modo demo
  data/repositories/      Interfaces; adaptadores demo y Supabase
  lib/supabase/client.ts  Cliente único de navegador, inicialización diferida
  lib/errors.ts           Errores de aplicación en español
  types/domain.ts         Contratos de UI existentes y evolución controlada
  types/database.ts       Tipos generados desde el esquema aprobado
supabase/
  migrations/             Sólo después de aprobar diseño y primer lote SQL
  functions/              Operaciones administrativas de servidor necesarias
tests/                    Pruebas actuales y futuras de integración/RLS
```

No crear carpetas vacías para módulos posteriores. El selector explícito de implementación, por ejemplo `VITE_DATA_MODE=demo|supabase`, será una opción de build validada, no una preferencia editable para saltarse autenticación. El bundle persistente no importará fixtures ni ofrecerá cambio de rol demo. Una demo separada conserva las pruebas y la navegación ilustrativa.

Contratos iniciales propuestos: `AuthService`, `AccessRepository`, `CatalogRepository`, `StoreRepository` y `StoreRequestRepository`. Sus resultados tipados se convertirán a los DTO de los componentes. Las vistas no usarán `.from(...)` o claves de servidor. Los módulos posteriores no obtendrán repositorios persistentes antes de su fase.

## 5. Sesión, carga y errores en React

`AuthProvider` gestionará `initializing`, `signedOut`, `resolvingAccess`, `authorized`, `disabled` y `error`. Una sesión Auth válida no autoriza por sí sola. La autorización exige leer el acceso actual mediante una función de servidor reducida `my_access()`; falta de perfil o error implican denegación, nunca asignar `field` por defecto.

El listener de Auth actualizará estado brevemente; consultas de perfil se harán fuera de su callback, con cancelación y descarte de resultados pertenecientes a otra sesión. Una sola suscripción, limpieza al desmontar y comportamiento probado bajo React StrictMode. Revalidar acceso al volver al primer plano y ante denegaciones del servidor; el almacenamiento por pestaña no garantiza sincronización de cierre entre pestañas. La API documenta los eventos del listener; no se registrarán objetos de sesión en consola. [onAuthStateChange](https://supabase.com/docs/reference/javascript/auth-onauthstatechange).

Cada consulta tendrá estado `idle|loading|success|empty|error`, con skeleton o mensaje dentro del panel, botones bloqueados durante mutaciones, cancelación al salir y paginación desde servidor. No descargar todos los registros para filtrarlos en el navegador. No incorporar una librería de consultas inicialmente: hooks pequeños y servicios bastan para la escala inicial; reevaluar con evidencia de complejidad.

Errores comunes: sesión expirada → limpiar datos y pedir acceso; 403/ámbito denegado → mensaje sin revelar la existencia del registro; conflicto de versión/duplicado → conservar entrada y ofrecer revisión; red/timeout → reintentar lectura; escritura incierta → consultar por clave de idempotencia, sin repetir ciegamente. No confundir fallo de red con desactivación ni conservar una pantalla autorizada usando datos de otro usuario.

No se habilita offline ni se cachean respuestas sensibles en service worker. En modo persistente los indicadores de visitas/reportes todavía no implementados mostrarán «Pendiente de implementar» y no los números ficticios de fase 1. Las métricas cero sólo significarán cero cuando la consulta autorizada realmente haya terminado.

## 6. Entornos y evolución

Primero entorno Supabase **local** separado, datos sintéticos y correo capturado localmente. Esto requerirá autorización futura para CLI/runtime de contenedores. Un proyecto remoto de desarrollo, correo externo y producción son autorizaciones distintas. No reutilizar IDs, credenciales o respaldos reales en desarrollo. No se presupone plan gratuito suficiente ni disponibilidad de controles de sesión de pago.

Fase 2 no provisionará buckets ni suscripciones Realtime. Sus reglas se diseñan ahora para evitar un esquema incompatible. La estrategia de migraciones, rollback y pruebas negativas está en [PLAN_IMPLEMENTACION](PLAN_IMPLEMENTACION.md).

## 7. Qué queda por aprobar

Modelo de organización única, ámbito global/zonal de administradores, relaciones supervisor–trabajador/local, primera cuenta administrativa, flujo de invitación/recuperación, almacenamiento y duración de sesión, entorno local y tratamiento de ubicaciones sin validar. Véanse las decisiones D01–D12 en [RIESGOS_Y_DECISIONES](RIESGOS_Y_DECISIONES.md). Nada de lo propuesto se considera configurado por estar documentado.
