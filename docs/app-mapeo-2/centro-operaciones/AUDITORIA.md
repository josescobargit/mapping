# Auditoría previa — localizar una visita recién recibida

Fuente: worktree del piloto online, copiado sin modificarlo; recuperación verificada de 1.457 archivos. SHA-256 del archivo previo: `592b1ac6ea814ec23d3160a7847474c55d1ee9b0ea5a1a460987e32c913a66e3`.

## Hechos comprobados en código

- `CommercialOfficeWorkspace`: estado inicial `filters={}`. **No existe una fecha inicial restrictiva**. No se atribuye el incidente a un filtro por defecto.
- `commercial_office_pharmacies`: orden por nombre/city/UUID, página de veinte. Una farmacia nueva no aparece necesariamente en la primera página.
- `private.c21_base`: si se aplican fechas, exige visita o creación en el intervalo. Por tanto, las fechas de actividad pueden eliminar establecimientos del mapa, incluso con disponibilidad conocida.
- `commercial_office_history`: ordena por `recorded_at DESC, received_at DESC, id DESC`. Una visita realizada antes offline y recibida ahora puede quedar después de páginas de visitas más recientes por fecha declarada.
- No existe consulta paginada de visitas recientes entre farmacias ni acceso a farmacias por recepción reciente.
- El filtro `pharmacy` busca solamente `name`, no dirección, ciudad o cadena; el buscador está dentro de filtros desplegables.
- En móvil alternan mapa/listado, con mapa inicial. Seleccionar el UUID de una farmacia abre su ficha, pero no establece su ubicación maestra como foco del mapa.
- El detalle abre una página del historial; no admite un UUID de visita para abrir automáticamente una visita específica fuera de esa primera página.
- Montar el componente tras ingreso vuelve a consultar. El botón Actualizar incrementa revisión de indicadores, listado y mapa; el detalle no recibe esa revisión. No hay reconsulta al recuperar foco/visibilidad/conexión.
- El dashboard vuelve al mapa mediante una pestaña; sus elecciones de filtros no cambian explícitamente de pestaña, por lo que no ofrecen navegación directa hacia un establecimiento o visita.

Estos hechos explican obstáculos de localización; no identifican retrospectivamente cuál ocurrió en el iPhone ni prueban una pérdida de registros. No se consultaron ni alteraron datos privados de Cloud para atribuir una causa.

## Contrato de la mejora

Mapa principal con búsqueda directa; actividad ordenada por recepción y UUID, con período aplicado a recepción conforme a la respuesta del usuario; acceso reciente por creación; ficha y visita seleccionada mediante sus UUID, usando únicamente coordenadas maestras. Filtros de actividad separados de la visibilidad general, con modalidad explícita para ocultar farmacias sin actividad. Refresco al ingreso, foco, regreso de red y botón, incluyendo detalle abierto. Páginas acotadas y cursores estables.

## Protección

Rama `codex/app-mapeo-2-admin-map-ux`. No despliegue ni migraciones en cloud; el piloto original y sus datos permanecen intactos. El laboratorio nuevo tiene VM, motor, credenciales y volúmenes independientes, únicamente datos de ensayo. GPS/cámara en iPhone: confirmados por el usuario en su solicitud; no se convierten en una aprobación de toda la matriz física ni en una observación del agente.
