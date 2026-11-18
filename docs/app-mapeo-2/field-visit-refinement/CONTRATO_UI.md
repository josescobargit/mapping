# Reorganización autorizada de interfaz

Solicitud actual: el flujo gira alrededor de Registrar visita y conserva tres pasos: farmacia/GPS; registro comercial completo; revisar/guardar. No cambia ninguna regla del dominio ni contrato de backend.

Se conservan UUID de farmacia/visita, fechas, captura y confirmación GPS, disponibilidad por presentación, propuestas, actividades válidas, observación y fotos opcionales. Se reutiliza el mismo validateSubmission al avanzar desde registro comercial y al guardar: una visita necesita al menos un producto revisado o una actividad. Solo se adelanta la presentación de su validación, porque las actividades ahora se completan antes del resumen.

La identificación usa el mismo repositorio y RPC de búsqueda por nombre, páginas de25y elección explícita por UUID. La UI muestra3coincidencias y pagina sin fusionar sucursales. Ninguna coincidencia se elige por GPS o automáticamente. Crear nuevo requiere acción explícita y el formulario existente. Guardar solo ficha se mantiene como opción auxiliar plegada, fuera de la acción principal de registrar visita.

Backend de pruebas reutilizado: motor móvil desechable d3affaa6-5ed3-4fb4-ad1b-200254141d81, propósito APP_MAPEO_FIELD_MOBILE_UX, pasarela5255. Las nuevas visitas son ENSAYO. No SQL, Auth, RLS, Storage, sincronizador, IndexedDB, dependencias o código administrativo modificados. Las pruebas agregan datos ficticios al laboratorio móvil existente; ningún dato a V5 administrativo5253 ni a Cloud.
