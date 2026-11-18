# Propuesta mínima — filtro de impulsador

**Autorizada expresamente por el usuario el 17 de noviembre de 2026: «Autorizar solo en laboratorio V5». Aplicada únicamente en el motor V5 verificado.** La sección 8 de la solicitud se respetó: el cambio se preparó y permaneció detenido hasta esa respuesta. La evidencia está en `evidence/actor-sql.json`, `actor-contract.json` y `no-actor-compatibility.json`.

## Causa y evidencia

`private.c21_base` contiene un OR que devuelve todos los establecimientos si `visibility='all'`. La condición de impulsador está dentro de las otras ramas de ese OR. El frontend envía `visibility='all'` para conservar la regla de fechas del mapa general. Por eso seleccionar impulsador no restringe los establecimientos en esa modalidad.

Lectura real del laboratorio V5:122 farmacias generales;122 para ENSAYO · Ana Ríos y122 para ENSAYO · Luis Mora con modalidad general. Esa lectura corresponde al diagnóstico inicial descrito aquí. `evidence/filter-contract.json` conserva la comprobación final después del arreglo; la definición original tiene respaldo privado y su hash consta en `evidence/actor-sql.json`. Los filtros Ciudad/Cadena/SKU/Agotado sí se aplican con AND; sus páginas y conteos se auditan por separado.

## Cambio propuesto

Añadir un AND independiente de `visibility` a la función existente `private.c21_base(f jsonb,b jsonb)`:

```sql
AND (NOT f ? 'actor'
 OR p.created_by=(f->>'actor')::uuid
 OR EXISTS (
   SELECT 1 FROM public.commercial_visits actor_visit
   WHERE actor_visit.pharmacy_id=p.id
     AND actor_visit.field_user_id=(f->>'actor')::uuid
 ))
```

Así un impulsador restringe a establecimientos creados o visitados por él. En modalidad general esta pertenencia no se recorta por las fechas, conservando la regla del usuario: el período solo oculta farmacias cuando se activa expresamente «Solo con visitas». En esa modalidad se conserva además la condición existente de visitas del actor dentro del período. La disponibilidad sigue siendo la última revisión conocida del equipo hasta el fin, sin limitarla al actor.

## Compatibilidad y autorización

- Sin actor, el resultado debe ser idéntico al anterior.
- Ciudad, cadena, texto, producto, presentación UUID y disponibilidad conservan sus condiciones existentes y se combinan con AND.
- No se cambian parámetros, respuestas, tablas, índices, RLS, grants ni funciones de autenticación/GPS/campo/offline/fotos.
- Se conserva el propietario de la función. Los RPC públicos mantienen la guardia activa de administración/supervisión antes de consultar la función privada.
- Solo se propone ejecutar en el motor V5 desechable ya existente, propósito `APP_MAPEO_EXPLORER_V5`, base `mapeo_explorer_v5_ready`, pasarela local5253. No Supabase Cloud, V4, otros laboratorios o despliegues.

El SQL concreto para revisión está en `PROPUESTA_IMPULSADOR.sql`, fuera de la carpeta de migraciones. Antes de aplicar se comprobará motor/propósito/base y se respaldará la definición real. La ejecución solo se realizará después de una autorización explícita. Se verificará compatibilidad sin actor, conjuntos completos de ambos actores, fechas, UUID, roles y políticas sin cambios.

## Reversión

Restituir únicamente la definición original respaldada de `private.c21_base` en el mismo motor V5, previa verificación de identidad. Sin borrado de tablas, resets o alteración de RLS. La rama/worktree V5.1 y versiones anteriores permanecen sin editar.
