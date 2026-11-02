# ESTADO · ARKAPHOTO

Sesión: ARKAPHOTO — organizador de lotes · Versión: v0.27.0 · Última migración: 18 (`supabase/18_miniaturas.sql`) · Actualizado: 2026-10-29

## 1. Qué es
Organizador personal de imágenes de un generador. Sube lotes `<ts>-<hash>-<seq>.<ext>` (seq 1–32), detecta posiciones faltantes, las trae de una ruta pública (AWS) y guarda todo en Supabase Storage. Un solo usuario.

## 1.4 Decisiones
- 2026-10-30 · Tamaño del lote (sustituye a "bloques de 16"): potencia de 2. Se sondea la ruta pública con HEAD en orden 32 → 16 → 8 → 4 → 2; la primera que existe fija el tamaño; si ninguna, 1. Nunca por debajo de pow2(máx subido). Resultado en `arkaphoto_lotes.tamano` + `sondeado_en`; sin sondeo se asume pow2(máx subido) y se marca con "?". `config.rango` queda sin uso.
- 2026-10-29 · Copias "(n)": mismo tamaño que la original → se ignora; sin original → se procesa con nombre limpio; tamaño distinto → se conserva la original y se marca para revisar.
- 2026-10-29 · Bucket: Supabase Storage **privado** (v0.3.0; antes público). Lectura con URLs firmadas de 1 h; escritura solo del dueño. R2 si crece el volumen.
- 2026-10-29 · Prioridades de seguridad acordadas: lista blanca → cabeceras/Deployment Protection → bucket privado → hosts permitidos → respaldo del bucket (fuera del stack, pendiente).
- 2026-10-29 · Login: el paso del código solo aparece si el correo existe en Supabase Auth; el servidor responde 404 explícito (decisión de Hugo: UX sobre anti-enumeración, un solo usuario). Los usuarios se dan de alta en Authentication → Users.
- 2026-10-29 · Este proyecto Supabase no otorga DML por default a `authenticated`/`service_role`; toda migración lleva grants explícitos (mig 04 fijó también los default privileges).
- 2026-10-29 · Menú de 5 secciones (#inicio, #galerias, #carga, #urls, #admin). Costo del dashboard = (GB − GB incluidos) × tarifa; tarifa y GB incluidos editables en Admin (defaults: US$0.021/GB-mes, 1 GB, doc de precios de Supabase Storage, oct-2026).
- 2026-10-29 · Carga de URL: el nombre del archivo se toma de la URL; se omite lo que ya existe (cliente y servidor). `/api/traer` acepta `{urls:[...]}` con tope de 64 por llamada.
- 2026-10-29 · Clasificación: árbol `arkaphoto_clasif` de 3 niveles por usuario (tipos iniciales: Persona, Grupo, Lugar, Evento, Mascota, Objeto, Concepto; editables). Cada lote tiene una sola ruta de clasificación (`arkaphoto_lotes.clasif_id` apunta al nivel más profundo asignado). No se borra un nivel con hijos o con galerías asignadas.
- 2026-10-29 · Etiqueta de lote (v0.7.0): `SUBGRUPO - <ts>` y `SUBGRUPO - DETALLE - <ts>` cuando hay clasificación; si no, `NOMBRE - <ts>` (campo nombre) o `LOTE - <ts>`. Sufijo `-A`, `-B`… si el timestamp se repite. La clave completa queda solo en el tooltip.
- 2026-10-29 · `arkaphoto_imagenes.clasif_id` replica la clasificación del lote: trigger al guardar el lote y trigger al insertar fotos nuevas.
- 2026-10-29 · Tags: libres, por lote, N a N (`arkaphoto_tags` + `arkaphoto_lote_tags`); se crean al escribir en Editar (Enter o coma), se renombran/borran en Admin → Clasificación (borrar solo sin uso). La búsqueda de Galerías cubre etiqueta, clave, nombre, notas, clasificación y tags.
- 2026-10-29 · Ocultas: `imagenes.oculta`; salen de la vista normal, del pase, de la portada y del ZIP; se recuperan con el filtro Ocultas o en modo Editar. Portada: `lotes.portada_seq`; si no hay, la primera subida visible. Estado de colapsado y vista (1x/2x) en localStorage del navegador. ZIP sin compresión (STORE) armado en el navegador con JSZip 3.10.1.
- 2026-10-29 · Fecha de lote = timestamp de la clave (segundos Unix; si viene en ms también se interpreta). Es la única fecha disponible: no se guarda fecha de carga por lote.
- 2026-10-29 · Carga: tras subir, los lotes de la sesión aparecen con casilla (marcados por default) y un panel para aplicarles Tipo/Subgrupo/Detalle (sobrescribe si ya tenían); los masivos en Histórico igual. Los niveles son opcionales: se guarda el más profundo elegido.
- 2026-10-30 · Formato de foto = proporción más cercana entre 1:1, 16:9, 9:16, 4:3, 3:4 con tolerancia 6 %; fuera de eso "otro". Las fotos ya existentes se miden en el navegador al abrir Galerías (40 por visita) y se guardan.
- 2026-10-30 · Cola de descarga: `arkaphoto_cola` guarda cada URL con estado (pendiente/procesando/traida/existe/error), intentos (máx 3), bytes y archivo de origen; única por (user, lote, seq). `/api/cola` procesa hasta 24 por llamada con 4 descargas en paralelo y presupuesto de 45 s; el navegador llama en bucle mientras esté abierto; "procesando" huérfanas de >5 min se retoman. El export de photoai trae URLs envueltas en resizeapi (720 px): se desenvuelven y se trae el original de r2-us-west.photoai.com. Prueba local con los archivos de Hugo: TXT 136 URLs/134 lotes; JSON 23,250 URLs/23,246 reconocidas/1,619 lotes.
- 2026-10-30 · Analizar (Carga de URL): el navegador agrupa por lote y manda tandas de 60 lotes a `/api/cola accion=analizar`, que sondea (6 en paralelo, 45 s) usando el tamaño ya guardado cuando existe, y devuelve faltan/existen/encoladas por lote; el navegador encola de 500 en 500. Las URLs listadas que ya existen no se vuelven a bajar.
- 2026-10-30 · Completar lotes (cola, acción `completar` conservada en la API aunque ya sin botón): la base de la URL de cada lote actúa como su ruta pública; sondeo con la misma regla; lotes ya sondeados no se repiten; las posiciones encoladas llevan origen_archivo='completar'.
- 2026-10-30 · Escala: PostgREST limita a 1,000 filas por consulta; `todas()` pagina con `range`. Las URLs firmadas se piden por lote al renderizar (`asegurarUrls`/`hidratarImgs`), con caché en memoria hasta 5 min antes de caducar. Galerías pagina 30 lotes ("Mostrar más"); Inicio lista 100. Estado al corregirlo: 2,570 fotos, 254 lotes, 6.2 GB.
- 2026-11-02 · Miniaturas: hasta v0.26 la rejilla cargaba los originales (~2.4 MB c/u; una página de 30 lotes ≈ 800 MB de egress). Ahora cada foto tiene un webp ≤480 px (~25–40 KB) en `<uid>/<lote>/t/`, generado en servidor con sharp (cola, traer, mejorar y `/api/thumbs` para subidas y backfill). Fotos anteriores: backfill desde el aviso en Galerías (≈3 por segundo). `completarDimensiones` ya no mide desde la rejilla (mide solo si hay URL de original).
- 2026-10-31 · Clasificación rápida: alias (≤24) + casilla en subcategorías; el selector ⚡ de cada lote en Galerías asigna la subcategoría (clasif_id = nivel 2, por lo que un Grupo previo se pierde; se vuelve a afinar en Editar).
- 2026-10-31 · Nomenclatura de niveles: Categoría (nivel 1) › Subcategoría (2) › Grupo (3). En código y tabla siguen siendo nivel 1/2/3 y los ids `*Tipo/*Sub/*Det`; solo cambió lo visible. La columna `orden` de arkaphoto_clasif ya no se usa para ordenar (alfabético o uso, por nivel, en config.clasif_orden).
- 2026-10-30 · VALIDADO PREVIAMENTE = "se comprobó en el origen que las faltantes no existen". La ponen TRAER (lote sin traídas y con 404) y la cola (404 definitivo); se quita sola si entra una foto al lote (trigger) o a mano. Los masivos de Histórico la omiten por default; el Validar de la fila nunca.
- 2026-10-30 · Calidad: al buscar una posición en el origen siempre se prueba .png antes que .jpg, sin importar la extensión listada o subida. Tras una subida en JPG se busca el PNG en el origen y, si existe, se reemplaza (objeto en Storage + fila). Costo: un 404 extra por foto en lotes solo-JPG; aceptado.
- 2026-10-30 · Un lote de photoai puede mezclar .jpg y .png. Regla: toda comprobación contra el origen prueba la extensión esperada y, ante 404, la alterna; si la alterna responde, el tamaño del lote se vuelve a sondear con ambas. `ext` vive por imagen (ya era así en la tabla); el cliente sigue usando la del lote para nombrar faltantes, que TRAER corrige al bajar.
- 2026-10-30 · Las fotos de los archivos de Hugo viven en `r2-us-west.photoai.com` (R2 de photoai), no en un bucket propio de AWS: el riesgo de descarga masiva es que photoai/Cloudflare bloquee las IPs de Vercel o su cuenta. Ritmo default Suave (1 paralela, 1.5 s ± jitter, tandas de 12, 10 s entre tandas ≈ 700–800 fotos/h). La cola se autodetiene ante 429/403.
- 2026-10-29 · Single-file con excepción: el JS vive en `public/app.js` porque la CSP no permite script inline.
- 2026-10-29 · Login: código de 8 dígitos generado en `/api/auth/send`, enviado por Resend; Supabase solo emite la sesión (`generateLink` → `verifyOtp` con `token_hash`).
- 2026-10-29 · Protocolo de entrega adaptado en `CLAUDE.md` (single-file; funciones Vercel en lugar de Edge).

## 2. Estado por pieza
| Pieza | Versión | Estado |
|---|---|---|
| `public/index.html` + `public/app.js` | v0.27.0 | clasificación en Admin; editor por galería; etiquetas de lote |
| `api/*` | v0.4.0 | `/api/traer` acepta lote+seqs o urls[] |
| `api/auth/*` | v0.3.2 | login real confirmado por Hugo (2026-10-29 22:43) |
| mig 01, 02 | — | aplicadas (2910.1, verificado por el chat vía MCP) |
| mig 03 | — | aplicada por el chat vía MCP (2910.3) |
| mig 04 | — | aplicada por el chat vía MCP (2910.8): grants; sin esto fallaba todo DML desde la app |
| mig 05 | — | aplicada por el chat vía MCP (2910.9): favorita, url_origen, tarifa |
| mig 06 | — | aplicada por el chat vía MCP (2910.10): arkaphoto_clasif, arkaphoto_lotes, 7 tipos iniciales |
| mig 07 | — | aplicada por el chat vía MCP (2910.11): arkaphoto_tags, arkaphoto_lote_tags |
| mig 08 | — | aplicada por el chat vía MCP (2910.12): imagenes.clasif_id + triggers de propagación/herencia; 32/32 fotos rellenadas |
| mig 09 | — | aplicada por el chat vía MCP (2910.13): imagenes.oculta, lotes.portada_seq |
| mig 10 | — | aplicada por el chat vía MCP (3010.1): lotes.tamano, sondeado_en |
| mig 11 | — | aplicada por el chat vía MCP: imagenes.ancho, alto |
| mig 12 | — | aplicada por el chat vía MCP (3010.3): arkaphoto_cola + arkaphoto_cola_resumen() |
| mig 13 | — | aplicada por el chat vía MCP: cola.clasif_id |
| mig 14 | — | aplicada por el chat vía MCP: config.cola_* (ritmo) |
| mig 15 | — | aplicada por el chat vía MCP (09:55): `validado_en` en lotes + trigger revalida |
| mig 16 | — | aplicada por el chat vía MCP: config.clasif_orden |
| mig 17 | — | aplicada por el chat vía MCP: clasif.alias/rapida |
| mig 18 | — | aplicada por el chat vía MCP: imagenes.thumb_ruta + índice parcial |

## 3.5 Asumidos
- [asumido] 2026-10-29 · variables de Vercel configuradas: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, RESEND_FROM (el proyecto de Vercel no es visible desde el MCP del chat).
- [asumido] 2026-10-29 · ALLOWED_EMAILS y Deployment Protection los configura Hugo (pasos de v0.3.0).
- [asumido] 2026-10-29 · la ruta pública de AWS sirve los archivos sin firma (si no, TRAER devuelve 403 en todo).

## 3.6 Siguientes pasos
1. Respaldo del bucket a un segundo destino (rclone → R2/B2/NAS Synology), programado. Con ~23k fotos de photoai en camino, decidir antes si el destino principal sigue en Supabase Storage o pasa a R2 (egress).
1b. Procesamiento de la cola sin navegador abierto (cron de Vercel o Edge Function programada); hoy requiere la pestaña abierta.
2. Primer TRAER real (ruta pública o lista de URLs) y registrar el resultado.
3. Borrado suave (`eliminado_en`) y borrar desde Galerías.
4. Compartir: URL firmada larga explícita por imagen.
5. Admin → "Sistema" como evidencia en el punto de control (ya existe el bloque).
