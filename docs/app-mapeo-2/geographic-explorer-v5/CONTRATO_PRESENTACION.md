# V5 — contrato específico para presentación exacta (autorizado solo en laboratorio V5)

El usuario autorizó explícitamente esta ampliación únicamente en el laboratorio V5. Se aplicó después de verificar un clon independiente de 100 tablas. Las funciones conservan sus propietarios; V4 y su backend no reciben esta migración.

## Evidencia de la auditoría

El catálogo ya tiene UUID, nombre, sabor, presentación y activo. Su SELECT paginado está autorizado por RLS a administrador/supervisor e incluye históricos inactivos. Se puede reutilizar para las opciones de presentación sin crear tablas ni un endpoint de catálogo. Los RPC de oficina actuales aceptan solo nombre/sabor y no admiten UUID de producto; dos presentaciones del mismo nombre/sabor no se pueden separar con esos filtros. Agregar un selector visual sin extender el filtro enviaría el mismo conjunto ambiguo.

## Ampliación propuesta

1. Añadir `filters.product_id` como UUID opcional a las solicitudes existentes de mapa, farmacias, overview y visitas recientes. Los campos/formatos de respuesta y parámetros anteriores se conservan.
2. `private.c21_gate`: admitir la clave, validar formato y existencia del UUID, conservar la guardia de oficina activa, rechazar combinaciones incompatibles con nombre/sabor y normalizar el contexto al nombre de ese producto. Así se conservan los indicadores de contexto usados por los RPC actuales incluso si el sabor está vacío. Un UUID desconocido produce error22023, nunca un resultado de otra presentación.
3. `private.c21_products`: conservar sus condiciones anteriores y añadir selección exacta por UUID cuando esté presente. Las funciones de última revisión, filas, mapa e indicadores ya dependen de este conjunto y heredan así una sola variante.
4. `commercial_office_recent`: aplicar también el UUID al EXISTS de revisiones para no mezclar visitas de otra presentación. Conservar filtro por recepción, cursor, límites y forma de respuesta. Las altas recientes no representan disponibilidad y mantienen su comportamiento anterior.
5. Frontend: opciones de Presentación mediante SELECT existente, orden/cursor UUID y página limitada; al elegir enviar el UUID, manteniendo nombre/sabor y etiqueta humana. Cambiar producto/sabor elimina UUID y disponibilidad dependientes. La comprobación de contexto verifica ese mismo UUID. No se infiere presentación por orden o por ausencia de datos.

## Compatibilidad y autorización

Sin product_id, las funciones se comportan como V4. No se modifican Auth, políticas RLS, grants, tablas de visitas, maestros, Storage, GPS o sincronización. Se conserva el propietario `mapeo_commercial`, SECURITY DEFINER solo donde ya existe, search_path vacío y guardias admin/supervisor; field/anónimo continúan rechazados por servidor. Se reutilizan UUID del catálogo, incluidos los históricos permitidos por las políticas existentes.

## Alcance de la aprobación solicitada

Preparar y probar únicamente en un backend desechable V5 independiente, clonado del ensayo ficticio local. Conservar V4 y su backend intactos. No usar Cloud/Supabase Cloud/Cloudflare, datos reales, commit, push ni despliegue. No aplicar la ampliación antes de aprobación explícita.

## Validación y reversión previstas

Comparar respuestas antiguas sin UUID antes/después; verificar UUID inválido/desconocido y filtros incompatibles. Probar dos presentaciones del mismo nombre/sabor con estados opuestos, sin información, fecha límite, paginación, agregados completos, permisos y visitas exactas. Conservar fotos privadas y la suite de campo. Guardar definiciones previas y hash del clon; reversión volviendo a V4 intacta y deteniendo únicamente el backend V5.

Implementación aplicada en el clon V5: `20261112010000_explorer_exact_presentation.sql`. Se verificaron compatibilidad de llamadas antiguas sin UUID, rechazo de entradas inválidas y permisos por rol. El selector permite distinguir presentaciones 370 y 750 ml con estados opuestos, usando los UUID existentes del catálogo. No se autoriza Cloud, commit, push ni despliegue.
