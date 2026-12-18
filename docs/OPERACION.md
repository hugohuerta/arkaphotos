# OPERACIÓN · ARKAPHOTO

Seguridad y respaldo de la app (protocolo de entrega 1.5 §13–14). Creado en la adopción, v0.28.0 · 2026-12-17.
Regla de este documento: se escribe **lo que consta** en el repo o lo que alguien verificó; lo demás es `NO CONSTA` hasta que se confirme. Aquí van nombres, nunca valores.

## 1. Plataformas y accesos

| Plataforma | Para qué | Identificador | Dueño / admin | MFA | Plan |
|---|---|---|---|---|---|
| Supabase | Auth, Postgres, Storage (bucket privado `arkaphoto`) | proyecto `ohimflhrnnzlqzqcynpo` | NO CONSTA | NO CONSTA | NO CONSTA |
| Vercel | hosting de `public/` y funciones `api/`; deploy por push a `main` | proyecto: NO CONSTA · dominio: NO CONSTA | NO CONSTA | NO CONSTA | NO CONSTA |
| GitHub | repo `hugohuerta/arkaphotos` (visibilidad: NO CONSTA) | — | hugohuerta | NO CONSTA | NO CONSTA |
| Resend | correo con el código de acceso | dominio remitente: NO CONSTA | NO CONSTA | NO CONSTA | NO CONSTA |
| Origen de fotos | `r2-us-west.photoai.com` (tercero; solo lectura pública) | — | no aplica | no aplica | no aplica |

El protocolo pide al menos dos personas con acceso de dueño por plataforma [default]. Es un proyecto individual: queda como decisión abierta de Hugo (§13.1 del protocolo).

Usuarios de la app: se dan de alta en Supabase → Authentication → Users; el login solo manda código a correos que existen ahí y, si está configurada, que pasan la lista blanca (`ALLOWED_EMAILS` / `ALLOWED_EMAIL_DOMAINS`). No hay roles: cada usuario ve solo sus filas (`user_id` + RLS) y su carpeta del bucket.

### 1.1 Configuración que no vive en el repo (para poder rehacerla)

| Qué | Dónde | Estado |
|---|---|---|
| Variables de entorno (§2) | Vercel → Settings → Environment Variables | `[asumido]` configuradas (ESTADO §3.5) |
| Output Directory = `public`, framework Other, sin build | Vercel → Settings → Build | `[asumido]` (lo indica `README.md`); se confirma con la prueba ¿publicado? |
| Deployment Protection en previews | Vercel → Settings → Deployment Protection | `[asumido]` (ESTADO §3.5) |
| Proveedor Email habilitado; usuarios dados de alta | Supabase → Authentication | consta en `README.md` |
| Dominio remitente verificado (SPF/DKIM) | Resend → Domains | NO CONSTA |
| Cron | — | no hay (la cola se procesa con la pestaña abierta) |

### 1.2 Funciones de `api/` y quién puede llamarlas

| Función | Autoriza | Usa `service_role` |
|---|---|---|
| `/api/traer`, `/api/sondear`, `/api/cola`, `/api/mejorar`, `/api/thumbs` | sesión de Supabase: `Authorization: Bearer` validado con `auth.getUser` antes de operar; todo se filtra por `user.id` | sí |
| `/api/auth/send` | abierta por diseño (login): solo correos registrados y en lista blanca; espera de 45 s entre envíos | sí |
| `/api/auth/verify` | abierta por diseño (login): código de un solo uso, 10 min, 5 intentos | sí |
| `/api/version` | abierta por diseño: devuelve solo versión y número de migración | sí (lee `arkaphoto_migraciones`) |
| `/api/config` | abierta por diseño: URL del proyecto y llave pública (anon) | no |

Copia local de miniaturas (desde v0.29.0): las miniaturas ya vistas se guardan en el navegador (Cache Storage `arkaphoto-mini-v1`) y se borran al Salir; en un equipo compartido hay que salir de la sesión. Los originales no se guardan.

Sin CORS: solo responden al mismo origen. `ALLOWED_FETCH_HOSTS` limita de qué hosts descargan `traer`, `sondear` y `cola`; vacío = cualquiera (valor actual: NO CONSTA).

### 1.3 Excepciones anotadas del paquete S1–S8 (protocolo §13.2)

Lo que se espera que devuelvan las queries y por qué es aceptable. Sale de leer las migraciones, **no de haberlas corrido**: se confirma en la primera revisión de seguridad.

| Query | Qué devolverá | Razón |
|---|---|---|
| S2 (RLS sin policies) | `arkaphoto_otp` | a propósito: solo la toca el servidor con `service_role` (mig 02) |
| S3 (policies abiertas) | `migraciones lectura` en `arkaphoto_migraciones`, `using (true)` para `authenticated` | catálogo: número, nombre y versión de cada migración; sin datos de usuario |
| S7 (`security definer` ejecutables por `anon`) | `arkaphoto_lote_propaga_clasif`, `arkaphoto_imagen_hereda_clasif`, `arkaphoto_lote_revalida` | funciones de trigger con `search_path` fijo; no se pueden invocar por RPC. Opción más estricta: `revoke execute … from public, anon` en una migración |

Hallazgo de la adopción, **abierto**: `supabase/migrations/01_inicial.sql` crea el bucket como público y una policy de lectura para `public`; la 03 lo cierra. Volver a correr la 01 sola reabre el bucket hasta correr la 03 (incluye la reconstrucción 01..NN de §3.3). Producción no está expuesta si la 03 está aplicada (evidencia 2910.3 en ESTADO). Se corrige en un hotfix propio (ESTADO §3.6).

## 2. Secretos y variables (por nombre)

Los valores viven en las variables de entorno de Vercel. Vault donde se guardan: NO CONSTA.

| Nombre | Dónde se usa | Secreto | Quién lo genera | Última rotación |
|---|---|---|---|---|
| `SUPABASE_SERVICE_ROLE_KEY` | todas las funciones de `api/` salvo `config` | **sí** | Supabase → Project Settings → API | NO CONSTA |
| `RESEND_API_KEY` | `api/_auth.js` (envío del código) | **sí** | Resend → API Keys | NO CONSTA |
| `OTP_SECRET` | `api/_auth.js` (sal del hash del código); opcional | **sí** | Hugo (valor aleatorio) | NO CONSTA · si no existe se usa `SUPABASE_SERVICE_ROLE_KEY` como sal |
| `SUPABASE_ANON_KEY` | `api/config.js` → navegador | no (pública) | Supabase | — |
| `SUPABASE_URL` | `api/*` | no | Supabase | — |
| `RESEND_FROM`, `APP_NAME` | `api/_auth.js` | no | Hugo | — |
| `ALLOWED_EMAILS`, `ALLOWED_EMAIL_DOMAINS` | `api/_auth.js` (lista blanca del login) | no (son correos: no se pegan en el chat) | Hugo | — |
| `ALLOWED_FETCH_HOSTS` | `api/_origen.js` | no | Hugo | — |

Rotación [default]: anual, al salir una persona que lo conocía, y de inmediato si apareció en un repo, un chat, una captura o un log. Orden: generar el nuevo → cargarlo en Vercel → probar (Sistema en verde y la prueba numerada de la función) → revocar el anterior → anotar la fecha aquí. Rotar `SUPABASE_SERVICE_ROLE_KEY` sin `OTP_SECRET` invalida los códigos de acceso vigentes (duran 10 minutos).

## 3. Respaldo y recuperación

**RPO** (cuánto se acepta perder): por decidir. **RTO** (en cuánto debe volver): por decidir. Los decide Hugo.

### 3.1 Qué se respalda

| Qué | Dónde está | Respaldo actual | ¿Se reconstruye sin respaldo? | Pendiente |
|---|---|---|---|---|
| Base de datos (tablas `arkaphoto_*`) | Supabase Postgres | NO CONSTA (depende del plan; el gratuito no tiene respaldo automático) | esquema sí (migraciones 01–18); datos no: clasificación, tags, notas, favoritas, ocultas | anotar plan y retención; primer volcado externo |
| Fotos subidas desde el equipo | bucket `arkaphoto`, `<uid>/<lote>/` | **ninguno** (el respaldo de la base no incluye Storage) | **no** | copia externa (ESTADO §3.6) |
| Fotos traídas del origen | mismo bucket | **ninguno** | solo mientras el origen las conserve (`url_origen` guarda de dónde vino cada una); depende de un tercero | copia externa |
| Miniaturas (`<uid>/<lote>/t/`) | mismo bucket | no hace falta | sí: `/api/thumbs` las regenera | — |
| Código, migraciones, funciones | GitHub `hugohuerta/arkaphotos` y `C:\elothedev\arkaphoto` | el repo | — | — |
| Secretos | Vercel (variables de entorno) | vault: NO CONSTA | no | definir el vault |
| Configuración de plataformas | §1.1 | este documento | sí, a mano | completar los NO CONSTA |

Tamaño de referencia: 37,591 fotos, ≈87.84 GB de originales (Admin › Miniaturas, 2026-12-17). Antes: 2,570 fotos, 254 lotes, 6.2 GB (ESTADO, 2026-10-30).

### 3.2 Procedimiento

- **Respaldo externo**: cada 30 días [default] y antes de toda operación que reemplace o borre datos en masa. Base: `supabase db dump` o `pg_dump`. Storage: copia del bucket (compatible con S3; ESTADO propone rclone → R2/B2/NAS). Destino: NO CONSTA (fuera del repo y de su carpeta, con acceso restringido). Un volcado contiene todos los datos: riesgo 5, nunca al chat.
- **Prueba de restauración**: cada 180 días [default] y tras un cambio grande de esquema. Restaurar el último volcado en un Postgres local o en un proyecto aparte, nunca sobre producción. Tres comprobaciones numeradas: conteo de `arkaphoto_imagenes` y `arkaphoto_lotes` contra producción, `max(num)` de `arkaphoto_migraciones`, y un total que Hugo reconozca (fotos y espacio del panel Inicio). Se anota el tiempo: ese es el RTO real.
- **Antes de una operación destructiva**: copia previa `arkaphoto_<tabla>_pre_<motivo>` con RLS activada y sin policies en el mismo bloque; línea `Reversa` en la entrega; query numerada antes/después.

### 3.3 Cómo se recupera según lo que falló

| Falla | Recuperación |
|---|---|
| Página o función rota tras un deploy | Vercel: promover el despliegue anterior; después `git revert` del commit y entrega de corrección |
| Migración con efecto no deseado | la `Reversa` de su cabecera (desde la 19); si no hay, copia previa o respaldo |
| Datos reemplazados o borrados por error | copia previa `_pre_`; si no existe, respaldo (se pierde lo capturado después) |
| Fotos borradas del bucket | copia externa; lo traído del origen se vuelve a pedir desde Carga de URL |
| Pérdida del proyecto completo | proyecto nuevo → migraciones 01..19 en orden y completas → volcado → Storage → variables en Vercel → usuarios en Auth → configuración de §1.1 → Sistema en verde |

## 4. Registro de controles

La fecha de la última ejecución de cada control va también en `public/sistema.json` → `controles` (Sistema la muestra).

| Fecha | Control | Resultado | Dónde quedó / evidencia |
|---|---|---|---|
| 2026-12-17 | Revisión estática del repo en la adopción de la 1.5 (no sustituye a §13.2: no se corrió S1–S8 ni Advisors) | sin llaves ni secretos en el árbol ni en el historial (49 commits); 9 tablas con RLS en su migración; hallazgo de la mig 01 (§1.3) | chat de adopción · `verificar.js` |
| — | Revisión de seguridad (§13.2) | pendiente: nunca ejecutada | — |
| — | Respaldo externo (§14.2) | pendiente: nunca ejecutado | — |
| — | Prueba de restauración (§14.3) | pendiente: nunca ejecutada | — |

## 5. Incidentes

| Fecha | Qué pasó | Alcance | Corrección | Estado |
|---|---|---|---|---|
| — | Sin incidentes registrados | — | — | — |

Por confirmar en la adopción (prueba ¿publicado?): que `/CLAUDE.md` y `/docs/ESTADO.md` respondan 404 en el dominio de producción. Si alguno se descarga, se registra aquí como hallazgo: qué estuvo expuesto y desde cuándo (protocolo §13.6).
