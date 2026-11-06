# APP MAPEO 2.0
<!-- impeccable:product-schema 1 -->

## Platform
web

## Users
Impulsadores que visitan farmacias físicamente, principalmente con teléfonos Android. Supervisores y administradores consultarán resultados nacionales en fases posteriores.

## Product Purpose
Registrar farmacias y visitas de impulsación en Ecuador: productos/sabores revisados, disponibilidad, actividades, observación y fotos opcionales. No medir ni inferir ventas.

## Operating Context
Internet proporcionado al equipo. Guardado temporal en el dispositivo ante emergencias; envío automático al recuperar conexión mientras la aplicación permanezca abierta y la identidad esté autorizada.

## Capabilities and Constraints
La Fase 1 implementa el flujo móvil de tres pasos, sin mapa de campo ni asignaciones obligatorias. GPS confirmado obligatorio por visita; precisión mayor de 50 m requiere advertencia y confirmación. La ficha maestra conserva su ubicación independientemente de visitas posteriores. Campo consulta farmacias nacionales y únicamente visitas propias. Roles y permisos se validan en servidor. RC2 se conserva en rutas separadas. Catálogos reales y categorías definitivas no están definidos. Autenticación RC2 temporal, solo pruebas aisladas; usuario/contraseña requiere una migración posterior.

## Evidence on Hand
Requisitos confirmados: docs/app-mapeo-2/REQUISITOS_MVP.md. Código base RC2 1e208e7e4fb5e273274bb129d126c92a5a95ce55. No hay catálogos reales autorizados ni aceptación física de GPS/cámara.

## Product Principles
- Una visita guarda lo observado, sin completar datos que no se revisaron.
- Guardado confirmado y pendiente local deben ser inequívocos.
- La cercanía no demuestra duplicación.
- Proteger historia, identidad y fotografías.
