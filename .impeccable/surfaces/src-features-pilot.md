---
version: 1
slug: "src-features-pilot"
primary_target: "src/features/pilot"
related_targets: ["src/features/auth/client.ts", "src/features/auth/AuthenticatedApp.tsx", "src/features/commercial/CommercialWorkspace.tsx", "src/features/commercial/VisitForm.tsx", "src/features/pilot/pilot.css", "src/features/commercial-office/CommercialOfficeWorkspace.tsx"]
---
# Acceso y administración comercial
Modo: Operate. Extensión del mundo documentado en DESIGN.md. El usuario confirmó Administración con pestañas Usuarios/Catálogos y Mi cuenta.

THESIS: Una identidad estable conserva sus registros y pendientes al cambiar su contraseña; un catálogo se configura sin reescribir observaciones históricas.
OWN-WORLD: Mantener sistema sans, paleta pizarra/blanco y azul funcional, formularios explícitos y superficies planas.
STORY: Ingresar con usuario/contraseña; administración crea o recupera una cuenta, configura un catálogo o revisa una importación; cada persona puede cambiar su contraseña.
FIRST VIEWPORT: Acceso centrado con dos campos. Administración ofrece pestañas y lista junto a formulario; Mi cuenta muestra solo contraseña actual/nueva y confirmación. Móvil apila las mismas acciones con retorno claro.
FORM: Code-led, extensión precisa del sistema existente, sin comp ni nueva identidad. Exención de concept-seed: reference/new-work.md §3, «Never run the script for a local extension or a precisely specified narrow request; shape those directly». Se conserva la procedencia Taste de Fase 2 separada, sin atribuirla a Impeccable.
QUALITY BAR: datos primarios ≥13 px; controles móviles ≥44 px; contraseñas ocultas y nunca persistidas en frontend; estados de carga/error/vacío/resultado claros; tabla y formulario accesibles a 320/390/768/1440; importación con revisión antes de aplicar y fuente aprobada; no datos comerciales reales ni aceptación física inventada.
FINISH: revisión independiente y documentación del alcance; las capturas son datos ficticios y no equivalen a aprobación para campo.

## Extensión online del 10 de noviembre de 2026
Misma identidad Operate; despliegue nuevo autorizado en Cloudflare/Supabase. Login y pie identifican piloto privado con datos ficticios y aceptación física pendiente; safe-area y campos táctiles evitan zoom accidental. Cámara y galería son controles nativos independientes. Se exige claridad entre pendiente local y recepción del servidor, incluidas fotos tras recarga offline. Las capturas actuales provienen de la URL workers.dev real con Auth/PostgREST/Storage cloud; GPS y fotos son sintéticos. Android/iPhone físicos no se aceptan mediante estas capturas. No se cambia el mundo visual ni se implementan apps nativas. La documentación y revisión online se registran en docs/app-mapeo-2/online.
