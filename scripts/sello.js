#!/usr/bin/env node
/* ARKAPHOTO · scripts/sello.js · Protocolo de entrega v1.5 (§2.6, §3, §7.7)
   Uso: node scripts/sello.js   (raíz del repo, ANTES de git add / commit)
   Corre verificar.js; con errores no sella y sale con código 1. Sin errores escribe "sello" en public/sistema.json.
   El sello registra la última actualización verificada del repo: commit_base es el commit ANTERIOR al que se va a crear.
   Adaptación a esta app: sistema.json vive en public/ (lo único que Vercel sirve) y, como no hay Edge de Supabase,
   "edge" queda vacío y la versión del backend (api/_version.js) va en "api". */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(DIR, '..');
const SISTEMA = 'public/sistema.json';

const v = spawnSync(process.execPath, [path.join(DIR, 'verificar.js')], { cwd: ROOT, env: { ...process.env, SELLO: '1' }, encoding: 'utf8' });
process.stdout.write(v.stdout || ''); process.stderr.write(v.stderr || '');
const resumen = ((v.stdout || '').match(/verificar\.js: (\d+ OK · \d+ avisos · \d+ errores)/) || [])[1];
if (v.status !== 0 || !resumen) { console.error('\nsello.js: NO se selló — verificar.js terminó con errores. Corrige las líneas ERROR y vuelve a correrlo.'); process.exit(1); }

const leer = f => (fs.existsSync(path.join(ROOT, f)) ? fs.readFileSync(path.join(ROOT, f), 'utf8') : '');
const m1 = (s, re) => (s.match(re) || [])[1] ?? null;
const git = (...a) => { try { return execFileSync('git', a, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(); } catch { return null; } };
const pendientes = git('status', '--porcelain', '--untracked-files=all');

let sis = {}; try { sis = JSON.parse(leer(SISTEMA) || '{}'); } catch { /* verificar.js ya lo habría detenido */ }
sis.sello = {
  at: new Date().toISOString(), origen: 'sello.js',
  rama: git('rev-parse', '--abbrev-ref', 'HEAD'),
  commit_base: git('rev-parse', '--short', 'HEAD'), commit_base_fecha: git('log', '-1', '--format=%cI'),
  archivos: pendientes == null ? null : pendientes.split(/\r?\n/).filter(l => l.trim() && !/sistema\.json"?$/.test(l)).length,
  versiones: { 'index.html': m1(leer('public/index.html'), /<!-- ARKAPHOTO v(\d+\.\d+\.\d+) -->/) },
  api: m1(leer('api/_version.js'), /export const VERSION = '(\d+\.\d+\.\d+)'/),
  migracion: +m1(leer('public/app.js'), /\bMIGRACION_ESPERADA:\s*(\d+)/) || null,
  edge: {},
  verificar: resumen,
};
fs.writeFileSync(path.join(ROOT, SISTEMA), JSON.stringify(sis, null, 2) + '\n');
console.log(`sello.js: ${SISTEMA} sellado. Sigue: git add · git commit · git push`);
