# Fase 1 · Revisión de diseño

Fecha de revisión: 2026-11-06. Dictamen del revisor de acabado: **ship para la revisión local de Fase 1**, sin correcciones visuales materiales pendientes. No constituye aceptación de campo ni certificación de integración con Supabase.

## Alcance y autoridad

Esta entrega es una extensión acotada de la experiencia **Operate** de RC2. El flujo móvil viene prescrito en `ENCARGO_FASE_1.md` y `REQUISITOS_MVP.md`; `PRODUCT.md` y `FASE_1_DISENO.md` explican su contexto. La autoridad visual sigue siendo `src/styles.css`, heredada por `src/features/commercial/commercial.css`. No se introduce una identidad nueva ni se rediseñan las pantallas históricas.

La revisión aplica la excepción de extensión local y petición estrechamente especificada de Impeccable (`reference/new-work.md`, §3). El documenter conserva el sistema existente en extensiones ordinarias; por ello esta pasada registra evidencia en este documento y no crea `DESIGN.md` ni `.impeccable/design.json`. La ausencia previa de esos archivos no bloquea esta extensión ni autoriza inventar una marca o normalizar otros módulos.

## Sistema heredado aplicado

| Regla observada | Fuente y aplicación en el flujo |
| --- | --- |
| Tipografía del sistema | `-apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`; base de 14 px y altura de línea 1.5. Título comercial de 24 px, 22 px en móvil; pregunta de cada paso de 20 px; ayudas de 13 px y etiquetas de pasos de 12–13 px. Se conserva el carácter operativo de RC2. |
| Fondo, tinta y acción | `--ground: #f1f5f7`, `--surface: #ffffff`, `--raised: #f7f9fa`, `--ink: #20303e`, `--muted: #526473`, `--accent: #245f88`. El fondo sitúa la superficie blanca; la tinta destaca la acción principal; el azul conserva selección de resultados, enlaces y foco. |
| Separación y estados | `--border: #e2e8ed`, `--control: #a5b4c0`, `--active: #e3eaee`, `--accent-soft: #eef5fa`. Advertencias y confirmaciones usan los tonos semánticos heredados, con texto que expresa el estado. |
| Material y forma | Superficies planas, bordes de 1 px, contenedor de 8 px de radio y controles de 4 px. El formulario comercial no añade sombras. El indicador de navegación activo es un borde inferior de 2 px, no una sombra. |
| Ritmo y anchura | Contenido de hasta 760 px, campos con separaciones de 20 px, secciones de 16–24 px. En móvil, margen lateral de 12 px y relleno interior de 16 px; las parejas de campos pasan a una columna. |

La aplicación del sistema se concentra en una tarea por paso: **Farmacia y GPS → Productos → Actividad y cierre**. La farmacia elegida y la precisión GPS permanecen visibles como contexto. La búsqueda distingue sucursales por ciudad y dirección; el registro de farmacia nueva está separado de completar una visita. El GPS tiene captura, precisión y confirmación expresa, aviso al superar 50 m y opción de repetir lectura. Los productos requieren selección explícita y disponibilidad; la ayuda indica que lo no revisado queda sin información. El cierre agrupa actividades, observación, fotos opcionales y resumen. No se muestra mapa en la experiencia comercial.

## Evidencia comprobada

Se leyeron las dos hojas de estilo, `VisitForm.tsx`, `CommercialWorkspace.tsx`, `CommercialPreview.tsx`, el registro de producto y los documentos de requisitos y dirección. Se inspeccionaron las siete capturas iniciales y una octava captura suplementaria en `.impeccable/review/`; las siete primeras permanecen sin cambios:

| Captura | Cobertura |
| --- | --- |
| `mobile.jpg` | Paso de productos, disponibilidad seleccionada y navegación anterior/continuar. |
| `desktop.jpg` | Mismo paso con contenedor centrado y anchura máxima. |
| `phone-320.jpg` | Ajuste a teléfono estrecho, texto multilínea y acciones accesibles. |
| `mobile-gps.jpg` | Búsqueda, selección de farmacia y aviso de precisión de 51 m confirmado. |
| `mobile-cierre.jpg` | Actividades, observación, entrada de fotos, resumen y envío deshabilitado en evaluación. |
| `mobile-nueva-farmacia.jpg` | Formulario de alta, aclaración sobre guardar solo ficha y GPS pendiente. |
| `mobile-historial.jpg` | Separación entre registros del dispositivo e historial del servidor, con límites del modo visual explícitos. |
| `mobile-contingencia.jpg` | Captura suplementaria a 390 px CSS: sesión sin verificar, trabajo local condicionado a autorización vigente del dispositivo, envío suspendido y botón «Verificar sesión». Conserva el sistema visual heredado. |

El revisor verificó anchuras de **viewport CSS de 320, 390 y 1440 px**. Las dimensiones de los JPEG difieren por el zoom del navegador: no representan esas anchuras CSS de forma uno a uno. Las capturas muestran adaptación del texto y de los campos sin pérdida material de contenido. A 600 px o menos, los campos dobles se apilan, el estado de cola se alinea a la izquierda y los botones de avance y regreso comparten el ancho disponible. Los pasos mantienen tres columnas, con número y nombre apilados en móvil.

Los controles generales conservan altura mínima de **44 px**. Campos comerciales, filas etiquetadas de checkbox y acciones del formulario tienen mínimo de **48 px**; el checkbox visible es de 22 px dentro de su etiqueta táctil. El foco de teclado de enlaces, botones y campos usa contorno de 3 px en `--accent`, separado 3 px. El enlace de salto enfoca el contenido y cada cambio de paso enfoca su pregunta; los encabezados enfocados por programa no reciben contorno. Los estados activos se exponen mediante `aria-current` o `aria-pressed`, además del tratamiento visual. El regreso conserva el estado React de los campos.

El detector devolvió `[]`. La advertencia de revisión de fuente sobre usar una sombra como indicador de navegación quedó corregida con borde inferior. El revisor de acabado no solicitó más cambios materiales. Esta pasada documental no repitió pruebas automatizadas ni pruebas de dispositivo.

## Evidencia suplementaria · continuidad durante la verificación

La revisión de contingencia detectó un problema de integración: al reintentar verificar sesión, manual o automáticamente, el estado `checking` desmontaba el formulario y perdía sus valores. La corrección conserva el espacio comercial durante `checking` únicamente detrás de la autorización local vigente vinculada a la identidad. Mientras no existe verificación, `sessionUnverified` mantiene suspendida la sincronización. `commercialFieldSessionAllowed` sigue excluyendo una sesión bloqueada, cerrada o verificada con otro rol; no concede una autorización nueva por estar sin conexión.

Se inspeccionaron `src/features/auth/types.ts`, los cambios de `CommercialWorkspace.tsx`, `tests/commercial/continuity.test.tsx` y el resultado `/private/tmp/mapeo-continuity-tests2.log`: **1 archivo y 2 pruebas pasan**. Las pruebas montan componentes reales con React DOM, `AuthController` y `CommercialWorkspace` en happy-dom, con puertos de servicio de prueba. Comprueban la identidad del mismo nodo DOM del campo de nombre y su valor durante el reintento manual y automático, el fallo de verificación y la recuperación de autorización. Esta pasada documental leyó esa evidencia sin volver a ejecutar las pruebas.

El revisor final dio por resuelto el hallazgo y extendió su dictamen **ship** a esta corrección de continuidad, con los límites de integración restantes expresos. La octava captura acredita la presentación del estado de contingencia; las pruebas acreditan la conservación del formulario durante las transiciones ensayadas. Ninguna acredita una sesión real contra Supabase ni comportamiento físico de Android.

La migración de Storage también cuenta con un ensayo adicional bajo el rol no superusuario `supabase_storage_admin`, según la evidencia de backend comunicada en esta entrega. Ese ensayo pertenece a la validación aislada de backend y se mantiene separado de esta aprobación visual; no equivale a integración HTTP con un servicio Supabase.

## Límites de la aprobación

Las capturas corresponden a una **evaluación sintética explícita**: aviso permanente de datos ficticios y ausencia de base de datos, GPS ficticio de 51 m, catálogos de prueba e historial sin registros reales. `CommercialPreview.tsx` rechaza las operaciones de escritura; la interfaz deshabilita guardar farmacia, guardar visita y acciones de envío/historial que requieren servicio. El indicador «Con conexión» informa la conectividad del navegador y no certifica una conexión a Supabase.

Esta evidencia aprueba jerarquía, aplicación del sistema heredado y presentación responsive de la nueva experiencia. No demuestra llamadas HTTP reales a Auth/PostgREST/Storage, persistencia o RLS en un servicio Supabase, sincronización real de fotos privadas ni aceptación de catálogos operativos. La captura física de GPS/cámara, permisos del navegador, comportamiento Android y recuperación de red deben verificarse en teléfonos reales y en un entorno de integración autorizado antes de declarar el producto listo para campo.

No se detectó deriva visual material en el flujo comercial revisado respecto de la tipografía, material y fondo heredados. Los estilos históricos de otros módulos quedan fuera de esta aprobación; no se reparan ni se convierten en reglas nuevas del sistema. No se modificó UI, producto, pruebas ni configuración en esta pasada documental.
