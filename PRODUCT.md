# APP MAPEO 2.0
<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Impulsadores que visitan farmacias físicamente, principalmente con teléfonos Android. Supervisores y administradores consultan cobertura, disponibilidad declarada e historial nacional en la experiencia de oficina de Fase 2, validada en laboratorio con datos ficticios.

## Product Purpose
Registrar farmacias y visitas de impulsación en Ecuador: productos/sabores revisados, disponibilidad, actividades, observación y fotos opcionales. Consultar establecimientos únicos y su evidencia en mapa/listado e indicadores nacionales. No medir ni inferir ventas, ingresos, rotación ni cantidades de inventario.

## Operating Context
Internet proporcionado al equipo. Guardado temporal en el dispositivo ante emergencias; envío automático al recuperar conexión mientras la aplicación permanezca abierta y la identidad esté autorizada. No se promete sincronización con la app cerrada. La entrega actual es un laboratorio independiente, sin datos reales ni aceptación para producción o uso de campo.

## Capabilities and Constraints
La Fase 1 implementa el flujo móvil de tres pasos, sin mapa de campo ni asignaciones obligatorias. GPS confirmado obligatorio por visita; precisión mayor de 50 m requiere advertencia y confirmación. La ficha maestra conserva UUID y ubicación independientemente de visitas posteriores; la cercanía no fusiona farmacias. Campo consulta farmacias nacionales y únicamente visitas y fotos propias. Roles y permisos se validan en servidor.

La Fase 2 agrega Leaflet/OpenStreetMap nacional, agrupaciones de farmacias únicas, listado paginado, indicadores y detalle con historia paginada y fotos privadas para administradores/supervisores. Inicia con mapa/listado, conforme a la elección confirmada del usuario. Diez dimensiones de filtro: provincia, ciudad, farmacia, cadena, impulsador, producto, sabor/variante, disponibilidad y fechas inicial/final. Actividad dentro del rango inclusivo UTC−5; disponibilidad por farmacia × variante conserva la última revisión conocida hasta el fin, incluso anterior al inicio. Sin producto/sabor, el mapa es neutral. Disponible, Agotado, No comercializa y Sin información son estados distintos; una revisión ausente no significa agotado. El filtro de impulsador delimita establecimientos y actividad, mientras la disponibilidad conserva conocimiento de todo el equipo. No se inventa una vigencia por antigüedad. El detalle separa ubicación maestra, variantes y visitas; el historial completo es independiente del filtro del panel. Los establecimientos sin coordenadas se cuentan y listan sin inventar su posición.

El acceso actual del laboratorio usa códigos de un solo uso GoTrue para cuatro cuentas ficticias, con PostgREST, Storage privado y RLS reales; no es un despliegue de autenticación productiva. Los RPC de oficina comprueban autorización activa de administrador/supervisor en servidor. Campo y anónimos no acceden a oficina ni a visitas/fotos ajenas. Las fotos se autorizan mediante URLs firmadas de 60 segundos; una URL emitida puede seguir siendo utilizable hasta su expiración.

El trabajo de Fase 2 permanece en rama y worktree aislados, con VM, credenciales y volúmenes propios. RC2, main y el laboratorio validado previo se conservan separados. Sin commit, push, despliegue ni modificación de sus datos. Catálogos, geografía y cadenas definitivos siguen pendientes de definición y autorización. GPS/cámara físicos, restauración de respaldo en otra VM, concurrencia nacional y accesibilidad en dispositivos requieren aceptación adicional.

## Evidence on Hand
Requisitos confirmados: docs/app-mapeo-2/REQUISITOS_MVP.md. Aceptación de laboratorio, reglas comprobadas, seguridad real y límites: docs/app-mapeo-2/fase-2/ACEPTACION.md y sus evidencias enlazadas. Código base RC2 1e208e7e4fb5e273274bb129d126c92a5a95ce55; la entrega de Fase 2 tiene base c7787e0ec415e6d357f1d3a8d4936f53378b618e e incluye el trabajo previo validado de Fase 1.1. No hay catálogos reales autorizados ni aceptación física de GPS/cámara. La revisión visual y sus límites se registran por separado; no equivalen a aptitud operativa.

## Product Principles
- Una visita guarda lo observado, sin completar datos que no se revisaron.
- Guardado confirmado y pendiente local deben ser inequívocos.
- La cercanía no demuestra duplicación.
- Identidad maestra, observaciones y última disponibilidad conocida son hechos distintos.
- Proteger historia, identidad y fotografías mediante autorización real.
- Mostrar incertidumbre y fallos de consulta sin inventar ceros, ventas o estados.
