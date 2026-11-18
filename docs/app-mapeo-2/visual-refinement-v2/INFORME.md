# APP MAPEO 2.0 — Refinamiento visual v2

La ronda está implementada en **`codex/app-mapeo-2-visual-refinement-v2`**, sin commit, push ni despliegue. Conserva la primera versión visual y la funcionalidad existente. La revisión independiente aprueba el ámbito visual/estático; no constituye aceptación operativa de campo.

## Vista previa y alcance

Vista previa local: **https://127.0.0.1:5465**. El acceso cómodo **http://127.0.0.1:5261** redirige a ella. Se abre Chrome con una cuenta ficticia administrativa y un contexto temporal que acepta exclusivamente el certificado de ensayo; no se instala una CA en el sistema. No publicar credenciales ni usar cuentas reales.

Worktree: `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refinement-v2`.

Se aisló rama, worktree, compilación y origen del frontend. Se reutiliza el backend desechable local `APP_MAPEO_VISUAL_PREVIEW` de `127.0.0.1:5251`, con Auth, PostgREST y Storage reales. Las pruebas añadieron registros **ENSAYO** a ese laboratorio, sin reescribir registros previos. No se creó otro backend ni se modificó su configuración, y no hubo operaciones en Supabase Cloud o Workers online.

## Cambios implementados

- Marcadores neutrales con objetivo táctil de 44 px; grupos diferenciados con contador y objetivo de 48 px. Coalescencia de símbolos cercanos sin dispersión de coordenadas ni fusión de UUID. Sus sumas conservan los grupos disjuntos del servidor.
- Exploración paginada de agrupaciones, incluso farmacias independientes con el mismo GPS; acercamiento, teclado/toque, foco y retorno a la fila seleccionada. La exploración filtra por los límites originales para no mezclar registros de huecos del rectángulo combinado.
- Selección persistente mediante anillo y `aria-pressed`; dos pulsos breves exclusivamente en la farmacia localizada. Centrado discreto, sin animación con `prefers-reduced-motion`.
- Capas flotantes: cartografía clara OSM y activación real de contornos locales existentes. Se conservan atribuciones y funcionamiento de las teselas.
- Disponible verde/círculo; Agotado coral/rombo; No comercializa gris frío/cuadrado; Sin información neutro/círculo hueco. El mapa general sigue neutral hasta elegir producto/sabor; consultas y cálculos comerciales permanecen intactos.
- Skeletons de actividad, altas/listado, ficha, visita e historial, indicadores y dashboard. Animación finita; carga, vacío y error distintos. Un fallo de indicadores muestra guiones y reintento, nunca ceros ficticios.
- Dashboard conserva barras apropiadas para comparar; cifras accesibles, símbolos y acciones de filtro explícitas. Retroalimentación discreta solo en elementos accionables. Los KPI estáticos conservan su carácter informativo.
- Historial con fechas semánticas y recepción siempre etiquetada; tabla comparable en escritorio, filas compactas en móvil. Formulario de campo, GPS, sincronización y fotos privadas no se modificaron.

## Auditoría, comparación y revisión

- Auditoría previa y decisiones: [AUDITORIA.md](AUDITORIA.md).
- Comparación y capturas por pantalla/ancho: [COMPARACION.md](COMPARACION.md).
- Revisión independiente y límites: [REVISION_INDEPENDIENTE.md](REVISION_INDEPENDIENTE.md).
- Skills, avisos de diseño y opciones descartadas: [SKILLS_Y_DISENO.md](SKILLS_Y_DISENO.md).
- Medidas y metodología: [RENDIMIENTO.md](RENDIMIENTO.md).

Las capturas antes/después se regeneraron con el mismo conjunto de ensayo: 56 farmacias, 80 visitas, 2 impulsadores y 36 combinaciones disponibles. No se presentan como métricas comerciales reales. Hay capturas a 320, 390, 768 y 1440 px y estados adicionales de carga, vacío y error. La captura adicional OSM real obtuvo 15 respuestas HTTP200; las comparaciones repetibles bloquean esas teselas intencionalmente.

## Validación

| Comprobación | Resultado |
|---|---|
| Suite existente + conservación/paginación de agrupaciones | **290/290** pruebas, 20 archivos |
| Recorridos de navegador Chromium y WebKit iPhone emulado | **26/26** casos, 53,8 s |
| ESLint y TypeScript | Sin errores |
| Compilación Vite modo pilot-lab | Correcta; dos avisos heredados documentados |
| Roles admin/supervisor/field/anónimo, RPC y fotos privadas | Autorización/denegación real comprobada; foto autorizada coincide por SHA-256 |
| Formulario online y offline | Guardado y recuperación de sincronización con UUID conservado, en ambos navegadores |
| Búsqueda, filtros UTC−5, recepción/fecha de visita y visita exacta | Comprobados |
| Farmacia sin coordenadas, grupos y selección compartida de GPS | Comprobados, sin inventar ubicación |
| Teclado, menú, Escape, regreso y foco | Comprobados |
| Toque de cada contador desde área visible del mapa | Comprobado en WebKit emulado; el test desplaza el mapa por encima de la barra fija antes de tocar |
| 14 pares antes/después y cuatro anchos | Métricas iguales y sin overflow horizontal |
| Contraste de texto de marca/estados | Todos ≥4,5:1; mínimo 4,83:1 |
| Inspector instalado | 0 FAIL / 0 WARN, con excepción explícita por teselas bloqueadas |
| Detector Impeccable | 8 avisos advisory conservados y explicados; sin hallazgos bloqueantes |
| Revisión independiente | **Approve visual/estático**, con límites físicos explícitos |

Pruebas funcionales no sustituidas por capturas. Evidencias: `evidence/logs`, `evidence/browser-results.json`, `evidence/security.json`, `evidence/contrast.json` y `evidence/preservation.json`. Se conserva un log intermedio que documenta la corrección del procedimiento de toque; el resultado final completo está en `evidence/logs/browser-final.txt`.

## Rendimiento

El total gzip de JS/CSS pasa de 342805 a 346386 bytes: **+3581 bytes**, sin dependencias nuevas. El mapa autenticado queda en el mismo orden de magnitud (mediana 838,2 → 826,1 ms); tres muestras locales no prueban una mejora estadística de carga. La nube sintética de 1000 entradas reduce símbolos DOM de 1000 a 1 agrupación correcta, con render mediano 67,3 → 22,6 ms. El caso de 5000 farmacias agrupadas pasa de 102,7 a 29,8 ms. No se extrapola a teléfonos o concurrencia nacional. El detalle completo y el costo de 1000 puntos aislados están en RENDIMIENTO.md.

## Riesgos y pendientes

1. **Mapa oscuro**: pendiente de autorización de un proveedor concreto con licencia, atribución, cuota, costos y condiciones verificados. No se aplican filtros CSS ni se ofrecen controles falsamente habilitados.
2. **Densidad**: pendiente de definir por separado coordenadas de farmacias únicas y visitas. Los centroides agregados actuales no sirven como heatmap fiel. Hacen falta contrato, límites de consulta y evaluación de implementación/proveedor/dependencia antes de incorporarlo; nunca se interpretará como ventas.
3. **Series temporales**: no se añade una serie o área sin contrato agregado. Las barras actuales conservan las unidades y valores existentes.
4. **Validación física y asistiva**: Android/iPhone reales, GPS/cámara físicos, VoiceOver/TalkBack y revisión manual de movimiento a 10 % siguen pendientes. La emulación no acredita esas condiciones.
5. **Bundle heredado**: chunk autenticado >500 kB e importación dinámica inefectiva de cityCartography. Se documentan sin silenciar avisos ni cambiar autenticación fuera del alcance.
6. **Entorno local**: la vista previa requiere el laboratorio desechable ya activo y el Mac encendido. No es una publicación ni una URL de producción. No se modificaron Worker online, Cloud, migraciones, roles, RLS, autenticación, GPS o fotos privadas.

## Recuperación y reversión

El respaldo de código previo se creó **antes de editar**, con 1583 archivos y sus cambios sin commit:

`/Users/joseescobar/Documents/NEXXT/.local/recovery/visual-refinement-v2/source.tar.gz`

SHA-256: `b527373eb543b6027b4c49ab7070f86deca1affa6991a3e282d3241f16c551d1`.

El manifiesto, diff binario, estado Git y lista de worktrees están junto al archivo. Se verificaron cada entrada del tar y los 1583 archivos del worktree anterior. Es respaldo de código; no contiene ni sustituye un respaldo de base de datos, fotos o secretos de Cloud.

Para verificar nuevamente, desde el worktree v2:

```sh
python3 tools/refinement-lab/preservation.py
```

Para volver a la versión anterior no hace falta reescribir archivos: usar el worktree intacto `/Users/joseescobar/Documents/NEXXT/.local/git-delivery/app-mapeo-2-visual-refresh` y su vista previa `http://127.0.0.1:5251`. Cerrar la ventana Chrome de esta ronda y detener únicamente los procesos `tools/refinement-lab/preview.mjs` y `tools/refinement-lab/serve.mjs` después de identificar su comando/PID; los PID están en `.local/visual-refinement-v2`. No detener el backend compartido, no usar `reset --hard`, `clean`, borrado de volúmenes ni operaciones cloud.

Si se necesita reconstruir desde el tar, verificar primero su SHA y extraerlo únicamente en un directorio nuevo y vacío. Comparar sus archivos con `manifest.json` antes de usarlo. La versión anterior sigue intacta y es el primer camino de reversión. Esta ronda permanece sin commit/push/despliegue para revisión.
