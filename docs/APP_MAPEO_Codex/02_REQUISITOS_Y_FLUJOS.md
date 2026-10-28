# 02 — Requisitos funcionales y flujos

## Flujo 1: planificar una visita

1. Supervisor crea ruta recurrente o asignación puntual a uno o varios establecimientos de su ámbito, fecha/ventana horaria y actividades esperadas.
2. Sistema valida permisos, fechas, superposiciones evidentes y referencias de catálogo.
3. Personal consulta su jornada y establecimientos asignados.
4. Visita extraordinaria: personal solicita; supervisor autoriza antes de habilitar el check-in. Solo supervisor/administrador modifica o reasigna visitas. Registrar historial de cambios y motivo.

## Flujo 2: check-in y check-out

1. App solicita autorización de ubicación al iniciar registro; captura latitud, longitud y precisión reportada, hora de evento y hora de recepción del servidor.
2. Servidor valida sesión, asignación autorizada, ventana horaria según regla, distancia geográfica al punto (PostGIS) y precisión/estado de lectura.
3. Radio y umbral de precisión son **configurables**, no asumir que 100 m sea valor aprobado.
4. GPS válido: evento de check-in aceptado. Si falla: generar solicitud de excepción con motivo y evidencias; supervisor decide. Registrar `gps_validado` y `excepcion_aprobada` como resultados distintos.
5. La visita contiene una o varias actividades. El check-out captura nuevo evento GPS y exige reportes completos enviados para revisión. Si GPS de salida falla, habilitar justificación y flujo supervisado; no declarar cierre validado automáticamente.
6. Registrar `server_received_at` confiable; no usar solo reloj de cliente. En caso de desconexión, no afirmar actualización en tiempo real; dejar en estado no sincronizado si esta característica se implementa después.

## Flujo 3: formulario según actividad

Base: identificadores de usuario/visita/PDV automáticos, tipo de actividad, catálogo de productos y cantidades según tipo, estado de percha/exhibición, observaciones e incidencias.

- **Implementación:** marca/producto/material, cantidad planificada y ejecutada, estado, faltantes y motivo, evidencia antes/después por implementación, responsable del local si corresponde.
- **Reposición:** producto, cantidad repuesta, faltantes, estado de perchas, evidencia pertinente. Si la política exige fotos antes/después para una actividad concreta, configurar la plantilla; la regla confirmada obligatoria aplica a implementaciones.
- **Auditoría:** presencia, condiciones, precio visible, estado y fotos según plantilla.
- **Impulsación:** campaña, productos, actividades y resultados declarados, fotos según plantilla.
- **Supervisión:** objeto supervisado, hallazgos, verificación, resultado, correcciones y evidencias.

Formularios configurables: administrador agrega preguntas de texto, número, opciones únicas/múltiples, sí/no, fecha, producto de catálogo, fotografía, firma/nombre cuando aplique. Versionar borrador/publicado/archivado. Una respuesta apunta a versión inmutable. Se pueden aplicar reglas condicionales simples, con validación del servidor. No aceptar campos arbitrarios sin definición ni modificar respuestas históricas en silencio.

## Flujo 4: revisar todos los reportes

1. Actividad completada y evidencias cargadas: `enviada_revision`.
2. Supervisor autorizado consulta planificación frente a ejecución, GPS, antes/después, observaciones e incidencias.
3. Decide `aprobada` u `observada` (con comentario obligatorio cuando se observe). Toda corrección queda versionada/auditada.
4. Un reporte presentado no aumenta el indicador de verificados hasta aprobación.
5. Impedir autoaprobación cuando el revisor sea el autor del trabajo.

## Flujo 5: implementar y corregir

- Una implementación es un elemento persistente del PDV con historial, separado de la visita que la crea o inspecciona.
- Puede quedar `pendiente`, `en_ejecucion`, `parcial`, `instalada`, `en_mantenimiento`, `retirada`; estado verificado solo después de revisión correspondiente.
- Una incidencia puede surgir de visita/actividad/implementación. Alerta automática no implica tarea correctiva automática: el supervisor decide crear acción, fija responsable, prioridad/plazo, y valida cierre con evidencia.
- Nunca equiparar incidencia resuelta con mero cierre declarado por el trabajador.

## Mapa y dashboard

- Inicio: indicadores y mapa simultáneos; capas conmutables PDV/implementaciones, visitas e incidencias.
- Estados de PDV no deben reducir múltiples implementaciones a un estado engañoso: un marcador abre resumen con conteos y pendientes.
- Visitas activas = check-in registrado sin check-out, **no** ubicación actual en vivo del trabajador.
- Filtros combinados: período, ciudad/zona, cadena/local, marca/producto, tipo, usuario/supervisor, estado.
- Indicadores: visitas programadas vs finalizadas, informes presentados vs aprobados, cumplimiento de cantidades, faltantes, incidencias abiertas, pendientes de revisión, tiempo de revisión, cobertura por zona.
- Cada alerta enlaza a ficha relevante y permite acción autorizada; guardar auditoría.

## Catálogo y alta de local

- Administrador gestiona empresas/cadenas/marcas/productos/materiales y datos maestros.
- Campo puede solicitar nuevo PDV con dirección y coordenadas; supervisor autorizado revisa y aprueba o rechaza.
- Prevenir duplicados por nombre normalizado, cadena, dirección y proximidad; permitir decisión humana ante coincidencias.

## Reglas de UI y UX

- Español; formatos de Ecuador, fechas locales derivadas de UTC; estados textuales además de colores.
- Móvil: jornada, visitas, ficha, check-in, formularios por pasos, fotos y cierre, historial personal.
- Web: tablero, mapa, planificación, cola de revisiones, incidencias, catálogos, formularios y administración.
- Mostrar errores recuperables y no perder borradores locales por navegación accidental cuando se implemente persistencia de borradores.
