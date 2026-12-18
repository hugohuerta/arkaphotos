# ARKAPHOTO

Organizador de lotes de imágenes del generador. Sube imágenes, detecta posiciones faltantes (1–32 por lote), las trae de una ruta pública y las guarda en un bucket.

Stack: HTML estático + `@supabase/supabase-js` (CDN) · Supabase Auth + Postgres + Storage · Resend (correo con el código) · Vercel (estático + funciones en `api/`).

## Estructura

Reglas de trabajo y protocolo de entrega (v1.5): `CLAUDE.md`. Estado y siguientes pasos: `docs/ESTADO.md`.

```
public/index.html        app completa (login, organizador, galerías, admin)
public/app.js            JS de la app (separado del HTML por la CSP)
public/sistema.json      protocolo que sigue el proyecto, controles y sello del repo (lo lee Admin → Sistema)
api/config.js            entrega URL y anon key al navegador
api/version.js           { app, version, migracion_esperada, migracion_aplicada }
api/auth/send.js         genera código de 8 dígitos, lo guarda hasheado, lo manda por Resend
api/auth/verify.js       valida el código y devuelve token_hash de Supabase para abrir sesión
api/traer.js             jala faltantes de la ruta pública o de una lista de URLs → bucket (usa service role)
api/sondear.js           determina el tamaño del lote (32→16→8→4→2→1) con HEAD a la ruta pública
api/cola.js              procesa la cola de descarga por tandas (analizar / procesar / reintentar / limpiar)
api/mejorar.js           reemplaza una foto JPG por su PNG del origen cuando existe
api/thumbs.js            genera miniaturas webp (tras una subida y por lista de ids desde Admin › Miniaturas)
api/_auth.js _origen.js _dims.js _thumb.js _version.js   utilidades compartidas (no son endpoints)
supabase/migrations/     NN_descripcion.sql, 01–19, se corren en orden
scripts/verificar.js     revisa versiones, migraciones, funciones, publicación y secretos
scripts/sello.js         corre verificar.js y sella public/sistema.json (antes de cada commit)
tests/origen.test.js     pruebas de utilidades puras (node --test)
docs/                    ESTADO, CAMBIOS, CONCEPTO, OBJETIVOS_ARKAPHOTO, OPERACION (seguridad y respaldo)
emails/codigo-acceso.html plantilla de referencia del correo (el envío real está en api/_auth.js)
vercel.json              cabeceras de seguridad (CSP, HSTS, no-referrer)
.vercelignore            deja fuera del despliegue docs, supabase, scripts, tests, emails, *.md y *.sql
```

## 1. Supabase

1. Crear proyecto. SQL Editor → ejecutar los archivos de `supabase/migrations/` del `01_inicial.sql` al `19_bucket_webp.sql`, en orden y completos (la 03 cierra el bucket que la 01 crea público: no detenerse antes).
2. **Authentication → Providers → Email**: dejar habilitado (la sesión se abre con un enlace mágico generado en servidor; el correo lo manda Resend, no Supabase).
3. Copiar de **Project Settings → API**: Project URL, anon key, service_role key.

**Alta de usuarios**: Authentication → Users → Add user (con el correo). El login solo pide código a correos que existan ahí; no se autocrean.

## 1b. Resend

1. Verificar el dominio desde el que saldrán los correos (DNS: SPF/DKIM).
2. Crear API key con permiso de envío.
3. El remitente va en `RESEND_FROM`, p. ej. `elothe.dev <acceso@elothe.dev>`.

## 2. Vercel

Variables de entorno del proyecto:

| Variable | Dónde |
|---|---|
| `SUPABASE_URL` | Project URL |
| `SUPABASE_ANON_KEY` | anon public |
| `SUPABASE_SERVICE_ROLE_KEY` | service_role (solo servidor; nunca al cliente) |
| `RESEND_API_KEY` | Resend → API Keys |
| `RESEND_FROM` | remitente verificado, `Nombre <correo@dominio>` |
| `APP_NAME` | opcional, nombre en el correo (default `ARKAPHOTO`) |
| `OTP_SECRET` | opcional, sal del hash de códigos (default: service key) |
| `ALLOWED_EMAILS` / `ALLOWED_EMAIL_DOMAINS` | lista blanca separada por comas; vacío = cualquiera (**no recomendado**: cualquiera podría gastar tu cuota de Resend) |
| `ALLOWED_FETCH_HOSTS` | opcional, hosts desde los que `/api/traer`, `/api/sondear` y `/api/cola` aceptan descargar (p. ej. `r2-us-west.photoai.com`); vacío = cualquiera |

Deploy desde el repo (framework: Other; sin build; output: `public`). Vercel detecta `api/` solo.

Cada cambio se sube con el bloque git de `CLAUDE.md` §3 (`git pull` → `node scripts/sello.js` → `git add` → `git commit` → `git push`); Vercel despliega al recibir el push.

## 3. Secciones

- **Inicio**: fotos, espacio ocupado, costo aproximado mensual ((GB − incluidos) × tarifa, ambos editables en Admin), favoritas; tabla por lote.
- **Galerías**: por lote, con ★ favorita; filtro en cascada Tipo → Subgrupo → Detalle, formato (1:1, 16:9, 9:16, 4:3, 3:4), búsqueda de texto, filtro por tag y estado (todos / favoritas / incompletos / sin clasificar). "Editar" asigna nombre, clasificación (Tipo → Subgrupo → Detalle), notas y tags (existentes o nuevos al escribir). Etiqueta: `SUBGRUPO - DETALLE - <ts>` (o `LOTE - <ts>`), con `-A/-B` si el timestamp se repite. "+ Tag" agrega tags sin abrir el editor; ✕ en el tag lo quita. Vistas Cuadrícula / 2X / Pase (clic en una foto o ▶ Pase); Colapsar muestra solo la portada; ↓ ZIP descarga el lote (o las galerías visibles); ★ favorita y ✕ esconder por foto. Imágenes por URL firmada (1 h).
- **Carga fotos**: pestaña *Cargar* (subida PNG/JPG con clasificación opcional para esa carga; resuelve copias `(n)`; sondea el tamaño del lote en la ruta pública y detecta faltantes; "TRAER" las descarga de `{ruta}/{nombre}`) y pestaña *Histórico* (todos los lotes, selección múltiple, clasificación masiva, validar faltantes).
- **Carga de URL**: pega URLs o sube un .txt/.json (extrae todas las URLs de fotos y desenvuelve proxies de redimensión); "Analizar y encolar" agrupa por lote, sondea el tamaño de cada lote en la base de su URL, muestra cuántas fotos traerá (listadas + completadas) y las encola; "Procesar" las descarga por tandas (pausable, reanudable, con reintentos).
- **Admin**: Miniaturas (genera las pendientes con progreso, pausa y lista de las que fallan), clasificación de galerías (árbol de 3 niveles), configuración (ruta pública, rango, tarifa, GB incluidos), Sistema (versiones servidas vs esperadas, migración aplicada vs esperada, `x-app-version` de cada función, protocolo de entrega, sello del repo y controles de operación), migraciones aplicadas, validación registro vs bucket.

## Notas

- El bucket es privado: la app pide URLs firmadas (1 h) con sesión; escritura y borrado solo del dueño vía RLS.
- Vercel → Settings → Deployment Protection: activar para previews (las URLs de preview son públicas por default).
- Supabase respalda la base de datos, no Storage: programar una copia del bucket a un segundo destino (R2/B2/NAS con rclone). Plan de respaldo y controles: `docs/OPERACION.md`.
- `api/traer.js` corre con `maxDuration = 60`; trae 4 archivos en paralelo y tope de 50 MB por archivo.
- Si la ruta pública de AWS exige URL firmada o bloquea descargas, todo saldrá "no existe" (HTTP 403).
