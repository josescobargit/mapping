# 03 — Modelo de datos lógico propuesto

PostgreSQL es la fuente de verdad; datos ficticios para demos. Toda tabla de negocio usa UUID de PK, `created_at timestamptz` y, cuando corresponda, `updated_at`, `created_by`. Fechas almacenadas en UTC y presentadas en America/Guayaquil.

## Entidades

| Tabla | Campos clave propuestos | Relaciones y restricciones |
|---|---|---|
| `profiles` | `id` (FK auth.users), `full_name`, `role`, `supervisor_id`, `active` | usuario con rol enum o catálogo `admin/supervisor/field`; visibilidad por ámbito |
| `zones` | `id`, `city`, `name` | Quito/Guayaquil inicialmente |
| `user_zones` | `user_id`, `zone_id` | permisos territoriales explícitos |
| `chains` | `id`, `name`, `active` | catálogo |
| `brands` | `id`, `name`, `active` | catálogo |
| `products` | `id`, `brand_id`, `sku`, `name`, `active` | SKU único cuando existe |
| `materials` | `id`, `name`, `active` | catálogo |
| `stores` | `id`, `chain_id`, `zone_id`, `name`, `address`, `location geography(Point,4326)`, `active` | índice espacial, no duplicar por visita |
| `store_requests` | `id`, `requested_by`, `proposed_fields jsonb`, `status`, `reviewed_by`, `reviewed_at`, `reason` | solicitud/auditoría |
| `route_templates` | `id`, `name`, `recurrence_rule`, `owner_id`, `active` | planificación recurrente |
| `assignments` | `id`, `store_id`, `field_user_id`, `planned_date`, `window_start`, `window_end`, `route_template_id?`, `status`, `assigned_by` | permisos + historial |
| `assignment_items` | `id`, `assignment_id`, `activity_type`, `product_id?`, `material_id?`, `planned_quantity?`, `notes` | múltiples tareas por visita |
| `extra_visit_requests` | `id`, `requester_id`, `store_id`, `reason`, `status`, `reviewer_id`, `decision_at` | requiere autorización previa |
| `visits` | `id`, `assignment_id`, `field_user_id`, `store_id`, `checkin_at`, `checkout_at`, `status` | una o varias actividades; reglas de solapamiento |
| `gps_events` | `id`, `visit_id`, `kind`, `location`, `accuracy_m`, `distance_to_store_m`, `device_time`, `server_received_at`, `validation_status` | eventos inmutables; no tracking continuo |
| `gps_exceptions` | `id`, `gps_event_id?`, `visit_id`, `reason`, `status`, `reviewed_by`, `reviewed_at`, `decision_notes` | separar excepción de validación GPS |
| `implementations` | `id`, `store_id`, `brand_id?`, `material_id?`, `status`, `installed_at?` | entidad persistente por PDV |
| `implementation_products` | `implementation_id`, `product_id`, `quantity` | detalle vigente |
| `activities` | `id`, `visit_id`, `assignment_item_id?`, `implementation_id?`, `activity_type`, `status`, `notes`, `created_by` | vínculo a visita y opcional implementación |
| `activity_products` | `activity_id`, `product_id`, `planned_qty?`, `actual_qty`, `missing_reason?` | cantidades no negativas |
| `evidence` | `id`, `activity_id`, `implementation_id?`, `kind`, `storage_path`, `uploaded_by`, `captured_at?`, `uploaded_at`, `mime_type` | `before/after/other`, archivos privados |
| `form_templates` | `id`, `name`, `activity_type`, `created_by`, `active` | identidad de formulario |
| `form_versions` | `id`, `template_id`, `version_number`, `status`, `published_at?` | `draft/published/archived`; publicado inmutable |
| `form_fields` | `id`, `version_id`, `field_key`, `label`, `type`, `required`, `config jsonb`, `sort_order`, `condition jsonb?` | validar configuraciones |
| `form_submissions` | `id`, `activity_id`, `version_id`, `status`, `submitted_at` | versión exacta |
| `form_answers` | `id`, `submission_id`, `field_id`, `value jsonb` | campos y tipos validados |
| `reviews` | `id`, `activity_id`, `reviewer_id`, `decision`, `notes`, `reviewed_at` | `approved/observed`; historial append-only |
| `incidents` | `id`, `activity_id?`, `implementation_id?`, `store_id`, `priority`, `status`, `description` | clasificación y vínculo |
| `corrective_actions` | `id`, `incident_id`, `assignee_id`, `due_at`, `status`, `created_by`, `resolution_evidence_id?`, `closed_by?`, `closed_at?` | cierre solo supervisor |
| `audit_events` | `id`, `actor_id`, `entity_name`, `entity_id`, `action`, `changes jsonb`, `occurred_at` | inmutable, datos minimizados |

## Estados separados (NO fusionar)

- **Asignación:** `planned`, `rescheduled`, `cancelled`, `completed`, `missed`.
- **Visita:** `planned`, `checked_in`, `checkout_pending`, `finished`, `exception_pending`, `cancelled`.
- **Actividad/reporte:** `draft`, `submitted`, `observed`, `approved`.
- **Implementación:** `pending`, `in_progress`, `partial`, `installed`, `maintenance`, `removed`.
- **Incidencia:** `open`, `in_progress`, `resolved_pending_verification`, `closed`.

## Reglas de integridad

- No usar el nombre del local como PK.
- Relación de una visita a un PDV, pero un PDV tiene muchas visitas y muchas implementaciones.
- Un formulario publicado conserva versión inmutable; corrección con trazabilidad.
- Al menos un archivo de tipo `before` y otro `after` por implementación reportada antes de enviar como completo; validar en servidor.
- Materiales y productos tomados de catálogos autorizados; no confiar en cantidades del cliente.
- Seguridad RLS por rol y zona/alcance; never use service_role key in browser.
- Consultas GIS e índices apropiados; evitar depender de coordenadas sin validación.
- Datos maestros pueden extenderse a clientes/campañas cuando se concreten.

> Este es el modelo **lógico propuesto**, no un SQL definitivo. Codex debe diseñar migraciones coherentes por fases y documentar cualquier ajuste de normalización.
