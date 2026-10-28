# APP MAPEO · Riesgos, recomendaciones y aprobación

> **Decisiones de acceso local confirmadas:** mantener Compose/secretos intactos, ingreso mediante códigos de un solo uso generados en el Mac; persistencia por pestaña y 24h de inactividad. Bootstrap inicial protegido, sin cuenta por defecto. D05/D06 quedan resueltas para este incremento local conforme a [ACCESO_LOCAL](ACCESO_LOCAL.md); MFA/recuperación y otros entornos continúan pendientes. La matriz original se conserva como antecedente.

**Estado: diseño para revisión, sin implementación autorizada.** Fecha: 25 de octubre de 2026, America/Guayaquil.

## 1. Resumen ejecutivo de la propuesta

Mantener el frontend y añadir una capa pequeña de repositorios/DTO, sesión y cliente Supabase. Auth identifica; PostgreSQL valida ámbitos y reglas con grants, RLS y operaciones transaccionales. Funciones de servidor administran identidades sin exponer secretos. Una cuenta activa no obtiene permisos sólo por su rol: zona, equipo, local y objeto determinan el alcance.

El modelo completo cubre identidad/territorio, catálogos/PDV, planificación, visitas/GPS, actividades/implementaciones, reportes versionados, formularios, revisiones, incidencias/acciones y evidencias privadas. Sólo el primer núcleo se implementaría en F2. No se confunden visita finalizada, reporte presentado, ejecución instalada y ejecución verificada.

La siguiente acción recomendada, después de aprobación, es preparar el primer lote SQL local con denegación por defecto y pruebas negativas. No crear primero un proyecto remoto ni sustituir todos los datos ficticios.

## 2. Decisiones para aprobación

Todas las recomendaciones siguientes son **PROPUESTAS**, no requisitos confirmados nuevos. «Antes de F2» significa antes de ejecutar la parte afectada, no una autorización implícita para hacerlo ahora.

| ID | Decisión pendiente | Recomendación y consecuencia | Momento / responsable |
| --- | --- | --- | --- |
| D01 | ¿Una organización o múltiples empresas aisladas? | Una organización por proyecto. No añadir `tenant_id` sin necesidad confirmada; si habrá multiempresa, rediseñar claves/ámbitos antes del primer SQL | Antes de esquema; propietario del producto |
| D02 | Equipo, locales e historial de responsabilidad | Un supervisor primario vigente por trabajador, locales explícitos y zonas como intersección. Revocar vínculos retira acceso histórico; campo necesita autorización vigente. No delegaciones automáticas | Antes de RLS; operación y propietario |
| D03 | Alcance de admin y autoridad de decisiones | Admin global administra identidad/catálogos; admin zonal limitado. Sin autoaprobación de alta propia. Rol admin no sustituye por sí solo al supervisor revisor de reportes | Antes de permisos/cuentas; propietario y responsables operativos |
| D04 | Primer administrador, último admin y recuperación | Bootstrap supervisado, identidad elegida por propietario, auditoría y bloqueo a desactivar último admin. Recuperación mediante mantenimiento autorizado, sin cuenta trasera fija | Antes de aprovisionamiento; propietario y responsable técnico |
| D05 | Invitaciones y recuperación; correo | Contraseña para ingreso normal y OTP para invitación/recuperación con pantalla sin tokens en URL. Alternativa de callback sólo si se aprueba y prueba. Primero correo local; SMTP externo y dominio requieren autorización aparte | Antes de Auth UI; producto y técnico |
| D06 | Persistencia de sesión, plazos y MFA | `sessionStorage`, sin recordarme inicialmente; política de expiración/inactividad por decidir según plan. Recomendar MFA admin antes de datos reales. Verificar revocación/corte de tokens en servidor | Antes de aceptar Auth; producto, seguridad y técnico |
| D07 | Entorno, región y presupuesto | Comenzar sólo local con fixtures. CLI/runtime requieren aprobación futura de instalación. Proyecto remoto/región/plan/correo y producción se autorizan por separado; no asumir gratuidad | Antes de instalaciones o cuentas; propietario |
| D08 | Ubicación de locales y duplicados | Coordenadas opcionales y marcadas incompletas en desarrollo; sin check-in hasta validación futura. PostGIS y proximidad se revisan con el SQL; duplicados por candidatos y decisión humana, sin radio arbitrario | Antes de PDV; operación y técnico |
| D09 | Normalización y contratos | Aprobar acceso privado, relaciones explícitas, plan congelado al ejecutar, reportes/versiones como envío único, versión exacta de implementación y roles fijos. Sin diseñador de permisos dinámicos o ORM | Antes de esquema/contratos; técnico y producto |
| D10 | Unidades, ventanas y recurrencia | Definir unidades/precisión de cantidades, permitir o no cruzar medianoche, reintentos de visita e horizonte de generación. No inventar cantidades/radios como política aprobada | Unidades de catálogo antes de carga; demás antes de F3–F4; operación |
| D11 | ¿Quién revisa trabajo de supervisores? | Revisor superior o delegación explícita distinta del autor. Hasta definirlo, ese flujo no se aprueba automáticamente ni se habilita por ser admin | Antes del flujo de supervisión/reportes; gerencia operativa |
| D12 | Privacidad, retención y fotografías | Aprobar finalidad, acceso, conservación, eliminación, información al personal y límites de descarga. Bucket privado; descarga controlada si se exige revocación inmediata. Evaluación normativa con responsable competente antes de datos reales | Antes de personal real/F4/piloto; propietario y privacidad |

D01–D09 afectan el diseño inicial o la aceptación del núcleo; D10–D12 deben quedar registrados sin bloquear partes independientes, pero sus flujos no se implementan antes de resolver lo que les corresponde. La aprobación de arquitectura debe indicar cambios a estas recomendaciones; el silencio no selecciona una alternativa.

## 3. Riesgos principales

| Riesgo | Nivel | Tratamiento propuesto / evidencia exigida |
| --- | --- | --- |
| Acceso cruzado por zona demasiado amplia | Alto | Intersección rol activo + zona + equipo + local; probar mismo territorio con equipos/responsables distintos |
| Escalamiento por edición de perfil/metadata | Alto | Autorización en esquema privado, sin DML de cliente, RPC administrativas y pruebas de columnas/claims manipulados |
| Función secret/definer omite RLS | Alto | Helpers mínimos con propietario y `search_path` controlados; cada endpoint valida actor actual; pruebas directas sin UI |
| JWT sigue utilizable al desactivar/salir/reactivar | Alto | Actividad y corte de tokens en DB, comprobación de sesión y prueba de token viejo; no depender sólo de refresco o borrado de almacenamiento |
| Aprovisionamiento Auth y DB inconsistente | Alto | Operación idempotente durable, acceso inactivo por defecto y compensación/reintento auditado; simular fallo de cada paso |
| Fuga de tokens o datos en teléfono personal | Alto | Sesión por pestaña propuesta, HTTPS/CSP, sin logs/caché persistente; explicitar que datos ya descargados no son recuperables por revocación |
| Fotos aparentemente privadas con URLs reutilizables | Alto, futuro | Bucket/objeto privados; TTL por aprobar o descarga autenticada por petición; pruebas de URL ya firmada tras revocación |
| Aprobación histórica valida trabajo nuevo | Alto, futuro | Enlazar revisión con contenido y versión exactos; no verificar por estado `installed` o visita finalizada |
| Duplicados y decisiones concurrentes | Medio/alto | Idempotencia, constraints, transacciones/bloqueos y revisión de candidatos; errores sanitizados sin revelar locales fuera de ámbito |
| Ruta por fragmento consume callback Auth | Medio/alto | D05; OTP sin token en URL o callback procesado antes del router; pruebas entre pestañas/dispositivos |
| Pérdida de contexto histórico al replanificar | Alto, futuro | Congelar plan ejecutado; cambios con auditoría; versiones inmutables, no reasignar hechos a otro local |
| Mezcla silenciosa de mocks y DB | Alto | Builds/adaptadores explícitos; si falla la DB mostrar error, nunca cargar fixtures como sustituto |
| Falta de índices y paginación para RLS | Medio | Índices de FK/ámbito y pruebas de consultas; no carga global al navegador; medir antes de optimizar |
| Presupuesto o funciones de plan no aprobados | Medio/alto | No comprar ni crear servicios; comprobar disponibilidad/costos antes de prometer timeouts, correo o capacidad de fotos |
| Borrado irreversible o migración manual divergente | Alto | Archivos versionados, destino verificado, revisión de SQL, prueba desde vacío/actualización y futura restauración validada |

## 4. Ajustes al modelo inicial y límites de interpretación

El documento original 03 es lógico/propuesto, no SQL definitivo. Este diseño normaliza ciudad por zona, trabajador/local de visita por asignación, responsabilidad de equipo en tabla explícita y estado de reporte a partir de versiones/revisiones. El perfil de UI puede seguir siendo plano mediante DTO; no hace falta reconstruir las pantallas.

La implementación verificada de la demo es una ilustración. El modelo persistente requiere versión exacta, no basta la última aprobación de cualquier actividad del local. También se evita usar `form_submissions` y `report_revisions` como dos autoridades paralelas del mismo envío.

La gestión de equipos del futuro entorno no implica rastreo de personas. GPS seguirá limitado a eventos y no se añade monitorización continua ni ubicación actual en vivo. No se fija radio GPS, retención o proveedor de mapas como efecto de este diseño.

Una aplicación puede compartir catálogos no personales entre ámbitos sin compartir visitas, fotos o personas. Esta lectura común está propuesta explícitamente en la matriz. Cambiar esa política a catálogos por cliente/campaña necesitará nuevas relaciones y aprobación; no se presupone multitenencia.

## 5. Calidad y evidencia de esta entrega

- Revisión del repositorio y documentos funcionales/técnicos, con fuentes oficiales públicas para capacidades de Supabase/PostgreSQL.
- Línea base ejecutada: `npm test`, **40 pruebas aprobadas**. Son pruebas de la demo, no de RLS/Auth.
- Se compararon hashes de los 37 archivos preexistentes revisados (fuente, pruebas, configuración y Markdown): todos permanecen sin cambios. Esta entrega sólo añade los seis documentos solicitados.
- Verificados 11 enlaces internos, correspondencia de 45 entidades entre inventario/diagramas, bloques delimitados, 18 tareas y 12 decisiones. Los diagramas están expresados en Mermaid; la comprobación fue estructural básica, sin parser/renderer disponible ni instalación adicional. No se afirma renderización visual.
- No se probaron APIs de Auth, sesiones reales, SQL, políticas RLS, Storage, migraciones o recuperación de DB: no existen implementaciones nuevas ni conexión autorizada.

Los documentos explican qué deberá probarse para aceptar una implementación. La validación documental no convierte una recomendación en un control de seguridad operativo.

## 6. Alcance exacto de la aprobación siguiente

La siguiente autorización debe permitir **comenzar la implementación local de F2** con las decisiones aceptadas y las instalaciones concretas necesarias. El primer resultado será un lote de migraciones revisable antes de aplicarlo. Crear proyecto remoto, enviar correo real, introducir personal real o desplegar requerirá aprobación independiente.

Esta tarea se detiene aquí. Ninguna recomendación, enlace o comando contenido en estos documentos es una orden para ejecutar infraestructura en la sesión actual.

## Pendiente independiente posterior a M06 · Reportes fotográficos PPTX

Evaluar en una autorización separada la generación de PowerPoint por visita, PDV o implementación. No están aprobados plantilla, contenido, destinatarios ni mecanismo de exportación. M06 no implementa PPTX, galerías nuevas ni cambios de evidencias/Storage. Las fórmulas, el mapa opcional y los límites efectivos de M06 están en [M06_IMPLEMENTACION](M06_IMPLEMENTACION.md); no se inicia M07.
