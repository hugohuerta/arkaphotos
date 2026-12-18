# ARKAPHOTO · reglas de trabajo

**Protocolo de entrega por iteración v1.5** · Estándar elothe.dev v2.1 · adoptado en v0.28.0 (2026-12-17). Lo [obligatorio] del protocolo está resumido aquí; donde este archivo calla, manda el protocolo. Las adaptaciones de esta app y lo que sigue pendiente de la base mínima están en §11 y §12, para no reinterpretarlas cada vez.

Proyecto individual (no forma parte del ecosistema de apps empresariales): organizador personal de lotes de imágenes, un solo usuario.

| | |
|---|---|
| Modelo | **single-file**: `public/index.html` + `public/app.js` (separado solo porque la CSP no admite script en línea). Sin build tooling; librerías por CDN con versión fija |
| Servidor | funciones Vercel en `api/` (no hay Edge Functions de Supabase) |
| Hosting | Vercel · output `public` · deploy por push a `main` · repo `hugohuerta/arkaphotos` |
| Dominio | NO CONSTA en el repo (anotarlo aquí y en `docs/OPERACION.md` §1) |
| Base y archivos | Supabase proyecto `ohimflhrnnzlqzqcynpo` (Auth, Postgres, Storage bucket privado `arkaphoto`) |
| Correo | Resend (código de acceso) |

Carpetas: `public/` (app y `sistema.json`) · `api/` · `supabase/migrations/` · `scripts/` · `tests/` · `docs/` · `emails/` (plantilla de referencia).

Reglas que no se renegocian: bucket privado y lectura por URL firmada; `service_role` solo en `api/`; RLS por `user_id` en toda tabla; el login solo acepta correos que ya existen en Supabase Auth; ante 429/403 del origen la cola se detiene.

## 1. Entrega

Una entrega = un incremento de versión `vX.Y.Z` (feat sube Y, fix sube Z). Mensaje con estructura fija:

```
## Entrega vX.Y.Z — <título>
Alcance: qué cambia y qué no (2–4 líneas).
Probado: cómo y contra qué se probó, y qué no se probó contra producción.
Reversa: cómo se deshace (solo si toca permisos, dinero, o reemplaza/borra datos).

### Archivos
| Archivo | Acción | Versión | Entrega | Destino |
verificar.js: N OK · N avisos · N errores

### Pasos a ejecutar
1. SQL        → migración completa + query de verificación con resultado esperado
2. Vercel     → funciones tocadas (ficha de §6) y variables de entorno nuevas (nombre, nunca valor)
3. Frontend   → archivos; chip esperado; Admin → Sistema → Verificar de nuevo
4. Git        → bloque de comandos, uno por línea (incluye node scripts/sello.js)
5. Evidencia  → crítica / diferible, numerada

### No incluido / pendiente
```

- Nada ejecutable intercalado en la explicación; todo vive en "Pasos a ejecutar", en ese orden (SQL → Vercel → frontend → `sello.js` → git).
- Un bloque SQL por mensaje.
- Una entrega no mezcla feature y fix de otra cosa; hotfix = entrega `Z+1`.
- Las migraciones SQL se entregan como archivo (adjunto o escrito en carpeta), no pegadas en el chat; en el chat solo van las queries de verificación.
- **Probado** nunca significa "probado en producción" si el chat no tuvo acceso a ella.
- **Reversa**: si la entrega toca permisos o policies, o reemplaza o borra datos, el Alcance dice cómo se deshace (sentencia inversa, copia previa o "no reversible: requiere respaldo"). Sin esa línea la entrega no está completa.

## 2. Archivos

- La versión vive dentro del archivo, nunca en el nombre. Aparece igual en: comentario `<!-- ARKAPHOTO vX.Y.Z -->` de la **línea 2** de `public/index.html`, chip visible `class="ver"`, cabecera de `public/app.js` (una sola línea `// ARKAPHOTO vX.Y.Z — qué cambió`; el historial vive en `docs/CAMBIOS.md`), `CFG.VERSION`, `api/_version.js` y `package.json`. Suben juntos en cada entrega.
- Valores esperados por Sistema, en `public/app.js`: `CFG.VERSION`, `CFG.MIGRACION_ESPERADA`, `CFG.PROTOCOLO` y la lista `ENDPOINTS` (toda función de `api/`). Se actualizan en el mismo commit que cambia cualquiera.
- Funciones Vercel: `api/<nombre>.js` o `api/<grupo>/<nombre>.js`; exponen `x-app-version` en toda respuesta; `api/version.js` devuelve `{app, version, migracion_esperada, migracion_aplicada}`.
- Migraciones: `supabase/migrations/NN_descripcion.sql` (dos dígitos, snake_case). Siempre archivo completo e idempotente.
- `public/sistema.json` (§8): público; solo nombres, versiones y fechas. Los campos fijos y `controles` se editan a mano en la entrega que los cambia; `sello` lo escribe solo `scripts/sello.js`.
- Scripts: `scripts/verificar.js` y `scripts/sello.js` (ES modules, sin dependencias). Pruebas: `tests/<motor>.test.js`, se corren con `node --test`.
- Docs: `docs/ESTADO.md`, `docs/CAMBIOS.md` (una línea por versión), `docs/CONCEPTO.md`, `docs/OBJETIVOS_ARKAPHOTO.md`, `docs/OPERACION.md` (seguridad y respaldo).
- Archivos completos siempre (todos son chicos). Individuales, nunca ZIP salvo >5 archivos y a petición expresa en ese mensaje.
- Con sesión ligada al equipo el chat escribe directo en `C:\elothedev\arkaphoto\<ruta>` y lo marca "escrito en carpeta"; sin acceso, adjunto con el nombre final.
- Todo lo entregado pasó `node scripts/verificar.js` y el mensaje lo dice con el conteo.
- **Git**: el chat escribe archivos y entrega el bloque git; **no ejecuta git** (ni `add`, ni `commit`, ni `push`). Cuando el chat escribe en la carpeta deja el sello con `origen: "chat"` y sin commit; quien aplica lo re-sella al correr el bloque.

## 3. Commits

`TIPO(MÓDULO) vX.Y.Z — ajuste breve` · TIPO ∈ feat, fix, sql, docs, chore, hotfix · MÓDULO ∈ index, api, auth, sql, docs, arkaphoto. Sin emoji.

```
feat(index) v0.3.0 — chip de versión y panel Sistema
sql(arkaphoto) 03 — tabla arkaphoto_migraciones
```

Bloque git literal, un comando por línea, con `sello.js` entre el `pull` y el `add`, y `public/sistema.json` dentro del commit:
```
cd C:\elothedev\arkaphoto
git pull
node scripts/sello.js
git add <archivos> public/sistema.json
git commit -m "feat(index) v0.3.0 — ..."
git push
```
- Si `sello.js` termina con errores no hay commit: se pegan al chat las líneas `ERROR` y se corrige primero. Un secreto detectado se quita del archivo **y se rota**: ya estuvo escrito en disco.
- [default] Cambios de configuración de despliegue (`vercel.json`, `.vercelignore` en modo lista de permitidos, dominios, ajustes de Auth) van primero a una rama, se revisan en su vista previa y después pasan a `main`.

## 4. Queries de verificación

`DDMM.N` (día, mes, consecutivo del día); las pruebas de UI o de URL con resultado esperado llevan número de la misma serie. Cada query lleva cabecera con número, pregunta y **resultado esperado**; una pregunta por query. Las de migración van también al final de la migración como comentario. Se escriben para el SQL Editor (rol postgres, sin sesión): nada que dependa de `auth.uid()`.

Tipos: ¿mig NN aplicada? · ¿grants? · ¿RLS? · ¿datos? · ¿API? (`curl` con salida esperada) · ¿seguridad? (paquete S1–S8 del protocolo §13.2) · ¿publicado? (ruta que no debe servirse: esperado 404) · ¿respaldo? (conteos en la copia restaurada).

Una query de verificación devuelve conteos, sumas o nombres de objetos, no listas de personas. Lo que se pega en el chat queda en el chat: nunca llaves, tokens ni cadenas de conexión.

## 5. Migraciones

Cabecera fija:
```sql
-- ============================================================
-- ARKAPHOTO · migración NN · <título>
-- Versión de app asociada: vX.Y.Z
-- Fecha: AAAA-MM-DD · Chat: <nombre de sesión>
-- Reemplaza: <función/vista que redefine, si aplica> (vigente = esta)
-- Requiere: migraciones 01..NN-1 aplicadas
-- Idempotente: sí
-- Datos: no toca | agrega | reemplaza | borra  (copia previa: arkaphoto_<tabla>_pre_<motivo>)
-- Reversa: <sentencia o pasos para deshacerla> | no reversible
-- Verificación: DDMM.N (al final)
-- ============================================================
```
- Idempotente (`if not exists`, `drop policy if exists` antes de `create policy`). Termina con grants explícitos, el registro `insert into arkaphoto_migraciones (num, nombre, version) … on conflict (num) do update`, `notify pgrst, 'reload schema';` y la verificación comentada. Si falla a medias, se corrige y se corre completa otra vez. Nunca datos personales ni llaves en la migración.
- **Seguridad en la misma migración**: tabla nueva → `enable row level security` + policies + grants a `authenticated` y a sus secuencias; función `security definer` → `set search_path` fijo y validación adentro de quién llama; vista → `security_invoker = true`; policies para `authenticated`, nunca para `public` ni `anon`.
- **Migración o query que reemplaza o borra datos**: antes crea la copia previa `arkaphoto_<tabla>_pre_<motivo>` y en el mismo bloque le activa RLS sin policies. La limpieza de la copia se anota en `docs/ESTADO.md` §3.1 con fecha.
- Las líneas `Datos` y `Reversa` son obligatorias desde la migración 19 (`verificar.js` lo exige); 01–18 son anteriores y no se reescriben.

## 6. Funciones Vercel (sustituye la ficha de Edge)

Toda entrega que toque `api/` lleva esta ficha por función:
```
Función:     /api/<nombre>
Archivo:     api/<nombre>.js   (archivo completo)
Versión:     vX.Y.Z  (api/_version.js; header x-app-version en toda respuesta)
Autoriza:    quién puede llamarla y cómo lo comprueba (sesión de Supabase validada con auth.getUser · abierta por diseño y por qué)
Variables:   nombres y origen; las nuevas, marcadas (el valor nunca se pega)
Prueba:      DDMM.N → curl … (esperado: …)
```
- El deploy lo hace Vercel al hacer push; la evidencia es la prueba y Sistema en verde, no el "Ready" de Vercel.
- Una función que usa `service_role` valida a quien llama **en la primera línea útil**. Las que no piden sesión están en la lista `ABIERTAS` de `scripts/verificar.js` y en `docs/OPERACION.md` §1.2, con su razón.
- Toda función nueva entra a `ENDPOINTS` (`public/app.js`) y a `docs/OPERACION.md` en la misma entrega. Los logs no escriben tokens, llaves ni datos personales.
- Volver a la versión anterior: en Vercel, promover el despliegue anterior; después `git revert` y entrega de corrección.

## 7. Evidencia

Dos niveles:
- **Crítica**: migraciones que crean/alteran tablas, policies o grants; variables de entorno nuevas o rotadas; cualquier paso irreversible; cualquier cosa de la que dependa la siguiente entrega; un hallazgo de seguridad abierto (tabla sin RLS, archivo publicado que no debía, secreto expuesto). Se pide con resultado pegado.
- **Diferible**: chip tras deploy, `git push`, UI, textos, docs.

Ritmo: en entregas intermedias el chat **no pide evidencia**; la pide una sola vez en el punto de control (3+ entregas sin verificar, ~4 h de trabajo continuo, o cierre de jornada — este último obligatorio). Máximo 6 ítems, críticas primero, una verificación por resultado final. "ok 1-N" cierra diferibles; las críticas exigen el resultado pegado. Query intermedia solo para diagnosticar o decidir, y se dice "query de diagnóstico". Un hallazgo de seguridad abierto es diagnóstico: su query se pide en el momento.

Texto antes que captura. Captura solo para lo visual, revisando antes que no muestre llaves ni datos que no vengan al caso. Nunca pedir la misma evidencia dos veces.

Preguntas antes de construir solo cuando: es irreversible, hay dos lecturas razonables y la equivocada cuesta más de una entrega, o toca permisos/acceso. Máximo 3, con opciones y recomendación; sin respuesta, se toma la recomendada y queda `[asumido]` en ESTADO.

## 8. Sistema

Admin → **Sistema** → "Verificar de nuevo" compara lo que espera el código desplegado contra lo que responde cada pieza (verde / ámbar / rojo):

| Pieza | Esperado | Desplegado |
|---|---|---|
| `index.html` | `CFG.VERSION` | comentario de la línea 2 del archivo servido (`cache: no-store`) |
| Backend y migración | `CFG.VERSION`, `CFG.MIGRACION_ESPERADA` | `/api/version` (`max(num)` de `arkaphoto_migraciones`) |
| Cada función de `api/` | `CFG.VERSION` | header `x-app-version` |
| Protocolo de entrega | `CFG.PROTOCOLO` | `sistema.json` → `protocolo` |
| Repositorio (sello) | `CFG.VERSION` | `sistema.json` → `sello` (escrito por `sello.js`, de esta versión) |
| Controles de operación | seguridad 90 días · respaldo externo 30 · prueba de restauración 180 | `sistema.json` → `controles` |

Debajo, el bloque **Proyecto y repositorio**: protocolo, estándar y modelo; última actualización del repo (fecha y hora del sello, quién selló, rama, archivos); commit base; versiones selladas; resultado de `verificar.js`. Un control vencido no impide entregar, pero se dice en el punto de control siguiente.

En el punto de control, el texto de Sistema sustituye al chip, al `git log` y a las queries "¿mig NN aplicada?". Si queda en ámbar después de aplicar una entrega, algo no se subió.

## 9. Cierre

Con la evidencia recibida: línea en `docs/CAMBIOS.md`, actualización de `docs/ESTADO.md` (decisiones, estado, asumidos, siguientes pasos) y una línea "Cerrada vX.Y.Z. Siguiente: …". Si en la entrega se ejecutó un control (revisión de seguridad, respaldo externo, prueba de restauración) o hubo un incidente: fila en `docs/OPERACION.md` §4/§5 y fecha en `public/sistema.json` → `controles`. Una entrega sin cierre se lista como abierta en el siguiente mensaje.

Al reanudar en un chat nuevo: adjuntar `docs/ESTADO.md`, este `CLAUDE.md` y el protocolo; el chat confirma versión, última migración y el protocolo que declara `public/sistema.json` antes de proponer nada. Nombre de sesión: `ARKAPHOTO — <tema>`.

## 10. Seguridad y respaldo (protocolo §13–14)

- **Ningún secreto en el repo ni en el chat.** `service_role`, llaves de API y tokens viven solo en las variables de entorno de Vercel y en el vault; en el navegador solo va la llave pública (anon). Se nombran, nunca se pegan; tampoco en capturas. `verificar.js` lo revisa en cada sello.
- **Lo que no es la app no se publica.** Vercel sirve solo `public/`; `.vercelignore` deja además fuera del despliegue `docs/`, `supabase/`, `scripts/`, `tests/`, `emails/`, `*.md` y `*.sql`.
- **Datos reales fuera del repo**: ni fotos, ni exportaciones de URLs, ni volcados. `.gitignore` excluye llaves, respaldos y volcados.
- Antes de procesar un archivo con datos sensibles, el chat lo advierte con un nivel de riesgo 0–5, la razón en una línea y la alternativa si existe.
- Controles: revisión de seguridad cada 90 días [default], respaldo externo cada 30 y **antes de toda operación que reemplace o borre datos en masa**, prueba de restauración cada 180. Procedimiento en el protocolo §13.2 y §14.2–14.3; registro en `docs/OPERACION.md` §4.
- Incidente (acceso indebido, secreto expuesto, datos publicados, borrado no intencional): contener → conservar → alcance → corregir (hotfix) → registrar (`docs/OPERACION.md` §5) → avisar.

## 11. Adaptaciones de esta app al protocolo 1.5 y por qué

- **Página en `public/`, no en la raíz**: es el directorio de salida de Vercel; así lo único publicado es la app. Por lo mismo `sistema.json` vive en `public/sistema.json`.
- **Funciones Vercel en lugar de Edge Functions**: no hay `supabase/functions/`, ficha de deploy CLI/manual ni headers `x-fn-name`/`x-fn-version`; los sustituyen §6 y el header `x-app-version`. En `sistema.json` el campo `edge` queda vacío y la versión del backend va en `api`.
- **Arquitectura por módulos** (core + páginas, `NAV` por ámbito, enlaces profundos): es un sistema de una función → single-file.
- **Multiempresa**: no aplica; el aislamiento es por usuario (`user_id` + RLS).
- **Entregas numeradas `E1, E2…`**, `arka-ecosistema/ECOSISTEMA.md`, contratos entre apps, `docs/INTEGRACION_<CONSUMIDOR>.md`: no hay plan multi-fase, otras apps ni API para consumidores.
- **Emoji en commits**: no se adopta.

## 12. Base mínima del protocolo (§12) que sigue pendiente

No son exenciones: son [obligatorio] o [default] del protocolo que esta app aún no cumple. Cada uno es una entrega propia o una decisión de Hugo, y se listan en `docs/ESTADO.md` §3.6.

- Fila 13 · **Bitácora / log de operación** (`arkaphoto_bitacora` + vista en Admin con filtros).
- Fila 14 · **Usuarios y permisos desde la app** (hoy el alta es en Supabase → Authentication → Users).
- Fila 17 · **Entrada por el portal (handoff)**: hoy el login es propio (código por Resend).
- Fila 19 [default] · **Pestaña Roadmap**.
- Fila 15 [default] · Monitoreo de consumo por empresa: existe solo el panel de espacio y costo por usuario.
- Reglas de `verificar.js` de "Estándar 2.1 §14": no estaban a la vista al adoptar; el script cubre las que nombra el protocolo 1.5.
