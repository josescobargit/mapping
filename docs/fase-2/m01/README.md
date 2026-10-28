# Antecedentes de M01

**El lote fue revisado, ampliado por autorización explícita y aplicado el 26-10-2026.**

Este directorio conserva los borradores previos. No son la fuente ejecutable vigente ni deben aplicarse de nuevo. El `.down.sql` histórico no corresponde al alcance de supervisión incorporado y no debe ejecutarse.

- Implementación, decisiones, resultados y reconstrucción: [M01_IMPLEMENTACION](../M01_IMPLEMENTACION.md).
- Migraciones canónicas: [núcleo](../../../supabase/migrations/20261026064421_core_identity_scope.sql) y [supervisión/administración](../../../supabase/migrations/20261026161000_identity_administration_supervision.sql).
- Runner vigente: [run-local.mjs](../../../supabase/tests/run-local.mjs).
- Pruebas SQL vigentes: [identity_scope.sql](../../../supabase/tests/identity_scope.sql).

El borrador del núcleo se reutilizó corrigiendo supuestos de membresías/ownership propios de CLI que no se cumplían en Compose. Las políticas de lectura de equipo/zona y las RPC administrativas se incorporaron al segundo archivo M01 por la autorización más reciente. Las fuentes ya aplicadas se conservan con checksum y no se editan.
