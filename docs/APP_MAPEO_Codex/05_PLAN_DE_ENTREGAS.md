# 05 — Roadmap y criterios de aceptación

## Estrategia general

Desarrollo incremental en ramas o commits pequeños. Ninguna entrega se considera lista por tener pantallas estáticas. Cada módulo debe incluir permisos, validaciones y casos de prueba apropiados. No desarrollar todos los módulos en un solo pedido a Codex.

### Fase 0 — Preparación y revisión

- Leer la documentación; identificar contradicciones, dependencias, riesgos y supuestos.
- Comprobar herramientas en entorno local, sin instalar ni contratar sin consentimiento.
- Definir backlog en tareas verificables.

**Aceptación:** resumen de comprensión, lista de incógnitas no bloqueantes y plan por fases.

### Fase 1 — Esqueleto y diseño de navegación

- Proyecto React + TS + Vite con lint y scripts, README técnico y `.env.example`.
- Navegación para campo, supervisor y admin con mocks, componentes compartidos y diseño responsive.
- Vistas placeholders útiles para login, jornada, locales, visitas, mapa, revisiones y formularios.
- No conectar datos reales ni declarar seguridad implementada.

**Aceptación:** app inicia localmente, build y lint pasan, roles ilustrativos solo para demo, navegación comprobable en móvil y escritorio. NO implica autenticación real.

### Fase 2 — Base de datos y autenticación real

- Migraciones de catálogos, perfiles, zonas, establecimientos y solicitudes de PDV.
- Supabase Auth, RLS probada, datos de prueba, acceso por rol y zona.
- CRUD PDV, solicitud de alta con aprobación, protección frente a duplicados.

**Aceptación:** pruebas verifican acceso permitido/prohibido; sesión expirada se maneja correctamente.

### Fase 3 — Rutas, asignaciones y visitas

- Rutas recurrentes y diarias, asignación exclusiva del supervisor, extraordinarias con autorización previa y ventanas horarias.
- Check-in/out con lectura GPS y validación backend, precisión y eventos auditables; flujo de excepción.

**Aceptación:** pruebas para GPS fuera de radio, permisos de ubicación, excepciones y reprogramación.

### Fase 4 — Actividades, productos y evidencias

- Formularios de cinco tipos, productos del catálogo, cantidades planificado vs ejecutado, faltantes.
- Fotos antes/después por implementación; almacenamiento privado, enlaces seguros, validación al enviar.
- Implementación persistente separada de visita; historial.

**Aceptación:** no enviar implementación incompleta sin ambas fotos; parcial con justificación; fotos accesibles solo a autorizados.

### Fase 5 — Revisión e incidencias

- Cola obligatoria de revisión de TODOS los reportes; aprobar u observar con auditoría, no autoaprobar.
- Alertas, incidencias y acciones correctivas asignadas por supervisor/admin; plazos por prioridad; cierre verificado.

**Aceptación:** no se cuenta como aprobado un reporte enviado; cierre exige verificación.

### Fase 6 — Formularios configurables, mapa y reportes

- Editor de formularios administrativo con versiones, preview y validaciones backend.
- Dashboard con mapa, capas, filtros y métricas confirmadas, exportar CSV/XLSX.
- Realtime de eventos guardados; indicar último evento, no posición viva.

**Aceptación:** formularios históricos son reproducibles; filtros compuestos; ningún dato de otra zona se filtra indebidamente.

### Fase 7 — Piloto y decisión de despliegue

- Pruebas de campo autorizadas en Android real, incluyendo interior y conectividad variable.
- Revisión de presupuesto, backups, políticas de retención y acceso, procedimiento de soporte y formación.

**Aceptación:** firma de validación operativa y de privacidad antes de uso con datos personales reales.

## Definición de terminado por fase

- Código revisable y organizado; comandos exactos para ejecutar; tests/lint/build ejecutados o limitaciones explicadas.
- Documentación de variables de entorno sin secretos, migraciones y supuestos.
- Ningún bypass de autorización o 'mock' presentado como comportamiento productivo.
- Un resumen de archivos cambiados y siguientes pasos; detenerse al finalizar la fase solicitada.
