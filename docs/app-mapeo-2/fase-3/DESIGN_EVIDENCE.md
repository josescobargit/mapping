# Evidencia de diseño — Fase 3

La Fase 3 extiende el mundo vigente «Plano de trabajo claro». No introduce una identidad nueva ni un cambio aprobado del sistema. El usuario confirmó Administración con pestañas Usuarios/Catálogos y Mi cuenta. La documentación de esta pasada se limita a este archivo y a `PRODUCT.md`; `DESIGN.md` y `.impeccable/design.json` se conservan sin regeneración.

## Autoridad y método

Se contrastaron `DESIGN.md`, `.impeccable/design.json` y el contrato `.impeccable/surfaces/src-features-pilot.md` con el código implementado: `src/styles.css`, `src/features/pilot/pilot.css`, `PilotLogin.tsx`, `PilotWorkspace.tsx`, `types.ts` y `repository.ts`. Como referencias incumbentes se leyeron `src/features/commercial/commercial.css`, `src/features/commercial-office/office.css` y sus puntos de integración en `src/features/auth/AuthenticatedApp.tsx`. La extracción procede de esas fuentes; no convierte el brief en evidencia de ejecución.

El contrato declara extensión local precisa, guiada por código, y cita la exención de concept-seed de `reference/new-work.md §3`: «Never run the script for a local extension or a precisely specified narrow request; shape those directly». No hubo comp ni selección de un mundo nuevo. La procedencia Taste de Fase 2 permanece separada; esta pasada no la atribuye a Impeccable.

## Correspondencia con el sistema existente

| Regla incumbente | Evidencia de la extensión | Alcance |
|---|---|---|
| Pizarra, blanco y azul funcional | `pilot.css` usa `var(--ground)`, `--surface`, `--ink`, `--muted`, `--border`, `--control` y `--accent`; no define una paleta propia. | `src/styles.css` conserva fondo `#f1f5f7`, blanco `#ffffff`, tinta `#20303e` y azul `#245f88`. |
| Sistema sans y jerarquía compacta | Hereda la familia de plataforma y cuerpo de 14 px; datos/ayudas de 13 px, títulos de sección de 16 px, pantalla de 24 px y 22 px en móvil. | No hay fuente externa ni voz display nueva. Los nombres de fila usan 14 px. |
| Superficie plana de trabajo | Hoja blanca con borde discreto, filas divididas y pestaña activa con borde inferior de tinta. | No añade sombras, tarjetas flotantes ni motion decorativo. |
| Acciones y campos familiares | Botón principal compartido de tinta, campos blancos con borde de control y foco global azul de 3 px con separación de 3 px. | Controles de radio 4 px, acceso de 8 px y hoja de escritorio de 16 px, siguiendo formas existentes. |
| Reflujo móvil y datos legibles | Dos columnas `minmax(0,1fr)` / `minmax(320px,400px)` con separación de 32 px; a 900 px se apilan y aparece retorno al listado. | A 600 px, hoja sin borde lateral ni esquinas, padding de 20/16 px, navegación en otra línea y filas apiladas. |
| Objetivos táctiles | Campos y acciones compartidas parten de 44 px; las acciones de fila de 38 px en escritorio pasan a 44 px a 600 px. Los enlaces de navegación heredan 44 px globales. | El checkbox visual de 18 px no se canoniza como excepción al objetivo táctil; su área efectiva y manejo físico quedan para revisión y aceptación. |
| Estado explícito | `Notice` distingue resultado (`role=status`) y error (`role=alert`); consultas, listas vacías, operación en curso y acceso denegado tienen texto propio. | La confirmación no depende exclusivamente del color. |

Las separaciones de 32 px y el acceso de ancho máximo de 440 px son decisiones de estas superficies, no nuevos tokens globales. La extensión conserva `The Accent Has a Job Rule`, `The Evidence Is Readable Rule` y `The Flat Work Surface Rule` del sistema documentado.

## Flujos que expresa la interfaz

El acceso pide usuario y contraseña; la recuperación remite a administración. Usuarios permite crear, recuperar, suspender y habilitar cuentas; la contraseña inicial no exige cambio al primer ingreso. Los formularios borran el secreto al enviar y usan campos de contraseña; el listado no muestra contraseñas. Mi cuenta pide contraseña actual, nueva y confirmación, y anuncia el nuevo ingreso tras cambiarla. La navegación administrativa se presenta al administrador y la autorización se comprueba en servidor; ocultar un enlace no constituye el permiso.

Catálogos expone productos, sabores, presentaciones, cadenas farmacéuticas, actividades y categorías de observación. La edición explica la conservación de historia y referencias heredadas. La importación requiere JSON versión 1, validación previa, fuente y casilla de aprobación; la vista previa muestra hasta ocho nombres y advierte el total. El límite es 500 filas y 500 KB (512000 bytes en cliente). `pilot_catalogue_import` valida autorización y contenido y aplica el lote de manera atómica con identificador de operación para reintentos. La casilla expresa la aprobación del operador; no demuestra por sí sola la procedencia externa del archivo. Los ejemplos son ENSAYO y no autorizan catálogos comerciales reales.

La integración utiliza enlaces opcionales en campo y oficina; los estilos compartidos y el comportamiento comercial heredado siguen siendo referencia. El acceso por usuario/contraseña se activa para `pilot-lab`; el cliente conserva la vía OTP para los otros laboratorios.

## Capturas disponibles y límites

Se inspeccionaron como muestras los PNG locales `pilot-users-desktop.png`, `pilot-users-320.png`, `pilot-catalogues-mobile.png` y `pilot-login-390.png`, bajo `.local/l3-20261109/source/evidence/`. Se observa la misma paleta y jerarquía, lista y formulario contiguos en escritorio, apilado móvil, pestañas, campos explícitos y botón principal de tinta. Son capturas de cuentas y catálogos ficticios; no constituyen revisión exhaustiva de todos los estados ni evidencia física Android. Las capturas pueden regenerarse durante las verificaciones; no se fija aquí un dictamen visual independiente.

En el mismo directorio existen capturas de acceso a 320/390/563/768 px, usuarios a 320/563/768 px y escritorio, recuperación, catálogos, Mi cuenta e importación. Su existencia es inventario de evidencia, no un resultado de aceptación por sí misma. La revisión independiente debe emitir su propio dictamen sobre capturas finales, reflujo, foco, errores y uso táctil. No se ejecutó navegador, detector ni una nueva batería de pruebas en esta pasada documental.

## Cierre acotado de verificación

La coordinación del cierre informó un único hallazgo independiente: el aviso de pendiente seguía visible después de alcanzar el estado Sincronizado. Se corrigió en `CommercialWorkspace.tsx` mediante un aviso neutral de guardado que remite a consultar el estado de envío; los estados reales de la cola se conservan. Es una corrección de coherencia entre mensaje y estado, sin cambio del sistema visual. La captura `online-history-private-photo.png` fue regenerada y los tres escenarios de campo volvieron a pasar, según el cierre comunicado. El resultado Taste final comunicado es **0/0**. Esta pasada documental no ejecutó de nuevo esas comprobaciones ni generó capturas.

El dictamen independiente concluyó con disposición `ship`, limitada a la aptitud visual del laboratorio: el único hallazgo P2 quedó resuelto y no se observó regresión; véase [revisión visual independiente](evidencias/revision-visual-independiente.md). El alcance y los resultados de laboratorio se consolidan en `ACEPTACION.md`; ninguna de estas verificaciones aprueba uso físico Android ni el futuro piloto operativo. `PRODUCT.md` conserva sus principios de guardado confirmado y pendiente local inequívocos: esta corrección los cumple y no requiere cambiar el alcance del producto.

## Deriva previa preservada

El sidecar fue generado antes de la última modificación de `DESIGN.md`: `generatedAt` registrado `2026-11-09T23:57:10.990686+00:00`; mtimes observados, 9 de noviembre a las 18:57:54 y 18:58:39 UTC−5, respectivamente. Esa antigüedad ya existía y requiere cautela al interpretar su frescura; no demuestra por sí sola desacuerdo de tokens. También se heredó el estado de ruta de artefacto/build sin configurar informado por la comprobación anterior. No se repararon ni se convirtieron en decisiones de diseño, porque esta es una extensión ordinaria y no hay autorización para cambiar el sistema. El texto auxiliar de 11–12 px ya señalado por `DESIGN.md` continúa como límite incumbente, sin adoptarse para nuevos datos principales.

## Evidencia operativa separada

El diseño no acredita preparación operativa. `server/pilot/identity.mjs` mantiene las operaciones privilegiadas de Auth en servidor, resuelve el alias privado reservado bajo `mapeo.invalid`, exige JWT/autorización para administración y reautentica la contraseña actual antes de invalidar sesiones anteriores. La bóveda de fixtures usa cifrado AES-256-GCM con archivos privados; no se revisaron ni se publican sus secretos.

La recuperación se comprobó con `tools/pilot-lab/recovery.py` y `verify-recovery.mjs`. Los resultados locales `recovery-result.json` y `recovery-functional.json`, bajo `.local/l3-20261109/`, registran 99 tablas con hashes de filas iguales, propietarios/RLS y 11 archivos de Storage idénticos antes de la vinculación deliberada del nuevo entorno y la invalidación de sesiones. Después se verificaron cuatro ingresos Auth por contraseña, mismos UUID, permisos y SHA-256 de foto privada. Son origen y destino aislados con credenciales propias; este resultado no acepta producción.

`ANDROID.md` prepara HTTPS y los casos de GPS ≤50 m / >50 m, cámara, online/offline, cierre/reapertura e idempotencia. Todos los casos físicos siguen pendientes. La cadena HTTPS solo se verificó en loopback, la escucha LAN está deshabilitada y la CA temporal no se instaló en Android ni en el Mac. La simulación de GPS y PNG sintético no se presenta como cámara o persistencia física aprobada. main, RC2, Fase 1.1 y Fase 2 se preservan; no hay commit, push, cloud ni usuarios reales autorizados en esta preparación.
