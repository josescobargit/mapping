# APP MAPEO 2.0
<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Impulsadores que visitan farmacias físicamente, principalmente con teléfonos Android. Supervisores y administradores consultan cobertura, disponibilidad declarada e historial nacional en la experiencia de oficina de Fase 2, validada en laboratorio con datos ficticios. La Fase 3 prepara el acceso y la administración de un futuro piloto: administración gestiona cuentas y catálogos, y cada persona dispone de Mi cuenta.

## Product Purpose
Registrar farmacias y visitas de impulsación en Ecuador: productos/sabores revisados, disponibilidad, actividades, observación y fotos opcionales. Consultar establecimientos únicos y su evidencia en mapa/listado e indicadores nacionales. No medir ni inferir ventas, ingresos, rotación ni cantidades de inventario.

## Operating Context
Internet proporcionado al equipo. Guardado temporal en el dispositivo ante emergencias; envío automático al recuperar conexión mientras la aplicación permanezca abierta y la identidad esté autorizada. No se promete sincronización con la app cerrada. La entrega actual de Fase 3 es un laboratorio independiente que hereda Fase 1.1 y Fase 2, sin usuarios ni datos comerciales reales y sin aceptación para producción o uso de campo. No hay despliegue cloud ni autorización de piloto operativo.

## Capabilities and Constraints
La Fase 1 implementa el flujo móvil de tres pasos, sin mapa de campo ni asignaciones obligatorias. GPS confirmado obligatorio por visita; precisión mayor de 50 m requiere advertencia y confirmación. La ficha maestra conserva UUID y ubicación independientemente de visitas posteriores; la cercanía no fusiona farmacias. Campo consulta farmacias nacionales y únicamente visitas y fotos propias. Roles y permisos se validan en servidor.

La Fase 2 agrega Leaflet/OpenStreetMap nacional, agrupaciones de farmacias únicas, listado paginado, indicadores y detalle con historia paginada y fotos privadas para administradores/supervisores. Inicia con mapa/listado, conforme a la elección confirmada del usuario. Diez dimensiones de filtro: provincia, ciudad, farmacia, cadena, impulsador, producto, sabor/variante, disponibilidad y fechas inicial/final. Actividad dentro del rango inclusivo UTC−5; disponibilidad por farmacia × variante conserva la última revisión conocida hasta el fin, incluso anterior al inicio. Sin producto/sabor, el mapa es neutral. Disponible, Agotado, No comercializa y Sin información son estados distintos; una revisión ausente no significa agotado. El filtro de impulsador delimita establecimientos y actividad, mientras la disponibilidad conserva conocimiento de todo el equipo. No se inventa una vigencia por antigüedad. El detalle separa ubicación maestra, variantes y visitas; el historial completo es independiente del filtro del panel. Los establecimientos sin coordenadas se cuentan y listan sin inventar su posición.

En este laboratorio de Fase 3, el acceso usa nombre de usuario único y contraseña con Supabase Auth/GoTrue real. Administración crea la cuenta y asigna la contraseña inicial, sin cambio obligatorio al primer ingreso; también recupera el acceso o lo suspende. Mi cuenta permite cambiar la contraseña después de comprobar la actual. El cambio y la recuperación conservan el UUID y los registros del usuario, invalidan sesiones anteriores y requieren volver a ingresar; los pendientes locales siguen perteneciendo a su dueño. El broker resuelve en servidor un alias privado de correo reservado bajo mapeo.invalid y autentica la contraseña mediante Auth; la clave privilegiada permanece en servidor. Las operaciones administrativas exigen JWT y autorización activa, reforzada por RPC/RLS. Auth conserva el hash de contraseña; el laboratorio guarda los secretos reutilizables de fixtures en una bóveda privada cifrada, sin archivos de contraseñas en claro. Hay cuatro cuentas ficticias iniciales y cuentas diagnósticas ficticias adicionales. Los laboratorios previos conservan su acceso OTP; no se ha desplegado autenticación para usuarios reales.

PostgREST, Storage privado y RLS siguen siendo reales. Los RPC de oficina comprueban autorización activa de administrador/supervisor en servidor. Campo y anónimos no acceden a oficina ni a visitas/fotos ajenas. Las fotos se autorizan mediante URLs firmadas de 60 segundos; una URL emitida puede seguir siendo utilizable hasta su expiración.

Administración contiene las pestañas Usuarios y Catálogos. Configura productos, sabores, presentaciones, cadenas farmacéuticas, actividades y categorías de observación. Desactivar o editar valores conserva referencias y texto histórico; no reescribe lo observado. La importación preparada acepta JSON versión 1 de hasta 500 filas y 500 KB, con validación, vista previa, fuente y confirmación explícita de aprobación antes de aplicar. El RPC aplica el lote de forma atómica e idempotente. Los catálogos comerciales reales siguen pendientes de entrega y aprobación; los ejemplos del laboratorio están identificados como ENSAYO.

El trabajo de Fase 3 permanece en su worktree aislado. Origen y restauración usan motores/VM, credenciales y volúmenes separados entre sí y de los laboratorios anteriores. main, RC2, Fase 1.1 y Fase 2 se conservan; no hay commit, push, despliegue cloud ni modificación de sus datos. El respaldo de base de datos y fotos privadas se restauró en otro entorno vacío: se comprobaron 99 tablas por filas y hashes, propietarios, RLS y 11 archivos de Storage idénticos, antes de invalidar intencionalmente las sesiones restauradas y vincular el nuevo entorno. Después se comprobaron los mismos identificadores, cuatro ingresos reales por contraseña, permisos y descarga privada con SHA-256. Esto acredita la recuperación del laboratorio, sin sustituir una política de respaldo productiva.

La guía Android prepara GPS con precisión ≤50 m y >50 m, permisos, cámara, visita online/offline, cierre/reapertura, recuperación e idempotencia. Todos los casos físicos siguen pendientes. Se preparó HTTPS con CA privada temporal de 30 días y certificado de 14 días con SAN de IP privada; se verificó la cadena en loopback. La escucha LAN sigue deshabilitada y la CA no está instalada en Android ni en el Mac. La instalación futura por USB y la aceptación están documentadas. Catálogos/geografía definitivos, autorización de usuarios y entorno reales, concurrencia nacional y accesibilidad en dispositivos requieren aceptación adicional.

## Evidence on Hand
Requisitos confirmados: docs/app-mapeo-2/REQUISITOS_MVP.md. Aceptación de laboratorio, reglas comprobadas, seguridad real y límites: docs/app-mapeo-2/fase-2/ACEPTACION.md y sus evidencias enlazadas. Código base RC2 1e208e7e4fb5e273274bb129d126c92a5a95ce55; la entrega de Fase 2 tiene base c7787e0ec415e6d357f1d3a8d4936f53378b618e e incluye el trabajo previo validado de Fase 1.1. La Fase 3 conserva ese alcance y añade la preparación descrita aquí. Fuentes de implementación: src/features/pilot, server/pilot/identity.mjs y las migraciones nuevas del laboratorio. Recuperación: tools/pilot-lab/recovery.py y tools/pilot-lab/verify-recovery.mjs; resultados locales en .local/l3-20261109/recovery-result.json y recovery-functional.json. Preparación física y HTTPS: docs/app-mapeo-2/fase-3/ANDROID.md. Correspondencia visual y límites: docs/app-mapeo-2/fase-3/DESIGN_EVIDENCE.md. No hay catálogos reales autorizados ni aceptación física de GPS/cámara. La revisión visual independiente y sus límites se registran por separado; no equivalen a aptitud operativa.

## Product Principles
- Una visita guarda lo observado, sin completar datos que no se revisaron.
- Guardado confirmado y pendiente local deben ser inequívocos.
- La cercanía no demuestra duplicación.
- Identidad maestra, observaciones y última disponibilidad conocida son hechos distintos.
- Proteger historia, identidad y fotografías mediante autorización real.
- Mostrar incertidumbre y fallos de consulta sin inventar ceros, ventas o estados.
