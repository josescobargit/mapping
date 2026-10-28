# APP MAPEO · Refinamiento UX/UI de fase 1

Verificado el 25 de octubre de 2026, America/Guayaquil. Se aplicó exclusivamente el pedido de refinamiento, sin comenzar la fase 2.

## Análisis previo y decisiones

Se revisaron estructura, estilos, perfiles, datos ficticios, las 32 pruebas, la documentación funcional y las capturas de la entrega anterior. También se capturó la interfaz anterior en el navegador a 1440/768/390 px antes del rediseño. El código base de `src/` y las pruebas originales se conservaron como referencia temporal durante el trabajo.

Los formularios, fichas de locales, búsqueda, estados y navegación por fragmentos ya resolvían su cometido demostrativo. Se conservaron. El problema principal era de jerarquía: supervisor y administrador compartían inicio; el mapa aparecía después de las visitas; en móvil la próxima visita estaba detrás de los indicadores.

Se mantuvo el lenguaje `framed-sheet` (semilla original `65903472`) de la guía `design-taste-frontend`, sin volver a sortear estilos ni cambiar arquitectura. Se refinó la identidad existente: marco neutro azulado, hoja blanca, una familia tipográfica del sistema, azul sobrio, estados semánticos y separación textual entre ejecución y verificación. Sin fuentes remotas, imágenes externas, degradados, sombras ni nuevas dependencias.

## Comparación

| Antes | Después |
| --- | --- |
| Supervisor y administrador compartían dashboard | Inicios específicos: resumen operativo, jornada y administración |
| Mapa debajo de las listas | Mapa central con panel de atención contiguo en escritorio |
| Alertas debajo del mapa en vistas estrechas | Atención prioritaria antes del mapa en tablet y móvil |
| Indicadores desplazaban las visitas en móvil | Próxima visita, ventana horaria y acceso al establecimiento primero |
| Navegación de oficina plana | Grupos por tarea y prioridades administrativas diferenciadas |
| Campo dependía del menú completo | Accesos inferiores a jornada, visitas e historial, además del menú |
| Cuatro indicadores comunes | Cumplimiento y pendientes operativos; datos administrativos en su propio inicio |

La información secundaria puede quedar bajo el primer pliegue. Se prioriza que el usuario encuentre su siguiente tarea; no se intenta hacer caber todos los módulos en una pantalla.

## Qué cambió por perfil

**Supervisor.** Visitas programadas/finalizadas, porcentaje de cumplimiento y reportes por revisar en una franja común. Mapa preparado visualmente, sin coordenadas o marcadores, junto a revisión pendiente, implementación parcial e incidencia abierta. Se muestran además implementaciones verificadas y reportes aprobados como cifras distintas. Las visitas y actividades quedan debajo.

El filtro de ciudad es local y transitorio. Actualiza resumen, locales de referencia, visitas y pendientes del dashboard, y también la vista de mapa cuando se visita desde el mismo espacio. Las otras secciones conservan su muestra completa: no se implementó un sistema global de filtros ni permisos.

**Campo.** La próxima asignación programada aparece antes que los indicadores. Se selecciona por ventana horaria de la muestra, no por la hora real del dispositivo. Se mantienen todas las visitas asignadas, las tareas, su estado de revisión y los cuatro indicadores originales. El acceso principal abre la ficha correcta del local. Check-in, check-out, GPS, fotografías y envío siguen pendientes.

**Administrador.** Accesos a usuarios/perfiles, establecimientos, catálogos y formularios. Información de zona horaria, ciudades y estado demostrativo del sistema, con configuración deshabilitada. Los destinos operativos siguen disponibles en un grupo secundario. Se conserva `#/admin/dashboard` como ruta del inicio administrativo.

## Datos y métricas

Se mantienen los tres locales y las tres visitas ficticias. No se añadieron trabajadores reales ni coordenadas. Se incorporó únicamente la relación explícita de ACT-001 con IMP-001 (`implementationId` opcional), ya contemplada en el modelo lógico, para no inferir verificación por coincidencia de local.

- Todas las ciudades: 3 visitas, 1 finalizada, **33%** de cumplimiento, 1 reporte por revisar, 1 implementación parcial, **0 verificadas**, 1 incidencia abierta.
- Quito: 2 visitas, 1 finalizada, **50%**, 1 reporte por revisar.
- Guayaquil: 1 visita, 0 finalizadas, **0%**, sin reportes por revisar, parciales o incidencias en esa selección.
- Cumplimiento = visitas finalizadas / visitas de la muestra seleccionada, redondeado a entero. Una muestra vacía devuelve 0, sin inventar actividad.
- Implementación verificada = instalada y con al menos un reporte aprobado vinculado explícitamente. No se cuentan duplicados ni se equipara finalización de visita a aprobación.

## Componentes y archivos

Reutilizados sin cambios: `Panel`, `Pending`, `DemoButton`, `StatusBadge`, tipos de estado existentes y funciones de formato local. También se conservan `StoresView`, `VisitsView`, `ActivityPreview`, `Reviews` y `Forms`, con la misma lógica de negocio demostrativa.

Extraídos y reutilizados: `VisitRows` (antes dentro de `DemoViews.tsx`) y `MapPlaceholder`. El primero conserva la fila compartida de visita y reporte; el segundo ahora comunica cobertura pendiente sin iconos, marcadores ni simulación cartográfica.

| Archivo | Intervención |
| --- | --- |
| `src/app/App.tsx` | Encabezado, contexto, filtro local, agrupación de navegación, accesos móviles y cierre de menú |
| `src/styles.css` | Tokens, tipografía, espaciado, estados de interacción y composiciones responsive |
| `src/features/DemoViews.tsx` | Conserva vistas existentes y delega los nuevos inicios por perfil |
| `src/features/OverviewPanels.tsx` | Nuevo: `SupervisorOverview`, `FieldOverview`, `AdminOverview` |
| `src/components/MetricStrip.tsx` | Nuevo: franja de indicadores reutilizable |
| `src/components/VisitRows.tsx` | Extraído del componente existente |
| `src/components/MapPlaceholder.tsx` | Extraído y refinado |
| `src/lib/navigation.ts` | Conserva rutas; cambia orden, etiquetas de inicio y grupos por perfil |
| `src/lib/operations.ts` | Nuevo: filtros, métricas derivadas, verificación explícita y próxima visita |
| `src/types/domain.ts` | Relación opcional de actividad con implementación |
| `src/data/demo.ts` | Vínculo ficticio ACT-001 → IMP-001; mismos registros |
| `tests/operations.test.tsx` | 8 pruebas nuevas de regresión |
| `README.md` | Instrucciones actualizadas y referencia a este informe |
| `docs/verificacion-ux/` | Capturas, recorridos, informes y galería |

`tests/demo.test.tsx` se comparó byte a byte con la versión anterior: sin modificaciones. No se cambiaron `package.json`, dependencias, variables de entorno o configuración de compilación.

## Validaciones ejecutadas

Entorno: Node `26.1.0`, npm `11.13.0`.

| Comprobación | Resultado |
| --- | --- |
| `npm run build` | Correcto, TypeScript estricto y bundle Vite |
| `npm run lint` | 0 errores y 0 advertencias |
| `npm test` | **40 pruebas aprobadas**: 32 originales + 8 nuevas |
| Lint visual de fuentes | 0 FAIL / 0 WARN |
| Inspector supervisor, campo, administrador a 1440/768/390 px | 0 FAIL / 0 WARN por perfil |
| Desbordamiento horizontal en esos nueve casos | 0 px |
| Estrés a 320 × 200 px en los tres inicios | 0 FAIL / 0 WARN en la revisión final |

Pruebas nuevas: cumplimiento independiente de aprobación, coherencia de Quito, aislamiento de Guayaquil, selección vacía, verificación explícita sin duplicados, próxima visita sin mutación del origen, representación del filtro y prioridades de los inicios.

En navegador se recorrieron las 23 combinaciones de perfil/vista a 556 px de ancho: sin desbordamiento horizontal ni botones de operaciones pendientes habilitados. Se verificaron los tres valores del filtro, apertura del local correcto desde la próxima visita, los cinco tipos de actividad con envío deshabilitado, configuración administrativa deshabilitada, cierre de menú con Escape, salto al contenido con Enter y foco en `main`, y recarga conservando la ruta. Consola sin errores o advertencias al cierre.

La revisión visual cubrió capturas de escritorio, tablet y móvil de los tres inicios. Se comprobó alineación, legibilidad, jerarquía, estados textuales y ausencia de ubicaciones representadas. El test de ventana muy baja detectó que la barra inferior podía tapar el título: se corrigió pasándola al flujo normal por debajo de 450 px de altura. No quedan fallos abiertos en el inspector. Un aviso inicial clasificaba un resumen textual como gráfico por su nombre de clase; se cambió el nombre a `verification-summary`, acorde a su función, sin desactivar reglas.

Contrastes calculados con los colores definidos: texto principal sobre blanco **13,52:1**, secundario **6,12:1**, enlaces **6,85:1**, advertencia sobre su fondo **5,79:1**, aprobado sobre su fondo **6,31:1**. El inspector no reporta fallos de contraste. No se realizó una auditoría WCAG completa ni prueba con lectores de pantalla o dispositivos Android físicos.

## Capturas y límites

La [galería](verificacion-ux/GALERIA.md) incluye nueve capturas principales, recorridos completos y comparación con la interfaz anterior. Se conserva también `docs/verificacion/` sin sobrescribir las evidencias originales.

Todo sigue siendo **DEMO / SIN DATOS REALES**. No hay sesiones, roles seguros, Supabase, GPS, cámara, persistencia, cartografía, alertas automáticas, aprobación o configuración reales. Los enlaces funcionan para explorar; las operaciones pendientes continúan deshabilitadas. La única información de mapa es un espacio reservado con explicación; no se afirma presencia o ubicación de trabajadores.

Sin publicación, cuentas, servicios externos ni fase 2. La interfaz refinada queda disponible en el código local para revisión y aprobación. Ejecutar `npm run dev` para iniciar la vista previa.
