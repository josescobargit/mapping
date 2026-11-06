# Fase 1 · Decisiones previas a la implementación

Base: RC2 remoto 1e208e7, rama local codex/app-mapeo-2-fase-1. Los documentos aportados precisan el encargo actual; instrucciones históricas del ZIP no se ejecutan automáticamente.

## Mapeo con RC2

| RC2 | Fase 1 comercial |
| --- | --- |
| profiles, private.user_access y sesiones | Se reutiliza identidad/rol activo, sin cambiar Auth ni los permisos históricos. |
| stores, cities, zones y grants territoriales | Permanecen intactos. Nuevas farmacias comerciales nacionales sin FK territorial obligatoria; provincia/ciudad declaradas, sin inventar dataset nacional. |
| visits, tareas, check-in, aprobaciones | No se reutilizan sus reglas: visita comercial independiente con GPS propio, sin agenda ni aprobación. |
| chains y catálogos de ejecución | Catálogos comerciales separados, vacíos inicialmente; no suponer que datos operativos antiguos son válidos. |
| offline IndexedDB y PWA | Conservar el almacén anterior. Cola comercial independiente, por identidad, inmutable después de confirmar envío. No se implementa editar/cancelar pendientes sin política aprobada. |

## Riesgos y decisiones

- No importar ni fusionar stores automáticamente: correspondencia, saneamiento y migración de datos necesitan revisión posterior.
- Búsqueda nacional mediante RPC con proyección mínima: campo no puede consultar coordenadas maestras, datos de compañeros ni mapas administrativos por API comercial.
- Ubicación inicial opcional de farmacia nueva; nunca actualizar el maestro al registrar otra visita. Productos no revisados no generan filas ni reemplazan observaciones anteriores.
- Claves UUID estables y comparación del contenido para reintentos; tiempos de GPS, registro cliente y recepción servidor independientes.
- Fotos en bucket privado, manifestadas al registrar visita. Una foto fallida conserva la cola local; la visita puede existir en servidor mientras falta esa evidencia. Nunca declarar envío completo hasta acuse de todos los adjuntos.
- Contingencia sin conexión en sesión previamente verificada, con la vigencia local de RC2; no representa autorización nueva sin internet. Al reconectar, servidor revalida y no se borra el pendiente ante error/revocación.
- Login de usuario/contraseña pendiente: diseñar resolución de alias en backend y Supabase Auth, aprovisionamiento administrativo, restablecimiento y pruebas; no fabricar contraseñas ni guardar secretos en frontend.
- Sin motor Docker activo: se prueba SQL/RLS real con PostgreSQL PGlite en memoria y todas las migraciones RC2, usando tablas de laboratorio para Auth/Storage. Integración HTTP con GoTrue/PostgREST/Storage y PostgreSQL 17 de Supabase pendientes; no tocar ambientes existentes.

## Pantalla móvil · Operate

Pregunta principal: ¿qué debo registrar para completar esta visita? Flujo prescrito: Farmacia y GPS → Productos revisados → Actividades y observación. Hereda tipografía del sistema, tinta, azul de acción y superficies planas de RC2; sin cambio de identidad. Controles táctiles de al menos 44 px, foco visible, mensajes junto al dato, botón de avance único. Regresar conserva valores. Confirmación expresa del GPS, aviso >50 m, productos sin selección inicial. Identidad propia del flujo: farmacia seleccionada y precisión GPS acompañan los tres pasos. Estados de cola explícitos. Ningún gráfico ni mapa de campo.

## Línea base

Línea base al iniciar el encargo (2026-11-05, hora Ecuador): build pasa. Lint: 24 errores y 1 advertencia preexistentes. Tests: 204 pasan, 4 fallan de 208. Fallos: permiso admin/usuarios añadido en RC2 con prueba antigua; HEIC abre decodificador antes de validación; doble del service worker no implementa caches.delete y el MIME de la raíz HTML es incorrecto. Se corregirán las causas y los contratos de las pruebas, conservándolas.
