# APP MAPEO — Paquete de especificación para Codex

**Estado:** especificación inicial, lista para desarrollo incremental (v1.0 de documentación).  
**Fecha:** 23 de octubre de 2026.  
**Idioma del producto:** español; zona horaria operativa `America/Guayaquil`.

## Cómo utilizar este paquete

1. Copiar los archivos Markdown a la raíz de un repositorio Git de APP MAPEO, conservando sus nombres.
2. Abrir el repositorio en Codex y proporcionar el contenido de `06_PROMPT_MAESTRO_CODEX.md` (o referenciar el archivo).
3. Para comenzar la construcción, ejecutar únicamente la instrucción de `07_PROMPT_FASE_1_CODEX.md`.
4. Revisar los cambios, ejecutar pruebas y aprobar cada fase antes de pedir la siguiente.

## Documentos

- `01_PRODUCTO_Y_ALCANCE.md`: propósito, usuarios, alcance, prioridades y límites.
- `02_REQUISITOS_Y_FLUJOS.md`: reglas operativas, formularios, revisiones, mapas, alertas.
- `03_MODELO_DE_DATOS.md`: entidades, relaciones, estados e integridad.
- `04_ARQUITECTURA_Y_SEGURIDAD.md`: pila técnica, permisos, GPS, fotos y pruebas.
- `05_PLAN_DE_ENTREGAS.md`: roadmap, criterios de aceptación y puertas de calidad.
- `06_PROMPT_MAESTRO_CODEX.md`: instrucciones persistentes para Codex.
- `07_PROMPT_FASE_1_CODEX.md`: primera tarea ejecutable, de alcance limitado.

## Fuente de verdad y cambios

- Las decisiones confirmadas se documentan como **CONFIRMADO**.
- Las recomendaciones técnicas se marcan **PROPUESTO** y se implementan sin contradecir requisitos confirmados.
- Las incógnitas se marcan **PENDIENTE**: no inventar respuestas, usar configuraciones conservadoras y documentar supuestos.
- No conectar servicios de pago ni introducir datos reales de personal sin autorización explícita.

## Definición general

APP MAPEO es una plataforma para registro geográfico de puntos de venta, asignación y validación de visitas de campo, seguimiento de implementaciones, evidencias, aprobación de reportes y supervisión gerencial en Quito y Guayaquil. Inicialmente habrá entre 11 y 30 usuarios en Android personales y corporativos, y supervisores/administradores en web.
