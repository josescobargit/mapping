# 04 — Arquitectura, seguridad y criterios técnicos

## Arquitectura elegida

- Frontend: React + TypeScript + Vite, diseño mobile-first, PWA (instalación web en Android, HTTPS en producción).
- Backend administrado: Supabase Auth, PostgreSQL, Storage privado y Realtime para eventos de visita y estados.
- Localización: browser Geolocation API durante check-in/out con consentimiento; validación backend usando PostGIS (`ST_DWithin`, distancia en metros). No seguimiento permanente o segundo plano.
- Mapa: Leaflet + proveedor de tiles con política de uso y atribución adecuadas; no asumir acceso gratuito ilimitado a servidores públicos.
- Funciones críticas: RPC/Edge Functions o backend seguro para comprobar permisos, distancias, transiciones de estado, revisión y cierres (no depender solo de validación frontend).
- Git, GitHub, lint, TypeScript estricto, pruebas automatizadas, migraciones SQL versionadas.

## Estructura de repositorio sugerida

```
app-mapeo/
  src/
    app/                 # navegación y layouts por rol
    features/
      auth/ stores/ assignments/ visits/ activities/
      forms/ implementations/ evidence/ reviews/
      incidents/ map/ dashboard/ catalogs/
    components/          # componentes compartidos
    lib/                 # supabase client, helpers, validación
    types/
  supabase/
    migrations/
    seed.sql             # SOLO datos ficticios
  docs/                  # documentación operativa
  tests/
  .env.example           # nombres de variables, sin secretos
```

Esta estructura puede simplificarse durante fase 1; no crear módulos vacíos innecesarios.

## Seguridad no negociable

- No colocar `service_role` ni secretos privados en el frontend. Variables públicas anon key solo con RLS correctamente aplicada.
- Toda tabla con datos de negocio protegida por RLS; definir políticas de lectura/escritura por propietario, supervisor autorizado o administrador.
- No conceder acceso de supervisor basándose únicamente en un parámetro enviado por el cliente; relaciones con `user_zones` y asignaciones existentes.
- Archivo fotográfico en bucket privado. Acceso mediante autorización y URL firmada de corta duración o descarga controlada.
- Endpoints validados, restricciones SQL, manejo de errores y auditoría de cambios de autorización, aprobación, reasignación y excepciones GPS.
- Evitar exponer localización personal innecesariamente. Solo eventos de visita para supervisores autorizados; no rastreo permanente.
- Definir y revisar con la empresa políticas de consentimiento, retención, acceso y eliminación acordes a normativa local antes de datos reales. No emitir juicios automáticos de fraude basados en GPS.
- Al fallar GPS, aceptar solicitud justificada para revisión; diferenciar `gps_valid` de `exception_approved`.
- Fotografías de antes/después se enlazan a implementación/actividad. Validar ambos archivos realmente cargados antes de `submitted`.

## Diseño de datos temporal y geográfico

- DB en UTC (`timestamptz`), UI en `America/Guayaquil`.
- Precisión del GPS almacenada como medición estimada, no evidencia infalible.
- Radio y umbral de precisión configurables por política/PDV; comenzar pruebas sin afirmar un valor definitivo.
- Hora de dispositivo, hora de recepción del servidor y estado de sincronización son conceptos distintos.
- Web app necesita HTTPS fuera de localhost para uso de Geolocation API.

## Calidad

- TypeScript estricto, ESLint y pruebas de componentes/funciones críticas.
- Probar RLS con tres roles y usuarios de dos zonas distintas; validar acceso denegado.
- Casos: check-in fuera de radio, GPS impreciso, sin permiso de GPS, salida sin reporte, fotos faltantes, duplicado de PDV, revisión por usuario no autorizado, autoaprobación, excepción GPS, revisión de versión anterior de formulario.
- Estados diferenciados y mensajes comprensibles en español.
- Probar cámara, GPS, permisos, latencia y batería con teléfonos Android reales antes de producción.

## Costos e infraestructura

- Usar plan de desarrollo y datos ficticios hasta autorización presupuestaria.
- Estimar costos con volumen de fotos, transferencia, usuarios, tiles de mapa, funciones y respaldos; no asumir que hosting es gratuito para producción.
- Configurar límites de tamaño/MIME, compresión de imágenes y caducidad/retención definidas.
