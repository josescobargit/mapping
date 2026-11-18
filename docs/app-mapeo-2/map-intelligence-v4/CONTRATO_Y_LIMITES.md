# Contrato auditado y límite de presentaciones

## Implementado sin modificar API ni base de datos

`commercial_office_map` agrupa el conjunto completo de `private.c21_rows`, una fila por farmacia. Sus cuatro campos `states` cuentan establecimientos, no visitas ni todas las variantes. El servidor reduce `effective_zoom` hasta devolver como máximo 1000 grupos; no se convierte la primera página de farmacias en un total. El frontend suma únicamente grupos disjuntos al resolver colisiones, conserva todos sus límites originales y nunca modifica GPS/UUID.

La consulta `commercial_office_pharmacies` es paginada y se usa para explorar. La regresión de contrato recorre **todas** sus páginas y compara UUID únicos y estados con los agregados. No alimenta los anillos con páginas parciales. `overview.product_states` cuenta farmacia×variante y por eso **no** se utiliza como distribución de un cluster.

El filtro actual `product` es nombre, y `variant` es sabor. Ambos pueden identificar varias filas de catálogo. `c21_rows` elige la última variante coincidente, una regla previa que no garantiza que todo el producto tenga ese estado. V4 no presenta esa elección como disponibilidad única: comprueba primero que producto/sabor identifiquen una sola fila de catálogo.

La comprobación usa el SELECT ya autorizado de `commercial_products`, con RLS y `count=exact`. Solicita una sola fila para describirla; usa el total del servidor para decidir unicidad. Incluye registros inactivos históricos que oficina ya puede consultar. Una fila recibida con total2 se trata como ambigua. No se descargan páginas completas del catálogo ni se hacen consultas por farmacia para colorear el mapa. Admin y supervisor se comprobaron mediante sus sesiones reales.

Con una coincidencia, `c21_latest` conserva la última revisión de ese producto por farmacia hasta `to`, con los desempates existentes. No aplica `from` para borrar conocimiento anterior. Ausencia de revisión es Sin información. El período no elimina farmacias generales salvo `visibility=activity`. Se conservaron estas funciones sin editar SQL.

## Límite real, visible en la interfaz

Si después de elegir sabor todavía coinciden dos presentaciones, el contrato actual no permite separarlas. V4 conserva colores neutrales, explica el motivo y deshabilita Disponibilidad. No existe un selector de presentación fingido. El laboratorio actual tiene un producto y dos sabores con una presentación cada uno: elegir sabor sí produce una variante inequívoca. Una respuesta interceptada únicamente en navegador prueba el caso de presentaciones múltiples; no se insertaron productos para simularlo.

La verificación de unicidad y la lectura del mapa son consultas distintas: no representan un snapshot transaccional común. Actualizar datos, recuperar foco o cambiar filtros vuelve a verificar el contexto. Resolver también una edición concurrente del catálogo de forma atómica requiere que el servidor incluya el contexto en la misma respuesta que los estados.

## Contrato propuesto si se autoriza ampliar el backend

No aplicado ni escrito como migración ejecutable:

- Selector autorizado de variante exacta con `product_id` UUID, nombre, sabor, presentación e indicador de inactivo histórico, paginación y cursor verificados.
- Filtro `product_id` validado en el gate de oficina y aplicado a los mismos RPC de mapa, listado, indicadores y visitas; coexistencia y reglas explícitas con filtros anteriores.
- Contexto de producto y agregados en la misma consulta/snapshot: `context.product_id`, descripción y `mode=exact`; todos los grupos deben cumplir suma de estados=count.
- Última revisión de ese UUID por farmacia, con los desempates y fecha límite existentes. Aplicar disponibilidad después de resolver esa revisión única.
- Mantener guardias admin/supervisor, rechazo field/anónimo, RLS, GPS y política de fotos. Sin cambios en tablas de visitas, maestros ni formulario/sincronización.
- Probar dos presentaciones del mismo nombre/sabor con estados opuestos, históricos, fecha límite, paginación, roles, conteos y reversión primero en laboratorio desechable.

Esta ampliación requiere autorización del usuario antes de modificar APIs o base de datos, como exige el encargo. No se presume permiso para Cloud ni despliegue. Los anillos de esta entrega funcionan con el contrato actual cuando la variante es inequívoca; el caso ambiguo permanece limitado y señalado.
