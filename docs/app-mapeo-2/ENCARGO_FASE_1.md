# Prompt para Codex — APP MAPEO 2.0 / Fase 1

Actúa como ingeniero full-stack senior y auditor de seguridad de React/TypeScript, Supabase/PostgreSQL/RLS y PWA.

Estamos transformando el repositorio actual `josescobargit/mapping` en **APP MAPEO 2.0**, una aplicación sencilla para mapear farmacias de Ecuador mediante visitas físicas de impulsadores. **Lee íntegramente el archivo adjunto `APP_MAPEO_2_0_REQUISITOS_MVP.md`**. Es la fuente de requisitos confirmados y prevalece sobre pantallas, reglas y documentación de RC2 cuando sean incompatibles. No inventes requisitos; ante un dato funcional no definido, registra el pendiente y evita expandir alcance.

## Contexto técnico verificado

Rama remota de origen: `codex/app-mapeo-functional-rc2`, commit `1e208e7e4fb5e273274bb129d126c92a5a95ce55`. React 19, TypeScript, Vite 8, Supabase, Leaflet, Vitest. Hay módulos `src/features/stores`, `execution`, `dashboard`, `auth`, `offline`; `supabase/migrations`, pruebas y ensayos aislados. RC2 está centrada en asignaciones, territorios y aprobación de reportes; **eso no debe imponerse sobre el nuevo flujo simple**, pero tampoco se deben destruir funciones/datos de RC2.

## Reglas estrictas de trabajo

1. Trabaja solo en **una rama local nueva** basada en la rama RC2 remota (o el worktree nuevo que ya esté preparado); no cambies la rama RC2 ni ambientes existentes. Comprueba `git status`, rama y HEAD antes de modificar archivos. Si hay cambios locales de otra tarea, no los sobrescribas.
2. **No hagas deploy, push, commits, migraciones contra cloud ni operaciones destructivas**. No crees usuarios reales ni toques datos de clientes. Usa únicamente pruebas/entornos aislados y autorizados.
3. Lee README de RC2, arquitectura, contratos, migraciones RLS, tests existentes y rutas. Ejecuta `npm ci` solo si hace falta, luego `npm run build`, `npm run lint`, `npm test` para establecer línea base; deja constancia exacta de los resultados.
4. Implementa **solo Fase 1: flujo funcional mínimo de impulsador**, evitando refactorizar todo el sistema. Reutiliza código que realmente sirva. Preserva las funciones existentes tras rutas separadas o mecanismo reversible mientras se comprueba la migración.
5. No confundas: **la farmacia tiene un marcador principal estable** y **cada visita tiene sus propias coordenadas GPS**. El impulsador no ve mapas ni mueve el marcador principal. Todas las futuras visitas pueden registrar GPS nuevo sin reubicar la farmacia. No bloquear por cercanía entre farmacias ni fusionar automáticamente.
6. Toda nueva autorización debe funcionar en backend/RLS; los controles visuales por sí solos no son seguridad. Mantén fotografías privadas. Usa idempotencia para guardar visitas y una trazabilidad mínima de cambios.

## Entrega de Fase 1 (implementación real, no solo plan)

- Diseña el **modelo aditivo** para farmacia/visita simplificada, productos/sabores, revisión de disponibilidad, actividades y observación única. Antes de programar, escribe brevemente el mapeo con el esquema RC2 y los riesgos de migración. No borres ni sobreescribas tablas existentes. Si una migración real de RC2 exige decisiones adicionales, implementa un módulo aislado nuevo y deja bloqueado lo que no pueda validarse con seguridad.
- Construye una **nueva pantalla móvil de impulsador** con tres pasos: (1) buscar farmacia por nombre con ciudad/dirección o registrar nueva; GPS con botón «Obtener ubicación» y confirmación, sin mostrar mapa; (2) registrar únicamente productos/sabores revisados como Disponible/Agotado/No comercializa; (3) seleccionar múltiples actividades, una categoría de observación con texto libre opcional y fotografías opcionales. Permite regresar entre pasos sin borrar datos.
- Valida **GPS obligatorio** para completar visita; si precisión `>50 m`, advierte y ofrece reintentar o confirmar. Sin lectura GPS válida no finaliza visita. Almacena timestamp de captura y precisión, preservando diferencia entre tiempo local y sincronización cuando aplique.
- Valida **al menos un producto revisado O una actividad**. No inventes observaciones, productos o estados de productos no inspeccionados. Si el producto/sabor no existe, admite propuesta «Otro», pero no la agrega automáticamente al catálogo maestro.
- Al guardar, genera **visita independiente e identificada**, incluso para visitas repetidas al mismo establecimiento en el mismo día. La nueva visita no modifica la ubicación de la farmacia; no espera aprobación supervisorial. Presenta confirmación real solo tras confirmación del backend, o un estado local «Pendiente de enviar» si hay desconexión.
- Reutiliza la autenticación actual temporalmente **solo para pruebas aisladas**, sin afirmar que la decisión final de nombre de usuario + contraseña ya está implementada. Documenta la migración posterior de Auth. No rompas el acceso existente.
- Si no hay base Supabase de prueba disponible, **no simules persistencia real ni afirmes que existe**. Implementa componentes, contratos, migraciones propuestas y pruebas automatizadas; identifica claramente cualquier validación de integración pendiente.
- Agrega pruebas unitarias/de integración razonables: sin GPS, precisión 51m, precisión 50m, duplicados cercanos independientes, múltiples visitas de una farmacia, no sobrescribir GPS maestro, reglas de producto o actividad, no modificar producto no revisado, bloqueo acceso de campo a mapas/datos privados.

## Al finalizar

Entrega un informe conciso y verificable: arquitectura y decisiones aplicadas, archivos modificados, migraciones creadas, rutas nuevas, capturas si el entorno realmente lo permite, pruebas ejecutadas y resultados, problemas pendientes, cómo ejecutar localmente y **qué parte está realmente funcionando**. No declares «listo para campo» sin pruebas GPS/cámara en teléfonos reales y aceptación del entorno. No hagas commits ni pushes. Detente al terminar Fase 1, para revisión antes de continuar al mapa nacional y dashboard.
