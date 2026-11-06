# APP MAPEO 2.0 — Requisitos funcionales consolidados

**Versión:** 1.0 · **Fecha:** 2026-11-05 · **Estado:** línea base para desarrollo del MVP, no certificación de producción.

**Origen del código:** `https://github.com/josescobargit/mapping`, rama remota verificada `codex/app-mapeo-functional-rc2`, commit `1e208e7e4fb5e273274bb129d126c92a5a95ce55`.

## 1. Objetivo y restricciones

Construir progresivamente un mapa comercial **nacional de Ecuador** a partir de visitas físicas realizadas por impulsadores a farmacias. Registrar establecimientos, ubicaciones GPS de cada visita, productos y sabores, disponibilidad, actividades, observaciones y fotografías opcionales. Permitir a supervisores y administradores consultar un mapa y un dashboard interactivos para cobertura, actividad, disponibilidad y oportunidades de seguimiento.

**No recoger ni inferir ventas, unidades vendidas, facturación ni ingresos**, porque el personal de campo no dispone de esos datos. Distinguir «farmacias únicas» y «visitas totales» en indicadores.

Priorizar una interfaz de campo muy sencilla, Android principal y posible expansión posterior, costos mínimos, protección de información y disponibilidad razonable cuando no hay internet.

## 2. Roles, alcance y autenticación

- **Impulsador:** puede buscar por nombre y consultar **todas las farmacias registradas** (nombre, ciudad, dirección/referencia); puede crear nuevas farmacias, registrar visitas propias y consultar **solo el historial de sus propias visitas**. **No ve mapa ni dashboard nacional**. No edita la ficha maestra ni el marcador principal de una farmacia existente. No edita visitas ya guardadas.
- **Supervisor:** ve todas las farmacias y visitas nacionales, mapa y dashboard; puede corregir fichas maestras, ubicaciones, visitas y administrar seguimiento. No administra catálogos centrales ni cuentas.
- **Administrador:** misma visibilidad nacional; además administra usuarios, permisos, catálogos, configuración y correcciones.
- No imponer restricciones por territorio a los impulsadores: pueden registrar farmacias y visitas en cualquier ciudad o provincia. Los polígonos administrativos/comerciales son instrumentos de análisis, no barreras a trabajo de campo.
- Solo administración crea cuentas; autenticación deseada: **nombre de usuario + contraseña**. Administración asigna contraseña inicial, no se fuerza cambio en primer inicio y gestiona restablecimiento; usuario puede cambiar la suya luego. Implementar sobre mecanismos seguros, **no contraseñas caseras ni secretos en frontend**. El RC2 actual usa códigos de acceso: la transición requiere plan técnico aislado y pruebas, no cambio improvisado.

## 3. Farmacias y ubicación principal

- Cada farmacia tiene un registro maestro único identificado por ID estable; campos: nombre, cadena, dirección o referencia, provincia, ciudad y latitud/longitud **si existe ubicación válida**.
- Catálogo de cadenas administrado centralmente; alternativas: «Independiente» y «Otra» con nombre propuesto sujeto a revisión posterior.
- El impulsador puede crear farmacia sin aprobación previa; el nuevo registro es visible para usuarios autorizados tras sincronizar. Puede registrarse una ficha **sin GPS**, quedando «Sin ubicación» y sin marcador; esto no habilita guardar una **visita completada** sin GPS.
- El impulsador busca farmacias por **nombre**, con resultado que muestra **nombre, ciudad y dirección/referencia**; **sin mapas ni lista de proximidad** en la interfaz del impulsador.
- Cuando el impulsador detecte posibles duplicados, puede escoger una farmacia existente o crear otra. **La proximidad física no demuestra duplicación**: puede haber varias farmacias muy juntas. Evitar fusionar por cercanía automáticamente.
- Supervisor/administrador puede **fusionar duplicados confirmados** conservando visitas, evidencias, productos e historial y evitando doble conteo.
- **Un marcador principal por farmacia** en mapa administrativo. La posición principal es independiente de las coordenadas de visitas posteriores; **el impulsador NO puede mover ni actualizar ese marcador**. Solo supervisor/admin podrá corregir ubicación maestra, con auditoría.
- **Decisión corregida y prevalente:** la antigua preferencia «actualizar marcador con cada visita» queda expresamente **revocada**; no aplicar última coordenada de visita como posición principal de forma automática.

## 4. Flujo de visita del impulsador

Interfaz móvil en tres pasos sencillos: (1) buscar/registrar farmacia y obtener GPS; (2) revisar solo los productos/sabores pertinentes y seleccionar disponibilidad; (3) actividades realizadas, observación opcional y fotografías opcionales. Poder retroceder sin perder los campos.

- Puede registrar **varias visitas a la misma farmacia incluso el mismo día**, cada una con ID, impulsador, timestamp, coordenadas y evidencias propios.
- **GPS obligatorio en cada visita completada**: botón «Obtener ubicación» mediante Geolocation del dispositivo y confirmación expresa. No ofrecer al impulsador mover o fijar manualmente un pin; **no mostrar mapa**. Si no hay GPS válido, no se completa la visita.
- Guardar latitud, longitud, precisión estimada en metros, fecha/hora de captura, fecha/hora de registro y —si sincroniza después— fecha/hora de servidor/sincronización por separado.
- Si la precisión estimada es **mayor que 50 metros**, advertir al impulsador y permitir **reintentar o confirmar** esa lectura. No bloquear solo por baja precisión; sí bloquear ausencia de lectura válida. Mostrar precisión reportada, sin prometer «ubicación exacta» más allá de lo que mide el dispositivo.
- Una nueva visita guarda **su propio punto GPS en historial**, pero **nunca modifica la posición principal de la farmacia**.
- No exigir previa asignación, agenda, ruta, check-in/out o aprobación para que una nueva visita sea visible tras sincronizar.
- Una visita debe tener **al menos un producto revisado O una actividad registrada**. Solo comentario/foto no basta; los productos no revisados quedan «Sin información», nunca «Agotado» por defecto.
- Fecha y hora automáticas; fotos opcionales, privadas y sujetas a validación del formato/tamaño y política de acceso de Supabase Storage.
- Impulsador **no edita visitas sincronizadas**; supervisor/admin sí, con rastro de auditoría. Para registros aún pendientes de sincronización, definir una política segura sin pérdida de datos antes de implementar modificaciones locales.

## 5. Productos, sabores y disponibilidad

- Catálogo administrado por admin: producto, sabor/variante, presentación. Impulsador selecciona; si falta un valor, elige «Otro», redacta una propuesta que se vincula a la visita y **no entra en catálogo oficial hasta aprobación administrativa**.
- Cada producto/sabor revisado tiene uno de tres estados: **Disponible / Agotado / No comercializa**. Lo no revisado permanece **Sin información**.
- Una nueva visita no sobrescribe disponibilidades de productos que no se revisaron en ella. Por farmacia y producto, mostrar **último estado observado y fecha de esa observación**. Conservar cada observación histórica.
- **Sin caducidad automática** de disponibilidad: no declarar información «desactualizada» a los N días ni crear alertas por esa razón. Siempre informar fecha de última verificación.

## 6. Actividades, observaciones y evidencia

- Actividades seleccionables desde catálogo administrado por **administrador** (alta, edición, activación/desactivación). Historial mantiene etiquetas de actividades ya inactivas. Puede elegir **varias actividades por visita**.
- **Una única observación por visita**, con **una categoría** predefinida y un comentario libre **opcional**. Categorías definitivas aún por configurar; no inventar listas cerradas.
- Fotografías opcionales, almacenamiento privado, acceso protegido por roles y conservación vinculada al registro correspondiente.

## 7. Mapa, dashboard, filtros y seguimiento (solo supervisor/admin)

- Mapa nacional de Ecuador con **Leaflet + OpenStreetMap**; agrupamiento de marcadores, un marcador por farmacia. Observar condiciones de uso de proveedor de teselas; sin precargar masivamente los tiles. Cobertura existente de Quito y Guayaquil no equivale a cartografía nacional ya validada.
- Mapa general: marcadores neutrales; al filtrar producto/sabor, codificar disponibilidad: Disponible verde, Agotado rojo, No comercializa y Sin información distinguibles **por texto/ícono además de color**. Siempre mostrar fecha de última revisión.
- Click en farmacia: resumen y acceso a ficha detallada, visitas históricas, productos/sabores, fechas, observaciones, actividades y fotografías según rol.
- Filtros comerciales: provincia, ciudad, farmacia, cadena, impulsador, producto, sabor, disponibilidad y fechas. Exportación **Excel** de resultados autorizados y filtrados; no PDF por ahora.
- Dashboard: farmacias únicas, visitas, cobertura, productos disponibles/agotados/no comercializados, impulsación y seguimiento, sin atribuir ventas no medidas.
- Supervisores y admin pueden registrar seguimientos manuales. Alertas de agotamiento y de farmacias no visitadas recientemente previamente contempladas; **plazos/condiciones exactos aún no aprobados**, y no deben confundirse con caducidad de los estados de producto.
- Sectores geográficos: derivar con límites disponibles; permitir polígonos de zonas comerciales configuradas por admin. No asumir que el sistema ya dispone de todo el dataset de Ecuador.

## 8. Offline, persistencia y seguridad

- Uso principal online; si se pierde conexión, conservar temporalmente las farmacias/visitas pendientes en el dispositivo (según identidad y autorización), y sincronizar **automáticamente cuando la aplicación esté abierta y regrese la conectividad**.
- Estados visibles: «Pendiente de enviar», «Sincronizando», «Sincronizado», «Error de sincronización». Asegurar idempotencia, no duplicar farmacias ni visitas, no borrar registros locales antes de acuse confirmado del servidor.
- Los permisos deben ser aplicados realmente en **Supabase/RLS/backend**, no solo ocultando botones. Un impulsador no puede descargar visitas ajenas mediante API, aunque conozca identificadores. Protección adicional para fotografías privadas.
- Integridad y auditoría en correcciones/fusiones, timestamps confiables, no mostrar credenciales o claves de servicio al cliente.
- Mantener ensayos aislados, respaldos antes de migrar datos, no tocar entornos cloud/productivos ni publicar sin autorización y evidencia de pruebas.

## 9. Áreas aún no decididas (NO inventar)

- Catálogo exacto de actividades, categorías de observación, productos/sabores iniciales y nombres de cadenas.
- Criterios y plazos exactos de seguimiento/alertas de farmacias sin visita.
- Política precisa sobre modificar/cancelar borradores no sincronizados y resolución de conflictos offline.
- Fuente definitiva y licencias de límites político-administrativos nacionales; contratación de tiles si fuera necesaria a escala.
- Datos reales de arranque, cuentas operativas, despliegue y aceptación GPS/cámara física.

## 10. Criterios mínimos de aceptación para desarrollo incremental

1. Perfil de impulsador sin mapa ni rutas/planificación obligatoria en la nueva experiencia.
2. Búsqueda de farmacias por nombre mostrando ciudad y dirección; varias sucursales distinguibles.
3. Farmacia nueva sin aprobación previa; GPS por visita obligatorio y precisión > 50 m advierte/reintenta/permite confirmar.
4. Visita se guarda con producto(s) o actividad(es), admite varias visitas por farmacia; nada cambia marcador maestro automáticamente.
5. Estado de disponibilidad de productos no revisados no se altera; última disponibilidad siempre fechada.
6. Dashboard/mapa solo para roles admin/supervisor con permisos nacionales efectivos; visitantes de campo sin acceso API a datos de visitas de compañeros.
7. Migraciones aditivas y reversible mediante procedimientos documentados; no borrar tablas/usuarios históricos.
8. `npm run build`, `npm run lint`, `npm test` y nuevas pruebas de seguridad/negocio sin regresiones; reportar bloqueos reales, no simular pruebas físicas.

**Prioridad de implementación:** flujo de visita móvil y esquema seguro → integración de catálogos/farmacias → supervisión nacional/mapa y dashboard → offline/exportación/seguimientos → despliegue y aceptación de campo.
