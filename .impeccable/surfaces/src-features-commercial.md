---
version: 1
slug: "src-features-commercial"
primary_target: "src/features/commercial"
related_targets: ["src/features/commercial/CommercialWorkspace.tsx", "src/features/commercial/VisitForm.tsx", "src/features/commercial/commercial.css"]
---
# Registro móvil del impulsador
Modo Operate. Refinamiento de la interfaz existente de tres pasos. Usuario: iPhone/Safari y Android/Chrome por igual, confirmado en este chat.

THESIS: Cada revisión pertenece a una farmacia y a una presentación exactas; el guardado local y la recepción por el servidor se muestran por separado.
WORLD: Conservar tipografía de sistema y paleta heredada pizarra/azul de campo. No trasladar el escritorio administrativo verde. Refinamiento code-led con dirección fijada por el usuario, sin nueva identidad, imágenes decorativas, dependencias ni animaciones.
QUESTION: ¿Qué farmacia estoy visitando, qué observé y qué falta para guardar y enviar?
FORM: Tres pasos, mismos UUID y catálogo. La selección plegada permite llegar al GPS; contexto visible, productos con sabor/presentación separados, revisión explícita y fotos locales privadas. No nuevo mapa, inventario, estados comerciales o reglas de negocio.
QUALITY: 320/375/390/430/768; controles móviles44px, campos16px, textos envolventes, acciones accesibles con viewport reducido y visualViewport. Navegación/foco, safe areas y reduced-motion. Validación de permisos, maestro GPS, foto privada y offline sin editar Auth/sync/SQL/RLS.
FINISH: Auditoría renderizada previa en ambos motores; QA final, regresiones y conservación de los14worktrees. Las capturas son internas. Distinguir sesiones que duran la pestaña y recuperación tras reautenticación; no prometer acceso offline nuevo al cerrar la sesión. Pruebas emuladas no equivalen a aceptación física.
