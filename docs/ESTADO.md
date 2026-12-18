# ESTADO · ARKAPHOTO

Sesión: ARKAPHOTO — adopción protocolo 1.5 (antes: ARKAPHOTO — organizador de lotes) · Versión: v0.30.2 · Última migración: 19 (`supabase/migrations/19_bucket_webp.sql`) · Protocolo de entrega: 1.5 · Actualizado: 2026-12-17

## 1. Qué es
Organizador personal de imágenes de un generador. Sube lotes `<ts>-<hash>-<seq>.<ext>` (seq 1–32), detecta posiciones faltantes, las trae de una ruta pública (AWS) y guarda todo en Supabase Storage. Un solo usuario.

## 1.3 Plataformas y configuración
Detalle, accesos y lo que no consta: `docs/OPERACION.md` §1.
- Vercel: sirve `public/` y ejecuta `api/` (9 funciones: `config`, `version`, `auth/send`, `auth/verify`, `traer`, `sondear`, `cola`, `mejorar`, `thumbs`); deploy por push a `main`. Dominio: NO CONSTA en el repo.
- Supabase: proyecto `ohimflhrnnzlqzqcynpo`; Auth (correo), Postgres (9 tablas `arkaphoto_*`), Storage (bucket privado `arkaphoto`). Sin cron ni Edge Functions.
- Resend: correo del código de acceso.
- Variables de entorno: por nombre en `docs/OPERACION.md` §2.
- Tamaño (Sistema, 2026-12-17 21:54): 37,591 filas en `arkaphoto_imagenes`; 365 fotos sin medir.

## 1.4 Decisiones
- 2026-12-17 · Miniaturas pendientes (v0.30.0): se generan desde Admin › Miniaturas. El navegador arma la lista (fotos sin `thumb_ruta`, más recientes primero), la manda en tandas de 60 ids a `/api/thumbs` con 1–3 llamadas a la vez (default 2) y pinta el avance; las que fallan se listan con su motivo y no detienen a las demás. El aviso de Galerías solo enlaza. El modo `backfill` de la función se conserva sin uso.
- 2026-12-17 · Miniaturas (v0.29.0): copia local en el navegador (Cache Storage `arkaphoto-mini-v1`, clave = ruta de la miniatura + tamaño del original, tope 6,000, se borra al Salir). Motivo: la URL firmada cambia cada hora, así que el caché HTTP nunca acertaba y cada visita volvía a bajar todo. El bucket sigue privado y las URLs firmadas siguen durando 1 h; lo nuevo es que las miniaturas ya vistas quedan en ese navegador hasta Salir. Las miniaturas se piden y se firman por galería al acercarse a la pantalla, no por página completa.
- 2026-12-17 · Adopción del protocolo de entrega 1.5 (v0.28.0). Adaptaciones declaradas en `CLAUDE.md` §11: la página sigue en `public/` (salida de Vercel) y por eso `sistema.json` vive en `public/sistema.json`; funciones Vercel en lugar de Edge (`x-app-version` en lugar de `x-fn-name`/`x-fn-version`); migraciones movidas a `supabase/migrations/`.
- 2026-12-17 · Git: el chat ya no hace push ni a petición (protocolo §2.3); escribe archivos y entrega el bloque. Sustituye la regla del 2026-10-29.
- 2026-12-17 · Fechas visibles y de captura en DD/MM/AAAA (los filtros Desde/Hasta de Inicio dejan de ser `<input type="date">`).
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
| `public/index.html` + `public/app.js` | v0.30.2 | `MIGRACION_ESPERADA` = 19. v0.30.1 (fix de Sistema) en el repo: commit y sello del 2026-12-17 22:28. v0.30.0 (Admin › Miniaturas) en el repo: 22:04. v0.29.0 desplegada: Sistema del 2026-12-17 21:54 con `index.html`, backend, migración 18, protocolo y sello (21:45, `sello.js`) en verde; `/api/config` en ámbar (ver §3.4) y los tres controles en ámbar |
| `api/*` | v0.30.2 | versión única en `api/_version.js`; `/api/thumbs` acepta `{ids}` |
| `api/auth/*` | v0.30.2 | sin cambio funcional desde v0.3.2; login real confirmado por Hugo (2026-10-29 22:43) |
| `scripts/verificar.js`, `scripts/sello.js`, `public/sistema.json` | — | nuevos en v0.28.0; sellado por `sello.js` con 44 OK · 2 avisos · 0 errores |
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
| mig 19 | — | **pendiente de aplicar y de evidencia 1712.6**: bucket acepta image/webp |

## 3.1 Copias previas (`arkaphoto_<tabla>_pre_<motivo>`)
Ninguna.

## 3.4 Incidentes y hallazgos
- 2026-12-17 · **Corregido en v0.30.2 (mig 19), por confirmar con 1712.6** · Las miniaturas nunca se generaron: el bucket solo permitía image/jpeg e image/png (mig 01) y cada subida de webp fallaba con "mime type image/webp is not supported". Admin › Miniaturas lo mostró el 2026-12-17 22:57: 37,591 fotos, 0 con miniatura, 660 fallas con ese mensaje, ≈87.84 GB de originales. Desde v0.27.0 (2026-11-02) la galería cargó siempre los originales; ESTADO daba la v0.27.0 y la mig 18 por buenas sin evidencia. El botón anterior de Galerías se detenía sin mostrar el motivo.
- 2026-12-17 · **Corregido en v0.30.1, por confirmar** · "Validación de archivos" listaba pares falsos (misma foto como `-N.png` sin archivo y `-N.jpg` sin registro): comparaba con la extensión del lote, no con la ruta registrada de cada foto. Tras la corrección, lo que quede en la lista son diferencias reales; conciliarlas (volver a traer, quitar el registro, registrar o borrar el archivo) es una entrega aparte.
- 2026-12-17 · **Corregido en v0.30.1, por confirmar** · Sistema muestra `/api/config` en ámbar con v0.27.0 mientras las demás funciones dicen v0.29.0. Lectura más probable (inferencia, por confirmar con 1712.3): la fila lee el header de una respuesta en caché; es la única función GET que se puede guardar (`public, max-age=300`) y su cuerpo no cambia entre versiones. No es una función sin desplegar. Corrección: hotfix v0.30.1, Sistema la pide con `cache: 'no-store'`.
- 2026-12-17 · **Abierto** · `supabase/migrations/01_inicial.sql` crea el bucket público y una policy de lectura para `public`; la 03 lo cierra. Correr la 01 sola reabre el bucket hasta correr la 03. Producción no está expuesta con la 03 aplicada (2910.3). Detalle en `docs/OPERACION.md` §1.3. Corrección: siguiente paso 2.
- 2026-12-17 · **Por confirmar** · prueba ¿publicado? de la adopción: `/CLAUDE.md` y `/docs/ESTADO.md` deben dar 404 en producción.

## 3.5 Asumidos
- [asumido] 2026-12-17 · Plan de Supabase: NO CONSTA. Generar las 37,591 miniaturas lee ≈88 GB del bucket (egress); Hugo decide cuándo correrlo según su cuota.
- [asumido] 2026-12-17 · v0.28.0 se dio por buena sin su evidencia crítica 1712.1 (¿publicado?: `/CLAUDE.md` y `/docs/ESTADO.md` → 404); Hugo pidió seguir con v0.29.0 y v0.30.0. Va primero en el siguiente punto de control. (El texto de Sistema ya se recibió el 2026-12-17 21:54.)
- [asumido] 2026-12-17 · Supabase Storage responde con CORS a `fetch` de una URL firmada (ya lo usan ZIP y Guardar foto). Si no fuera así, las miniaturas siguen cargando por la URL firmada directa, sin copia local.
- [asumido] 2026-12-17 · "Estándar elothe.dev v2.1" no estuvo a la vista en la adopción: `sistema.json` lo declara, pero `verificar.js` solo cubre las reglas que nombra el protocolo 1.5 y la estructura fija de este ESTADO no se contrastó.
- [asumido] 2026-12-17 · Vercel tiene Output Directory = `public` (lo indica el README); lo confirma la prueba ¿publicado?.
- [asumido] 2026-12-17 · las migraciones 11, 13, 14, 16, 17 y 18 se dieron por aplicadas sin número de query anotado; Sistema → migración aplicada 18 lo cubre en el punto de control de la adopción.
- [asumido] 2026-10-29 · variables de Vercel configuradas: SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_SERVICE_ROLE_KEY, RESEND_API_KEY, RESEND_FROM (el proyecto de Vercel no es visible desde el MCP del chat).
- [asumido] 2026-10-29 · ALLOWED_EMAILS y Deployment Protection los configura Hugo (pasos de v0.3.0).
- [asumido] 2026-10-29 · la ruta pública de AWS sirve los archivos sin firma (si no, TRAER devuelve 403 en todo).

## 3.6 Siguientes pasos
0. **Crítica de v0.30.2**: 1712.6 (mig 19 aplicada). Después: Admin › Miniaturas → Reintentar las que fallaron (1712.4).
1. Punto de control: 1712.1 ¿publicado? (crítica, de v0.28.0); 1712.2 segunda visita a Galerías sin descargas de miniaturas; 1712.4 Admin › Miniaturas avanza y termina; 1712.5 resumen de "Comparar registro vs bucket"; Sistema con v0.30.1 y `/api/config` en verde.
1a. Conciliar registro vs bucket con lo que arroje 1712.5: por foto registrada sin archivo, volver a traerla del origen o quitar el registro; por archivo sin registro, registrarlo o borrarlo. Se diseña junto con el borrado.
1b. v0.31.0 · borrar fotos (papelera con `eliminado_en`, mig 19): tres decisiones planteadas a Hugo el 2026-12-17 (tipo de borrado, dónde vive, alcance), sin respuesta todavía.
2. Hotfix: `01_inicial.sql` deja de crear el bucket público y la policy de lectura para `public` (hallazgo de §3.4).
3. Primera revisión de seguridad (protocolo §13.2): Advisors, paquete S1–S8, accesos y MFA; fijar versiones exactas en `package.json`. Fecha en `sistema.json` → `controles.seguridad`.
4. Decidir RPO/RTO y primer respaldo externo: volcado de la base y copia del bucket a un segundo destino (rclone → R2/B2/NAS Synology), programado. Con ~23k fotos de photoai en camino, decidir antes si el destino principal sigue en Supabase Storage o pasa a R2 (egress).
5. Primera prueba de restauración (protocolo §14.3).
6. Base mínima pendiente (`CLAUDE.md` §12), una entrega por punto: bitácora (`arkaphoto_bitacora` + vista en Admin); decidir usuarios desde la app y entrada por el portal; pestaña Roadmap.
7. Procesamiento de la cola sin navegador abierto (cron de Vercel o Edge Function programada); hoy requiere la pestaña abierta.
8. Primer TRAER real (ruta pública o lista de URLs) y registrar el resultado.
10. Compartir: URL firmada larga explícita por imagen.
