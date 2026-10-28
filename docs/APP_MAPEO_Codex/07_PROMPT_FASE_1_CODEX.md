# Prompt de ejecución — Fase 1 de APP MAPEO

Lee el `README.md` y los documentos `01` a `06` de este repositorio. **Implementa únicamente la Fase 1: esqueleto del frontend y navegación demostrativa.**

## Objetivo

Dejar funcionando localmente una aplicación React + TypeScript + Vite con diseño responsive, preparada para conectar Supabase después, **sin** cuentas externas, datos reales, autenticación real, geolocalización real ni almacenamiento real.

## Tareas

1. Comprueba el estado del repositorio y las versiones disponibles de Node/npm. No sobrescribas archivos existentes sin explicar cambios.
2. Inicializa el proyecto si está vacío, con TypeScript estricto y scripts `dev`, `build`, `lint` y `test` si se configura runner.
3. Crea layout móvil de personal de campo con navegación a: `Mi jornada`, `Mis visitas`, `Punto de venta`, `Registrar actividad`, `Mi historial`.
4. Crea layout de administración/supervisión con navegación a: `Dashboard`, `Mapa`, `Planificación`, `Locales`, `Revisiones`, `Incidencias`, `Formularios`, `Catálogos`, `Usuarios`.
5. Incluye dos o tres locales y actividades totalmente ficticios, claramente rotulados **DEMO / SIN DATOS REALES**.
6. Implementa componentes y tipos base para estados diferenciados de visitas, actividades e implementaciones. Los botones sin backend deben indicar simulación o estar deshabilitados, no fingir guardado.
7. Añade un mapa de demostración solo si se puede integrar sin añadir complejidad innecesaria; en caso contrario, muestra vista de mapa pendiente con explicación.
8. Crea `.env.example` sin claves y README de cómo iniciar el frontend, convenciones, y próximos pasos.
9. Verifica `npm run build`, `npm run lint` y pruebas configuradas; reporta resultados y corrige errores.

## Estilo

Profesional, fondo claro, azul sobrio, navegación clara, tarjetas bien espaciadas, etiquetas legibles, responsive y accesible. Interfaz completamente en español y sin clichés decorativos. No incluir logos o marcas comerciales inventadas.

## No hacer en esta fase

- No crear Supabase ni aplicar migraciones; no añadir credenciales.
- No implementar roles seguros, GPS, cámara, check-in, revisión o Realtime todavía.
- No desplegar a producción, no comprar servicios.
- No afirmar que los mockups están conectados.

## Entrega esperada

Estructura de carpetas, app ejecutable, componentes de navegación, vistas de ejemplo, instrucciones de ejecución, lista de archivos creados/modificados y resultado de verificaciones. Detente cuando Fase 1 esté terminada y espera una siguiente orden.
