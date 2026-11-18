# Archivos y límites del cambio

La comparación correcta es contra los hashes de `.local/visual-refresh-20261110/source-baseline.json`: la rama base ya tenía trabajo sin commit. El diff contra HEAD incluye fases anteriores que se copiaron intactas; no se atribuyen a este rediseño.

| Área | Archivos | Cambio |
|---|---|---|
| Centro administrativo | `src/features/commercial-office/OperationsWorkspace.tsx` | Vistas de navegación, acciones existentes, identificadores de disparador y regreso accesible con contexto/foco. No modifica cargadores, fechas ni DTO. |
| Navegación y marca | `OfficeNavigation.tsx`, `OfficeIcon.tsx` | Sidebar, menú nativo, destinos móviles y SVG geométricos de una familia. |
| Sistema visual | `visual-refresh.css` | Tokens de color, espacios, radios, sombras, tipografía, estado y transición; responsive y reducción de movimiento, solo oficina. |
| Mapa | `NationalMap.tsx` | Clase de selección de punto/agrupación, metadata visual y activación con Enter/Espacio. Sin cambiar consultas, datos o agrupación de servidor. |
| Detalle | `PharmacyDetail.tsx` | Etiqueta de regreso por contexto y foco inicial que respeta la interacción durante carga; resto de datos y foto sin cambios. |
| Origen local autorizado | `src/features/auth/environment.ts`, `tests/environment.test.tsx` | Exactamente loopback 5251, con misma exigencia de allowlist y mismo origen; regresión de aceptación/rechazo. |
| Herramientas | `tools/visual-lab/`, `eslint.config.js` | VM/servicios/cuentas nuevos, fixture sintético, capturas, pruebas y exportación segura; globals Node limitados a herramientas. |
| Prevención cloud | `tools/cloud/prepare.mjs`, `migrations.mjs`, `secrets.mjs` | Rechazan también la nueva ruta aislada. No se ejecutan llamadas ni mutaciones Cloud. |
| Documentación | `docs/app-mapeo-2/visual-refresh/`, `DESIGN.md`, `.impeccable/design.json`, surface brief y dirección Taste local | Auditoría, contrato, sistema implementado, evidencias, comparación y recuperación. |

Sin modificación respecto de la base: dependencias/package-lock; formularios y captura de campo; GPS y ubicación maestra; IndexedDB y sincronización; controlador y cliente Auth; backend y Worker; repositorios, modelos y cálculos comerciales; todas las migraciones y políticas RLS/Storage. La comprobación automática conserva los hashes y verifica los siete worktrees anteriores.

No se creó commit ni se hizo push o despliegue. Para volver al estado anterior basta usar el laboratorio de la base, preservado en 5241; el piloto público no se reemplazó.
