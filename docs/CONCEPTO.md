# CONCEPTO · ARKAPHOTO

Redactado en la adopción del protocolo 1.5 (v0.28.0 · 2026-12-17) a partir de `README.md` y `docs/ESTADO.md`. No agrega nada que no esté ahí; lo que falta está marcado `NO CONSTA`.

## Qué es

Organizador personal de las imágenes que entrega un generador en lotes. Cada lote es un conjunto de hasta 32 archivos `<ts>-<hash>-<seq>.<ext>`. La app los sube, detecta qué posiciones faltan, las trae de su origen público y guarda todo en un bucket privado, donde se clasifican y se consultan.

Proyecto individual, un solo usuario; no forma parte del ecosistema de apps empresariales.

## Qué hace

- **Carga fotos**: sube PNG/JPG, resuelve copias `(n)`, sondea el tamaño del lote (potencia de 2: 32 → 16 → 8 → 4 → 2 → 1), detecta faltantes y las trae de la ruta pública. Prefiere PNG sobre JPG cuando el origen tiene ambas.
- **Carga de URL**: recibe URLs pegadas o un `.txt`/`.json`, las agrupa por lote, calcula qué falta y las descarga con una cola persistente (pausable, con reintentos y ritmo configurable; se detiene ante 429/403 del origen).
- **Galerías**: por lote, con clasificación en tres niveles (Categoría › Subcategoría › Grupo), tags, favoritas, fotos ocultas, portada, filtros, vistas y descarga en ZIP. La rejilla usa miniaturas webp; el original solo se pide al abrir, guardar o descargar.
- **Inicio**: fotos, espacio ocupado, costo aproximado mensual y desglose por clasificación.
- **Admin**: ruta pública y ritmo de descarga, árbol de clasificación y tags, y Sistema (versiones desplegadas, migración, protocolo, sello del repo, controles, validación registro vs bucket).

## Qué no es

- No es multiusuario con roles ni multiempresa: cada usuario ve solo lo suyo (`user_id` + RLS).
- No edita imágenes ni las genera.
- No comparte hacia afuera: el bucket es privado y las URLs firmadas duran 1 hora.
- No procesa la cola sin el navegador abierto (pendiente en ESTADO §3.6).

## Piezas

| Pieza | Dónde |
|---|---|
| Interfaz | `public/index.html` + `public/app.js` (single-file; el JS va aparte por la CSP) |
| Servidor | funciones Vercel en `api/`: login por código, traer, sondear, cola, mejorar, miniaturas, versión |
| Datos | Supabase Postgres, tablas `arkaphoto_*` con RLS por usuario |
| Archivos | Supabase Storage, bucket privado `arkaphoto` (`<uid>/<lote>/` y miniaturas en `t/`) |
| Acceso | código de 8 dígitos por Resend; la sesión la emite Supabase Auth |
| Origen de las fotos | ruta pública del generador (`r2-us-west.photoai.com`) |

## Decisiones de fondo

Viven en `docs/ESTADO.md` §1.4 con su fecha. Las que definen el producto: bucket privado con URLs firmadas; tamaño de lote por sondeo; una sola ruta de clasificación por lote, replicada en cada foto; ritmo de descarga "Suave" por default para no parecer tráfico abusivo ante el origen.

## NO CONSTA

- Para qué se usan después las fotos organizadas y cuánto tiempo deben conservarse.
- Volumen esperado a un año (hoy: 6.2 GB; ESTADO menciona ~23 mil fotos en camino).
