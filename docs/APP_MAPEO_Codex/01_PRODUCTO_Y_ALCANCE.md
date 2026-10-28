# 01 — Producto y alcance

## Objetivo

Proporcionar información trazable y útil para decidir: qué punto de venta se visitó, qué se planificó, qué se ejecutó, qué falta y qué fue verificado por supervisión. Mantener por separado presencia registrada, trabajo reportado y trabajo aprobado.

## Perfiles

- **Personal de campo:** mercaderistas e impulsadoras. Consultan únicamente sus asignaciones y registran sus visitas, evidencias e incidencias; pueden solicitar el alta de un punto de venta y visitas extraordinarias.
- **Supervisor:** planifica y modifica visitas de su ámbito autorizado; revisa **todos** los reportes, decide sobre excepciones y acciones correctivas, aprueba cierres.
- **Administrador:** gestiona usuarios, permisos, catálogos, establecimientos, plantillas de formulario, reglas y visibilidad global autorizada.

## Requisitos confirmados

- Cobertura inicial: Quito y Guayaquil; establecimientos ilimitados conceptualmente, sin volumen confirmado.
- Dispositivos de campo: Android personales y corporativos; diseño móvil primero.
- El supervisor o administrador crea y modifica asignaciones. Visitas extraordinarias requieren autorización previa.
- Rutas recurrentes y diarias, con ventanas horarias (no hora exacta obligatoria).
- Check-in GPS dentro de radio permitido. Check-out requiere GPS y formulario completo. Si GPS falla, excepción justificada revisada por supervisor.
- La ubicación se registra en eventos de visita; **no** seguimiento continuo de personas.
- Actividades: implementación, reposición, auditoría de PDV, impulsación y supervisión.
- Modelo mixto de implementación: asignada previamente o registrada por personal de campo bajo el contexto y permisos autorizados.
- Implementación parcial permitida con explicación de faltantes. Fotografías **antes y después por implementación** obligatorias.
- Productos desde catálogo. Nombre o firma del responsable del establecimiento según actividad, justificando ausencia.
- Formularios configurables por administrador, versionados; cambios no alteran reportes previos.
- Todos los reportes requieren revisión del supervisor. La visita finalizada NO implica trabajo aprobado.
- Alertas automáticas, acción correctiva decidida y asignada por supervisor/administrador, plazo según prioridad y tipo; cierre verificado por supervisor.
- Dashboard inicial: indicadores + mapa, capas de implementaciones, visitas e incidencias.
- Filtros: ciudad/zona, cadena/establecimiento, marca/producto, tipo de actividad, trabajador/supervisor, estado y período.
- Alertas: visitas no realizadas, implementaciones parciales, incidencias abiertas, reportes pendientes, excepciones GPS, implementaciones atrasadas.
- Exportar historial y resultados a Excel/CSV.

## Fuera del MVP / posterior

- Rastreo GPS continuo, en segundo plano o fuera de jornada.
- Optimización automática de rutas, recomendaciones de IA y predicciones.
- Modo sin conexión plenamente funcional: **deseable para fase futura**, no prometerlo en MVP.
- App Android nativa; primero PWA en HTTPS y validación con dispositivos reales.
- Integración con datos reales de una empresa o Google Drive, pendiente de acuerdos y permisos.

## Pendiente de validar

- Presupuesto y gastos operativos autorizados.
- Valores de radio GPS, precisión admisible y política de excepciones (realizar piloto en interiores).
- Política de conservación de fotografías/ubicación, privacidad, notificaciones y escalamiento.
- Identidad visual final, marcas/cadenas reales, códigos del catálogo y volumen de fotografías.
- Quién supervisa a cada supervisor y reglas de delegación en ausencia.

## Principios

Seguridad y privacidad por diseño; registros auditables; evitar falsos positivos de fraude; no concluir presencia física solo por lectura GPS; evitar duplicados; accesibilidad básica; simplicidad para trabajo de campo; separación entre estados de visita, actividad e implementación.
