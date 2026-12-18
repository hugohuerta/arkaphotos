#!/usr/bin/env node
/* ARKAPHOTO · scripts/verificar.js · Protocolo de entrega v1.5 (§2.2, §12, §13.1, Anexo B)
   Uso: node scripts/verificar.js   (desde la raíz del repo; sin dependencias)
   Salida: una línea por regla (OK / AVISO / ERROR) y el resumen
           "verificar.js: N OK · N avisos · N errores". Con errores sale con código 1 y sello.js no sella.
   Adaptación a esta app (declarada en CLAUDE.md §11): la página vive en public/, la lógica de servidor son
   funciones Vercel en api/ (no Edge de Supabase) y sistema.json se sirve desde public/.
   Las reglas de "Estándar 2.1 §14" no estaban a la vista al escribir este archivo: aquí están las que el
   protocolo 1.5 nombra en su texto. Si el Estándar pide más, se agregan en una entrega chore. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const APP = 'ARKAPHOTO';
const TABLA_MIG = 'arkaphoto_migraciones';
const MIG_DIR = 'supabase/migrations';
const SISTEMA = 'public/sistema.json';
const MIG_15 = 19;            // primera migración escrita bajo la 1.5 (cabecera con Datos y Reversa)
const MIG_CON_CABECERA = 3;   // 01 y 02 son anteriores a la cabecera fija; la 03 las registra
// Funciones que no piden sesión, con su razón (también anotadas en docs/OPERACION.md §1.2)
const ABIERTAS = {
  '/api/config': 'entrega URL y llave pública (anon)',
  '/api/version': 'solo versión y número de migración',
  '/api/auth/send': 'login: solo correos registrados y en lista blanca',
  '/api/auth/verify': 'login: valida el código de un solo uso',
};

const cuenta = { ok: 0, aviso: 0, error: 0 };
const ETQ = { ok: 'OK   ', aviso: 'AVISO', error: 'ERROR' };
const linea = (nivel, msg) => { cuenta[nivel]++; console.log(`${ETQ[nivel]} ${msg}`); };
const regla = (cond, bien, mal, nivel = 'error') => { linea(cond ? 'ok' : nivel, cond ? bien : mal); return !!cond; };
const existe = f => fs.existsSync(path.join(ROOT, f));
const leer = f => (existe(f) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '');
const lineas = s => s.split(/\r?\n/);
const m1 = (s, re) => (s.match(re) || [])[1] ?? null;

// ---- patrones tipo .gitignore / .vercelignore (lo suficiente para estas reglas: /ancla, dir/, *, **, !negación)
function patrones(texto) {
  return lineas(texto).map(l => l.trim()).filter(l => l && !l.startsWith('#')).map(l => {
    const niega = l.startsWith('!'); let p = niega ? l.slice(1) : l;
    p = p.replace(/\/+$/, '');
    const anclado = p.startsWith('/') || p.includes('/');
    p = p.replace(/^\//, '');
    const rx = p.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*\*/g, '\u0000').replace(/\*/g, '[^/]*').replace(/\u0000/g, '.*').replace(/\?/g, '[^/]');
    return { niega, re: new RegExp((anclado ? '^' : '(^|/)') + rx + '(/|$)') };
  });
}
const ignora = (pats, ruta) => { let ig = false; for (const p of pats) if (p.re.test(ruta)) ig = !p.niega; return ig; };

// ============================================================ 1. Estructura y documentos
console.log('— Estructura');
regla(existe('public/index.html') && existe('public/app.js'), 'página: public/index.html + public/app.js', 'falta public/index.html o public/app.js');
const sqlSueltos = existe('supabase') ? fs.readdirSync(path.join(ROOT, 'supabase')).filter(f => f.endsWith('.sql')) : [];
regla(existe(MIG_DIR) && !sqlSueltos.length, `migraciones en ${MIG_DIR}/`,
  `las migraciones van en ${MIG_DIR}/ (hay ${sqlSueltos.length} .sql sueltos en supabase/: moverlos con git mv)`);
regla(existe('scripts/sello.js'), 'scripts/verificar.js y scripts/sello.js', 'falta scripts/sello.js');
const pruebas = existe('tests') ? fs.readdirSync(path.join(ROOT, 'tests')).filter(f => f.endsWith('.test.js')) : [];
regla(pruebas.length, `tests/: ${pruebas.length} archivo(s) de prueba`, 'tests/ sin archivos *.test.js', 'aviso');
regla(existe('CLAUDE.md'), 'CLAUDE.md', 'falta CLAUDE.md');
regla(existe('docs/ESTADO.md') && existe('docs/CAMBIOS.md'), 'docs/ESTADO.md y docs/CAMBIOS.md', 'falta docs/ESTADO.md o docs/CAMBIOS.md');
for (const d of ['docs/CONCEPTO.md', `docs/OBJETIVOS_${APP}.md`, 'docs/OPERACION.md']) regla(existe(d), d, `falta ${d}`, 'aviso');

// ============================================================ 2. Versionamiento
console.log('— Versionamiento');
const html = leer('public/index.html'), js = leer('public/app.js'), ver = leer('api/_version.js');
const vHtml = m1(lineas(html)[1] || '', new RegExp(`^<!-- ${APP} v(\\d+\\.\\d+\\.\\d+) -->\\s*$`));
const vCfg = m1(js, /const CFG = \{[^}]*\bVERSION:\s*'(\d+\.\d+\.\d+)'/);
const cabecera = []; for (const l of lineas(js)) { if (!l.startsWith('//')) break; cabecera.push(l); }
const vCab = cabecera.map(l => m1(l, new RegExp(`^// ${APP} v(\\d+\\.\\d+\\.\\d+) — \\S`))).filter(Boolean);
const vApi = m1(ver, /export const VERSION = '(\d+\.\d+\.\d+)'/);
let pkg = {}; try { pkg = JSON.parse(leer('package.json') || '{}'); } catch { /* se reporta abajo */ }
regla(vHtml, `index.html línea 2: <!-- ${APP} v${vHtml} -->`, `index.html: la línea 2 debe ser <!-- ${APP} vX.Y.Z -->`);
regla(vCfg, `app.js CFG.VERSION = ${vCfg}`, 'app.js: no se encontró CFG.VERSION con formato X.Y.Z');
regla(vCab.length === 1 && cabecera.filter(l => /v\d+\.\d+\.\d+/.test(l)).length === 1, `app.js cabecera: solo la versión actual (v${vCab[0]})`,
  `app.js: la cabecera debe llevar una sola línea "// ${APP} vX.Y.Z — qué cambió" (el historial vive en docs/CAMBIOS.md)`);
regla(vHtml && vHtml === vCfg && vCfg === vCab[0] && vCfg === vApi && vCfg === pkg.version,
  `misma versión en comentario, CFG, cabecera, api/_version.js y package.json: ${vCfg}`,
  `versiones distintas: comentario ${vHtml} · CFG ${vCfg} · cabecera ${vCab[0] ?? null} · api ${vApi} · package.json ${pkg.version ?? null}`);
regla(/class="[^"]*\bver\b[^"]*"[^>]*id="verChip"/.test(html) && /\$\('verChip'\)\.textContent\s*=\s*'v'\s*\+\s*CFG\.VERSION/.test(js),
  'chip visible class="ver" lleno con CFG.VERSION', 'falta el chip visible class="ver" (id verChip) o no se llena con CFG.VERSION');
regla(new RegExp(`^- v${(vCfg || 'x').replace(/\./g, '\\.')} — `, 'm').test(leer('docs/CAMBIOS.md')), `docs/CAMBIOS.md tiene la línea de v${vCfg}`, `docs/CAMBIOS.md no tiene la línea de v${vCfg}`, 'aviso');
regla(leer('docs/ESTADO.md').includes(`Versión: v${vCfg}`), `docs/ESTADO.md declara v${vCfg}`, `docs/ESTADO.md no declara "Versión: v${vCfg}"`, 'aviso');

// ============================================================ 3. Migraciones
console.log('— Migraciones');
const migs = (existe(MIG_DIR) ? fs.readdirSync(path.join(ROOT, MIG_DIR)) : []).filter(f => f.endsWith('.sql')).sort();
const malNombre = migs.filter(f => !/^\d{2}_[a-z0-9_]+\.sql$/.test(f));
const nums = migs.filter(f => !malNombre.includes(f)).map(f => +f.slice(0, 2));
const maxMig = nums.length ? Math.max(...nums) : 0;
regla(!malNombre.length, 'nombres NN_descripcion.sql', `nombres fuera de formato NN_snake_case.sql: ${malNombre.join(', ')}`);
regla(nums.length && nums.every((n, i) => n === i + 1), `consecutivas 01–${String(maxMig).padStart(2, '0')} sin huecos ni repetidas`, `numeración con huecos o repetidas: ${nums.join(', ')}`);
const esperadaJs = +m1(js, /\bMIGRACION_ESPERADA:\s*(\d+)/), esperadaApi = +m1(ver, /export const MIGRACION_ESPERADA = (\d+)/);
regla(esperadaJs === maxMig && esperadaApi === maxMig, `MIGRACION_ESPERADA = ${maxMig} en app.js y api/_version.js`,
  `MIGRACION_ESPERADA no coincide con la última migración (${maxMig}): app.js ${esperadaJs} · api/_version.js ${esperadaApi}`);
const fallas = { cabecera: [], registro: [], notify: [], datos: [], rls: [], search: [], vista: [], abierta: [] };
const abiertasViejas = []; let tablas = 0, definers = 0;
for (const f of migs) {
  if (malNombre.includes(f)) continue;
  const n = +f.slice(0, 2), nn = f.slice(0, 2), crudo = leer(`${MIG_DIR}/${f}`);
  const sql = lineas(crudo).map(l => l.replace(/--.*$/, '')).join('\n');   // sin comentarios
  if (n >= MIG_CON_CABECERA) {
    if (!new RegExp(`^-- ${APP} · migración ${nn} · \\S`, 'm').test(crudo) || !/^-- Versión de app asociada: v\d+\.\d+\.\d+/m.test(crudo)
      || !/^-- Idempotente: /m.test(crudo) || !/^-- Verificación: /m.test(crudo)) fallas.cabecera.push(f);
    if (!new RegExp(`insert into (public\\.)?${TABLA_MIG}\\b[\\s\\S]*?\\(\\s*${n}\\s*,\\s*'${f.replace(/\.sql$/, '')}'`, 'i').test(sql)) fallas.registro.push(f);
    if (!/notify\s+pgrst\s*,\s*'reload schema'/i.test(sql)) fallas.notify.push(f);
  }
  if (n >= MIG_15 && (!/^-- Datos: \S/m.test(crudo) || !/^-- Reversa: \S/m.test(crudo))) fallas.datos.push(f);
  for (const t of sql.matchAll(/create table\s+(?:if not exists\s+)?(?:public\.)?([a-z0-9_]+)/gi)) {
    tablas++;
    if (!new RegExp(`alter table\\s+(?:public\\.)?${t[1]}\\s+enable row level security`, 'i').test(sql)) fallas.rls.push(`${f}: ${t[1]}`);
  }
  for (const d of sql.matchAll(/security definer/gi)) { definers++; if (!/^\s*security definer\s+set search_path\s*=/i.test(sql.slice(d.index, d.index + 80))) fallas.search.push(f); }
  if (/create\s+(or replace\s+)?view\b/i.test(sql) && !/security_invoker\s*=\s*(true|on)/i.test(sql)) fallas.vista.push(f);
  for (const p of sql.matchAll(/create policy[\s\S]*?;/gi)) if (/\bto\s+(public|anon)\b/i.test(p[0])) (n >= MIG_15 ? fallas.abierta : abiertasViejas).push(f);
}
regla(!fallas.cabecera.length, `cabecera fija en ${String(MIG_CON_CABECERA).padStart(2, '0')}–${String(maxMig).padStart(2, '0')}`, `cabecera fija incompleta: ${fallas.cabecera.join(', ')}`);
regla(!fallas.registro.length && !fallas.notify.length, `registro en ${TABLA_MIG} y notify pgrst al final de cada migración`,
  `sin registro propio en ${TABLA_MIG}: ${fallas.registro.join(', ') || '—'} · sin notify pgrst: ${fallas.notify.join(', ') || '—'}`);
regla(!fallas.datos.length, `cabecera con Datos y Reversa desde la migración ${MIG_15}${maxMig < MIG_15 ? ' (aún no hay ninguna)' : ''}`, `faltan las líneas "-- Datos:" / "-- Reversa:": ${fallas.datos.join(', ')}`);
regla(!fallas.rls.length, `RLS en la misma migración que crea la tabla (${tablas} tablas)`, `tablas sin "enable row level security" en su migración: ${fallas.rls.join(' · ')}`);
regla(!fallas.search.length, `security definer con search_path fijo (${definers} funciones)`, `security definer sin "set search_path": ${[...new Set(fallas.search)].join(', ')}`);
regla(!fallas.vista.length, 'vistas con security_invoker (o sin vistas)', `vistas sin security_invoker = true: ${fallas.vista.join(', ')}`);
regla(!fallas.abierta.length, `sin policies para public/anon desde la migración ${MIG_15}`, `policies para public o anon: ${fallas.abierta.join(', ')}`);
if (abiertasViejas.length) linea('aviso', `policy histórica para public/anon en ${[...new Set(abiertasViejas)].join(', ')} (anotada en docs/OPERACION.md §1.3; correrla sola reabre lo que una migración posterior cerró)`);

// ============================================================ 4. Funciones de servidor (api/, sustituyen a las Edge)
console.log('— Funciones api/');
const apis = [];
(function andar(dir) { for (const e of fs.readdirSync(path.join(ROOT, dir), { withFileTypes: true })) {
  const rel = `${dir}/${e.name}`;
  if (e.isDirectory()) andar(rel); else if (e.name.endsWith('.js') && !e.name.startsWith('_')) apis.push(rel);
} })('api');
const ep = f => '/' + f.replace(/\.js$/, '');
const sinVersion = apis.filter(f => !/\bconVersion\(res\)/.test(leer(f)));
regla(!sinVersion.length, `x-app-version en toda respuesta (${apis.length} funciones)`, `sin conVersion(res): ${sinVersion.join(', ')}`);
const usaServicio = f => /SUPABASE_SERVICE_ROLE_KEY|\badmin\(\)/.test(leer(f));
const sinAutoriza = apis.filter(f => !ABIERTAS[ep(f)] && usaServicio(f) && !/\.auth\.getUser\(token\)/.test(leer(f)));
regla(!sinAutoriza.length, `Autoriza: las ${apis.filter(f => !ABIERTAS[ep(f)]).length} funciones con service_role validan la sesión de quien llama`,
  `usan service_role sin validar a quien llama (auth.getUser): ${sinAutoriza.join(', ')}`);
const abiertasMal = apis.filter(f => !ABIERTAS[ep(f)] && !usaServicio(f)).concat(Object.keys(ABIERTAS).filter(e => !apis.some(f => ep(f) === e)));
regla(!abiertasMal.length, `funciones sin sesión anotadas: ${Object.keys(ABIERTAS).join(', ')}`, `la lista ABIERTAS de este script no coincide con api/: ${abiertasMal.join(', ')}`);
const enSistema = (m1(js, /const ENDPOINTS = \[([^\]]*)\]/) || '').match(/'[^']+'/g)?.map(s => s.slice(1, -1)) || [];
const debe = apis.map(ep).filter(e => e !== '/api/version').sort();
regla(JSON.stringify([...enSistema].sort()) === JSON.stringify(debe), `Sistema verifica las ${debe.length} funciones (+ /api/version)`,
  `ENDPOINTS de app.js no coincide con api/: faltan ${debe.filter(e => !enSistema.includes(e)).join(', ') || '—'} · sobran ${enSistema.filter(e => !debe.includes(e)).join(', ') || '—'}`);
const corsAbierto = apis.filter(f => /Access-Control-Allow-Origin['"]\s*,\s*['"]\*/.test(leer(f)));
regla(!corsAbierto.length, 'sin CORS abierto (*)', `Access-Control-Allow-Origin: * en ${corsAbierto.join(', ')}`);

// ============================================================ 5. Interfaz
console.log('— Interfaz');
regla(!/<input[^>]*type=["']?date/i.test(html + js), 'sin <input type=date> (captura en DD/MM/AAAA)', 'hay <input type="date">: la captura de fechas va en DD/MM/AAAA');
regla(!/toLocale(Date|Time)String\(/.test(js), 'fechas visibles con el formateador DD/MM/AAAA', 'app.js usa toLocaleDateString/toLocaleTimeString: usar fmtFecha / fmtFH', 'aviso');
const cdn = [...(html + '\n' + js).matchAll(/https:\/\/(?:cdn\.jsdelivr\.net|unpkg\.com|cdnjs\.cloudflare\.com)\/[^'"\s)>]+/g)].map(x => x[0]);
const cdnSinVersion = cdn.filter(u => !/(@|\/)\d+\.\d+\.\d+(\/|$)/.test(u));
regla(!cdnSinVersion.length, `CDN con versión exacta (${cdn.length} librerías)`, `CDN sin versión exacta: ${cdnSinVersion.join(', ')}`);
regla(![...html.matchAll(/<script\b([^>]*)>/gi)].some(s => !/\bsrc=/.test(s[1])), 'sin <script> en línea (la CSP no lo admite)', 'index.html tiene <script> en línea: la CSP de vercel.json lo bloquea');

// ============================================================ 6. Protocolo 1.5 (Anexo B)
console.log('— Protocolo 1.5');
let sis = null; try { sis = JSON.parse(leer(SISTEMA)); } catch { sis = null; }
const proto = m1(js, /const CFG = \{[^}]*\bPROTOCOLO:\s*'([\d.]+)'/);
regla(sis && ['app', 'protocolo', 'estandar', 'modelo'].every(k => typeof sis[k] === 'string' && sis[k]), `${SISTEMA} válido (app, protocolo, estandar, modelo)`,
  `${SISTEMA} no existe, no es JSON válido o le falta app / protocolo / estandar / modelo`);
regla(sis && proto && sis.protocolo === proto, `protocolo ${proto} en ${SISTEMA} = esperado en Sistema (CFG.PROTOCOLO)`, `${SISTEMA} declara protocolo ${sis?.protocolo ?? '—'} y CFG.PROTOCOLO espera ${proto ?? '—'}`);
const ctl = sis?.controles || {}, llaves = ['seguridad', 'respaldo', 'restauracion'];
if (regla(llaves.every(k => k in ctl && (ctl[k] === null || /^\d{4}-\d{2}-\d{2}$/.test(ctl[k]))), `${SISTEMA}: controles con seguridad, respaldo y restauracion`,
  `${SISTEMA}: controles debe tener seguridad, respaldo y restauracion (fecha AAAA-MM-DD o null)`)) {
  const nulos = llaves.filter(k => ctl[k] === null);
  if (nulos.length) linea('aviso', `controles sin ejecutar (null): ${nulos.join(', ')} — aparecen en ámbar en Sistema`);
}
regla(sis && !/@[a-z0-9-]+\.[a-z]{2,}|[A-Za-z]:\\\\|\/home\/|\/Users\//i.test(JSON.stringify(sis)), `${SISTEMA} es público: sin correos ni rutas internas`, `${SISTEMA} se publica: quitar correos y rutas internas`);
regla(new RegExp(`protocolo[^\\n]{0,80}\\b${(proto || 'x').replace('.', '\\.')}\\b`, 'i').test(leer('CLAUDE.md')), `CLAUDE.md declara el protocolo ${proto}`, `CLAUDE.md no declara el protocolo ${proto}`, 'aviso');
if (process.env.SELLO !== '1') regla(sis?.sello?.versiones?.['index.html'] === vCfg && sis?.sello?.migracion === maxMig && sis?.sello?.origen === 'sello.js',
  `sello al día (v${vCfg}, migración ${maxMig})`, `el sello no corresponde a v${vCfg} / migración ${maxMig} o no lo escribió sello.js: correr node scripts/sello.js antes de git add`, 'aviso');

const gi = leer('.gitignore'), patGit = patrones(gi);
regla(gi && ignora(patGit, '.env') && ignora(patGit, '.env.local'), '.gitignore excluye .env*', '.gitignore no existe o no excluye .env*', 'aviso');
const vi = leer('.vercelignore'), patVer = patrones(vi);
if (!existe('.vercelignore')) linea('aviso', '.vercelignore no existe');
else {
  const laApp = ['public/index.html', 'public/app.js', SISTEMA, 'package.json', 'vercel.json', ...apis, 'api/_version.js'];
  const fuera = laApp.filter(f => ignora(patVer, f));
  regla(!fuera.length, '.vercelignore no deja fuera la app (public/, api/, package.json, vercel.json)', `.vercelignore deja fuera la app: ${fuera.join(', ')}`);
  const debeExcluir = ['docs/ESTADO.md', `${MIG_DIR}/01_inicial.sql`, 'scripts/verificar.js', 'CLAUDE.md', 'README.md'];
  const dentro = debeExcluir.filter(f => !ignora(patVer, f));
  regla(!dentro.length, '.vercelignore excluye docs, supabase, scripts y *.md', `.vercelignore incompleta, no excluye: ${dentro.join(', ')}`, 'aviso');
}

// ---- ninguna llave ni secreto escrito en el repo (nunca se imprime el valor encontrado)
const SECRETOS = [
  ['llave privada PEM', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----/g],
  ['sb_secret', /\bsb_secret_[A-Za-z0-9_-]{16,}/g],
  ['token de acceso de Supabase', /\bsbp_[a-f0-9]{30,}/g],
  ['token de GitHub', /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/g],
  ['llave de Resend', /\bre_[A-Za-z0-9]{6,}_[A-Za-z0-9]{16,}/g],
  ['llave de Stripe', /\bsk_live_[A-Za-z0-9]{16,}/g],
  ['llave de AWS', /\b(?:AKIA|ASIA)[0-9A-Z]{16}\b/g],
];
const JWT = /\beyJ[A-Za-z0-9_-]{8,}\.(eyJ[A-Za-z0-9_-]{8,})\.[A-Za-z0-9_-]{8,}/g;
const hallazgos = []; let revisados = 0;
(function andar(dir) { for (const e of fs.readdirSync(path.join(ROOT, dir || '.'), { withFileTypes: true })) {
  const rel = dir ? `${dir}/${e.name}` : e.name;
  if (e.name === '.git') continue;
  const esEnv = /^\.env(\..+)?$/.test(e.name);
  if (ignora(patGit, rel)) continue;                       // lo que git no sube no es parte del repo
  if (e.isDirectory()) { andar(rel); continue; }
  if (esEnv) { hallazgos.push(`${rel}: archivo .env que .gitignore no excluye`); continue; }
  const st = fs.statSync(path.join(ROOT, rel)); if (st.size > 2 * 1024 * 1024) continue;
  const buf = fs.readFileSync(path.join(ROOT, rel)); if (buf.includes(0)) continue;   // binario
  revisados++;
  lineas(buf.toString('utf8')).forEach((l, i) => {
    for (const [nombre, re] of SECRETOS) { re.lastIndex = 0; if (re.test(l)) hallazgos.push(`${rel}:${i + 1}: ${nombre}`); }
    for (const j of l.matchAll(JWT)) {
      let rol = '?'; try { rol = JSON.parse(Buffer.from(j[1], 'base64url').toString('utf8')).role ?? 'sin role'; } catch { /* no decodificable */ }
      if (rol !== 'anon') hallazgos.push(`${rel}:${i + 1}: JWT con role "${rol}"`);
    }
  });
} })('');
regla(!hallazgos.length, `sin llaves ni secretos escritos (${revisados} archivos de texto revisados)`,
  `secretos en el repo (quitarlos del archivo Y rotarlos, §13.4): ${hallazgos.join(' · ')}`);

if (/\bconst ROADMAP\b/.test(js)) regla(new RegExp(`['"\`]v?${(vCfg || 'x').replace(/\./g, '\\.')}['"\`]`).test(m1(js, /const ROADMAP\s*=\s*([\s\S]*?)\n\};?\n/) || ''),
  `Roadmap: v${vCfg} tiene su línea en "Últimas versiones"`, `Roadmap: falta la línea de v${vCfg} en "Últimas versiones"`, 'aviso');

console.log(`\nverificar.js: ${cuenta.ok} OK · ${cuenta.aviso} avisos · ${cuenta.error} errores`);
process.exit(cuenta.error ? 1 : 0);
