# Impulsador: registro de visitas y refinamiento visual

Implementado en `codex/app-mapeo-2-field-visit-refinement`, con base en `codex/app-mapeo-2-field-mobile-ux` y sus cambios locales completos. Vista previa funcional: [abrir registro](https://127.0.0.1:5485). Solo laboratorio local; no commit, push, despliegue ni cambios en Cloud.

## Antes

El primer paso tenía dos modos visibles: Buscar farmacia y Registrar nueva. Identificar un establecimiento requería escribir y pulsar Buscar. La navegación repetía Nueva visita y Mis visitas. No había un listado automático al iniciar: eso ya se cumplía en la base y se conserva.

Los productos estaban en el segundo paso; actividades, observación y fotos seguían siendo campos editables en el tercero, junto al resumen. Los controles de distinta importancia compartían bordes, redondeo de 8 px y dimensiones similares. Durante esta ronda se encontró además que el menú nativo de WebKit reducía los selectores a 23 px.

## Ahora

La pantalla abre directamente en **Registrar visita**. El primer paso integra la identificación: escribir el nombre muestra hasta tres coincidencias con nombre, ciudad, dirección y cadena. Más coincidencias y Anteriores permiten recorrer todas las sucursales sin convertir la pantalla en un listado extenso. Se mantienen las páginas de 25 del RPC existente; el cambio de página de servidor no omite la coincidencia número 25. Se elige un UUID de forma explícita, también con teclado. Una respuesta atrasada no reemplaza la consulta actual.

Se eliminan el modo, el encabezado y el botón Buscar. **Es un establecimiento nuevo** abre el alta existente. Guardar solo farmacia permanece como opción auxiliar plegada; no reemplaza la visita ni evita su GPS obligatorio.

1. **Farmacia y GPS:** identificar o dar de alta, capturar y confirmar la ubicación de esta visita.
2. **Registro comercial:** productos, variante/presentación, disponibilidad, propuestas, actividades, observación y fotos opcionales.
3. **Revisar y guardar:** resumen completo, miniaturas de las fotos elegidas, Volver, Editar farmacia y GPS, Editar información y Guardar visita. Sin campos comerciales editables en el resumen.

Continuar y Guardar usan el énfasis principal. Volver, Cambiar farmacia y Editar información son secundarios. Quitar foto y otras acciones auxiliares son terciarias. Controles de 4 px de radio, sin sombras ni gradientes, SVG discretos y objetivos táctiles de al menos 44 px en las acciones verificadas. Los selectores mantienen su elemento HTML y selección nativos, con presentación de 50 px comprobada en ambos motores; en colores forzados se restituye la apariencia del sistema.

## Beneficio

Se elimina un botón obligatorio de búsqueda y un modo redundante. El usuario no abandona Registrar visita para identificar la farmacia. Sigue siendo necesario elegir la sucursal, confirmar su GPS y registrar al menos un producto o una actividad: son las condiciones existentes del dominio.

El tercer paso sirve exclusivamente para comprobar y corregir antes de guardar. Cada nuevo guardado conserva su UUID y fecha propios; volver a una farmacia no crea otra ficha. El GPS de la visita no modifica las coordenadas maestras de una farmacia existente.

## Verificación

Los resultados reproducibles se encuentran en [VALIDACION.md](evidence/VALIDACION.md) y sus JSON. Se prueban Chromium/Android y WebKit/iPhone emulados con igual cobertura, según la preferencia del usuario.

- Inicio de sesión y entrada directa en Registrar visita; no hay modo ni botón Buscar.
- Identificación con 31 sucursales ficticias de nombre igual, máximo tres visibles, páginas completas 0/25, selección por UUID con teclado, consultas atrasadas y reintento tras error.
- Alta de farmacia, ficha auxiliar sin GPS, productos y presentaciones exactas, tres estados de disponibilidad, propuesta sin alterar el catálogo, actividades y observación.
- Dos visitas reales del laboratorio a una misma farmacia por motor: UUID y fechas distintos, GPS distintos, historial conserva ambas y maestro sin cambios.
- Fotos opcionales, archivo inválido, quitar/reseleccionar, miniatura en edición y revisión, subida privada y SHA-256 de descarga idéntico al original.
- Guardado offline, recarga offline en la misma pestaña, cierre/reapertura conservando cola y bytes, error controlado de red y reintento con un solo registro servidor por UUID.
- 320, 375, 390, 430 y 768 px en ambos motores; sin desbordamiento horizontal, final del resumen alcanzable, Guardar visible, acciones de 44 px, selectores de 50 px y fuente de campos de 16 px. Teclado representado por reducción de viewport e inset de visualViewport; no es una prueba de teclado físico.
- Administración: recepción de visita/foto, mapa, filtros, navegación y permisos. Comparación PNG antes/después idéntica a 1440 y 390 px con las mismas respuestas de datos.
- Seguridad por lectura: 18 comprobaciones. Esquema: 221 funciones, 203 políticas y 99 configuraciones de tablas/ACL/RLS idénticas al V5 aprobado.

Se reutilizó únicamente el backend móvil desechable existente en `127.0.0.1:5255`, motor `d3affaa6-5ed3-4fb4-ad1b-200254141d81`, base `mapeo_field_mobile_ready`. Las pruebas añaden registros ENSAYO allí. No se modificó el backend administrativo V5 de 5253, Supabase Cloud, Cloudflare ni la aplicación online.

## Archivos y preservación

Solo seis archivos existentes difieren del respaldo de esta ronda:

- `src/features/commercial/VisitForm.tsx`: reorganización de campos, identificación integrada y acciones.
- `src/features/commercial/CommercialWorkspace.tsx`: título directo y navegación contextual.
- `src/features/commercial/VisitReview.tsx`: edición del registro comercial y miniaturas de revisión.
- `src/features/commercial/commercial.css`: jerarquía visual, coincidencias compactas, controles táctiles y limpieza de estilos de búsqueda obsoletos; todas las reglas nuevas dentro de commercial-shell.
- `tests/commercial/domain.test.tsx`: expectativas de los nuevos nombres de pasos/alta; reglas del dominio intactas.
- `eslint.config.js`: entorno Node para las herramientas de esta ronda.

Dos componentes nuevos: `PharmacyIdentifier.tsx` y `FieldIcon.tsx`. Herramientas propias en `tools/visit-focus-lab`; informe y evidencia en este directorio. Auth, dominio, repositorio, sincronizador, IndexedDB, GPS, Storage, historial, dependencias, migraciones y componentes administrativos conservan sus bytes originales.

Respaldo: `.local/recovery/field-visit-refinement/field-mobile-source.tar.gz`, SHA-256 `8969fbae55a727d94040aa38ebaa0daabe01be2a2663a9e1313d0eee25b2ce16`. Restauración verificada de 2042 archivos. Los 15 worktrees preexistentes conservan HEAD, estado y hashes. El worktree nuevo incluye muchos cambios heredados sin commit: el estado Git completo no representa los cambios de esta ronda; el inventario anterior se compara contra el respaldo verificado.

## Riesgos y reversión

Queda pendiente la aceptación en teléfonos físicos: GPS real, cámara nativa, teclado del sistema, VoiceOver/TalkBack y condiciones de red de calle. La emulación no sustituye esas pruebas. El comportamiento de autenticación se conserva: tras cerrar una pestaña se necesita volver a ingresar con conexión para recuperar los pendientes de esa cuenta; la cola y las fotografías permanecen en IndexedDB. Offline solo se identifican farmacias ya consultadas en ese dispositivo o creadas localmente.

El respaldo de la interfaz anterior está servido también en `https://127.0.0.1:5487`. Es otro origen: no comparte la cola de 5485 y no se debe usar como migración de pendientes.

Para revertir en el mismo origen, desde este worktree:

```sh
python3 tools/visit-focus-lab/rollback-ui.py
python3 tools/visit-focus-lab/rollback-ui.py --apply
```

El primer comando solo verifica. El segundo comprueba hashes de la versión entregada y del respaldo, restaura los seis archivos de esta ronda, elimina los dos componentes añadidos y reconstruye el frontend de 5485. Se niega a sobrescribir cambios posteriores. No modifica SQL, Auth, cola, fotos ni otros worktrees. Confirmar antes el envío de pendientes y recargar después; no se fuerza la activación del service worker. El procedimiento fue comprobado en modo de solo lectura; no se ejecutó la reversión.

## Revisión de oficio

Se aplicaron Impeccable y make-interfaces-feel-better, modo full, sobre el recorrido del impulsador en React/CSS existente. Se conservó la identidad azul/pizarra del campo; no se adoptó la paleta verde de administración. No se añadieron fuentes, dependencias ni animaciones.

| Categoría | Evidencia | Resultado |
| --- | --- | --- |
| Tipografía | Cinco anchos × dos motores, texto largo, campos a 16 px, resumen | Legible y sin desbordamiento |
| Superficies | Botones, controles, filas de productos y sucursales, estados seleccionados | Jerarquía y radios sobrios |
| Animación | Código y estados de interacción | Sin animación nueva; revisión a 10% no aplica |
| Iconos | SVG de flechas, alta, cámara, quitar y confirmar | Tamaño 16 px, trazo consistente, ocultos al lector cuando decorativos |
| Rendimiento | Build, consulta diferida, control de respuestas, fotos blob locales | Sin dependencia nueva ni listado visual masivo |

| Severidad | Lugar | Antes | Después | Motivo |
| --- | --- | --- | --- | --- |
| MEDIA | CommercialWorkspace: título/navegación | Captura y dos pestañas equivalentes | Registrar visita y una acción contextual | Aclara la tarea principal |
| MEDIA | VisitForm/PharmacyIdentifier: identificación | Modo Buscar y envío manual de consulta | Identificación integrada, tres coincidencias y elección por UUID | Elimina navegación y pulsación redundantes |
| MEDIA | PharmacyIdentifier: sucursales y carga | Página de resultados sin límite visual de tres | Tres resultados distinguibles, paginación y exclusión de respuestas atrasadas | Reduce carga visual y evita una elección obsoleta |
| MEDIA | VisitForm/VisitReview: pasos | Actividades/fotos editables en el último paso | Registro comercial completo en paso 2; revisión en paso 3 | La confirmación reúne toda la información |
| BAJA | VisitForm: alta auxiliar | Guardar solo ficha a la vista | Opción plegada explícita | Conserva la función sin competir con la visita |
| MEDIA | commercial.css: selectores WebKit | 23 px reales pese a min-height | 50 px reales conservando select nativo | Facilita selección táctil |
| BAJA | commercial.css/FieldIcon: acciones | Radios de 8 px y cajas de importancia semejante | 4 px, acciones principales/ secundarias/ terciarias y SVG discretos | Mejora proporción y prioridad |
| BAJA | commercial.css: filas | Tarjetas repetidas y estilos del modo Buscar | Filas compactas con separadores, sin estilos de búsqueda huérfanos | Reduce ruido y código sin uso |
| BAJA | VisitReview: fotografías | En el mismo paso editable, fuera del resumen | Miniaturas de solo lectura dentro del resumen | Permite comprobar los adjuntos antes de guardar |

Candidatos descartados: retirar Guardar solo farmacia habría eliminado una función existente; rediseñar también administración habría ampliado el alcance sin aportar al registro del impulsador. Ambos se conservaron conforme a la solicitud.

Detector manual ejecutado una vez. Tres colores heredados reportados se conservan intencionalmente para no cambiar alertas, hover contrastado y contorno de miniaturas. El radio de panel de 6 px señalado se sustituyó por el token legado de 8 px; los controles siguen en 4 px. El sidecar de diseño heredado está desactualizado y falta buildPath; se puede refrescar con document en una ronda separada, conservando DESIGN.md. No se repararon metadatos de diseño como efecto lateral.

Veredicto: **Approve** para la vista previa local, con las comprobaciones físicas enumeradas pendientes. No quedan hallazgos accionables de pulido dentro del alcance probado.
