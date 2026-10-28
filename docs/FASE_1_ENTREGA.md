# Entrega de fase 1 · APP MAPEO

Fecha de verificación: 25 de octubre de 2026, America/Guayaquil.

## Alcance realizado

Se leyó el README original y los documentos 01–06 antes de ejecutar exclusivamente el prompt 07. El repositorio solo contenía `.git`, sin commits ni código que preservar. Los ocho documentos del ZIP se conservaron sin modificar en `docs/APP_MAPEO_Codex/`; el README de la raíz es nuevo y técnico.

React + TypeScript estricto + Vite, navegación por fragmentos, tres perfiles ilustrativos, 5 destinos de campo y 9 destinos de oficina por perfil. Se incluyen vistas de muestra de locales, jornada, visitas, historial, reportes, catálogos, usuarios y plantillas. El formulario es una vista previa con cinco tipos de actividad, no un editor configurable ni un flujo operativo. Ninguna acción de negocio modifica datos.

Los estados se representan por separado. El ejemplo VIS-001 finaliza, ACT-001 sigue en revisión e IMP-001 está parcial. Indicadores globales derivados: 3 visitas programadas, 1 finalizada, 1 reporte presentado, 0 aprobados y 1 pendiente de revisión. Campo ve 2 visitas ficticias de Quito.

## Decisiones y supuestos

- Se mantuvo el alcance local: no registro de Sites, publicación, Supabase ni servicios de aplicación externos. Solo se descargaron dependencias necesarias desde el registro npm.
- Mapa pendiente para no añadir Leaflet, coordenadas inventadas o consumo de tiles en una entrega de navegación.
- No se instala SDK de Supabase todavía. `.env.example` contiene solo nombres de variables futuras vacías y no se consume desde la app.
- Sin persistencia, ni siquiera `localStorage`: las ediciones del formulario son transitorias y se descartan al salir, con aviso visible. No se presenta esto como borrador recuperable.
- Sin PWA instalable ni modo offline en esta fase; forman parte de la evolución técnica, sin prometer una aplicación offline en el MVP.
- Perfiles y ámbitos demostrativos son selección de UI, sin autenticación o autorización efectiva. No se crearon cuentas, claves, migraciones o políticas SQL.
- Datos, locales, productos y materiales son ficticios y se concentran en `src/data/demo.ts`. Los nombres no son marcas comerciales; no hay personas ni direcciones reales.
- No se encontró conflicto bloqueante. Radios GPS, precisión, retención, delegaciones, proveedores y presupuesto siguen pendientes de definición y validación.

## Diseño y revisión visual

Guía utilizada: `design-taste-frontend`, modo app. Dirección `framed-sheet`, semilla `65903472`, sin redibujos. Marco azul grisáceo, hoja blanca, azul sobrio en enlaces y ventanas horarias; tipografía del sistema conservada para trabajar sin fuentes externas. No se creó un logo comercial: se usa el nombre textual del producto.

La pregunta principal de la jornada es «¿Qué visitas tengo y qué trabajo está por revisar?». Dashboard distingue planificación, ejecución y aprobación. Directorio y fichas responden qué local y qué implementaciones se consultan. Revisiones muestra qué reporte requiere decisión. Las vistas restantes explican la estructura y el flujo futuro correspondiente, sin acciones funcionales de fases posteriores.

El elemento propio del producto es la fila de visita que conserva juntos, pero separados, el estado de la visita y el del reporte. En la ficha/revisión se añade el estado de implementación. No se reduce el PDV a un estado único.

Se inspeccionaron dashboard y jornada a **1440, 768 y 390 px**. Primera inspección: aviso de texto pequeño; se aumentaron las etiquetas a 13 px y se añadió el nombre de APP MAPEO en la barra móvil. Resultado final en ambas pantallas: **0 FAIL / 0 WARN**. Se revisaron las capturas: bordes alineados, indicadores coherentes, sin superposición, menú plegado en móvil y listas adaptadas. No se aplicaron excepciones al inspector. Esta revisión no equivale a una auditoría completa WCAG ni a un piloto Android.

Capturas e informes en `docs/verificacion/`: `dashboard-{desktop,tablet,mobile}.jpg`, `jornada-{desktop,tablet,mobile}.jpg`, `dashboard-inspeccion.json`, `jornada-inspeccion.json`.

## Verificaciones

Entorno: Node `v26.1.0`, npm `11.13.0`.

| Verificación | Resultado |
| --- | --- |
| `npm run build` | Correcto: TypeScript estricto y bundle Vite |
| `npm run lint` | Correcto: 0 errores, 0 advertencias |
| `npm test` | 32 pruebas aprobadas |
| `npm run dev -- --port 5173 --strictPort` | Inicia localmente; HTTP 200 en `/` |
| Inspector de estilos fuente | 0 FAIL / 0 WARN |
| Inspector visual dashboard y jornada | 0 FAIL / 0 WARN en 1440/768/390 px |

Pruebas automatizadas: 23 combinaciones de ruta/vista (5 campo + 9 supervisor + 9 administrador), rutas inválidas, identificador de ficha, relaciones y ventanas de fixtures, métricas incluyendo ceros, estados diferenciados, selección de ejemplos de campo, local fuera de la muestra, acciones deshabilitadas y conversión UTC con cambio de día.

Comprobaciones interactivas en el navegador local: entrada y cambio de los tres perfiles; navegación por todas las secciones; búsqueda de Guayaquil y búsqueda sin coincidencias; ficha sin implementaciones; los cinco tipos de actividad; envío deshabilitado; descarte del texto demo al abandonar y volver al formulario; cierre del menú con Escape y recarga conservando la ruta. Consola sin errores ni advertencias al cierre. No se ejecutaron operaciones reales.

Durante la preparación se corrigieron un import sin usar y advertencias de dependencias de efectos/Fast Refresh. El sandbox bloqueó inicialmente el acceso al registro npm, la apertura del puerto y el inicio de Chrome; las comprobaciones se completaron después con los permisos locales correspondientes. No quedaron verificaciones de fase 1 bloqueadas.

## Archivos creados

No había archivos de código previos que modificar. Archivos nuevos de implementación y configuración:

- `package.json`, `package-lock.json`, `.gitignore`, `.env.example`, `index.html`, `tsconfig.json`, `vite.config.ts`, `eslint.config.js`.
- `src/main.tsx`, `src/styles.css`, `src/app/App.tsx`.
- `src/components/Primitives.tsx`, `src/components/StatusBadge.tsx`.
- `src/data/demo.ts`, `src/features/DemoViews.tsx`.
- `src/lib/format.ts`, `src/lib/navigation.ts`, `src/types/domain.ts`.
- `tests/demo.test.tsx`, `README.md`, este informe y evidencias de verificación.
- Documentos originales `README.md` y `01`–`07` dentro de `docs/APP_MAPEO_Codex/`.

`node_modules/`, `dist/`, los metadatos temporales de TypeScript y `.taste-skill/` están ignorados en Git. No hay commits, pushes ni despliegues realizados por esta entrega.

## Pendiente, sin iniciar

Se detiene el desarrollo al completar la fase 1. La siguiente fase requiere aprobación explícita: migraciones, catálogos persistentes, Supabase Auth, RLS con pruebas negativas por rol/zona y gestión real de PDV. GPS, evidencias, revisiones, formularios configurables, mapa, exportación y piloto Android quedan en sus fases respectivas del plan original. No se afirma que ninguna de esas capacidades funcione con esta demo.
