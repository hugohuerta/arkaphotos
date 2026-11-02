// POST /api/thumbs
//   { pendientes:true }        → { pendientes:n } fotos sin miniatura
//   { lote, seqs:[n] }         → genera las miniaturas de esas posiciones (tras una subida desde el navegador)
//   { backfill:true, n }       → genera hasta n miniaturas pendientes (más recientes primero) en ≈45 s; el navegador llama en bucle
import { createClient } from '@supabase/supabase-js';
import { conVersion } from './_version.js';
import { generarThumb } from './_thumb.js';

export const config = { maxDuration: 60 };
const PRESUPUESTO_MS = 45000;
const CONCURRENCIA = 3;

export default async function handler(req, res) {
  conVersion(res);
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST' });
  const { SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY } = process.env;
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return res.status(500).json({ error: 'Faltan variables de Supabase' });
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!token) return res.status(401).json({ error: 'Sin sesión' });
  const admin = createClient(SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false } });
  const { data: { user }, error: uerr } = await admin.auth.getUser(token);
  if (uerr || !user) return res.status(401).json({ error: 'Sesión inválida' });

  const b = req.body || {};
  const pendientes = async () => { const { count } = await admin.from('arkaphoto_imagenes').select('id', { count: 'exact', head: true }).eq('user_id', user.id).is('thumb_ruta', null); return count ?? 0; };
  if (b.pendientes) return res.status(200).json({ pendientes: await pendientes() });

  let q = admin.from('arkaphoto_imagenes').select('id,user_id,lote,seq,ruta').eq('user_id', user.id).is('thumb_ruta', null).order('id', { ascending: false });
  if (b.lote) { q = q.eq('lote', String(b.lote)); if (Array.isArray(b.seqs) && b.seqs.length) q = q.in('seq', b.seqs.map(Number)); q = q.limit(64); }
  else if (b.backfill) q = q.limit(Math.min(Math.max(Number(b.n) || 60, 1), 200));
  else return res.status(400).json({ error: 'Parámetros inválidos' });
  const { data: filas, error } = await q;
  if (error) return res.status(500).json({ error: error.message });

  const inicio = Date.now(); const cola = (filas || []).slice(); let hechas = 0; const errores = [];
  const worker = async () => {
    while (cola.length && Date.now() - inicio < PRESUPUESTO_MS) {
      const f = cola.shift();
      try { await generarThumb(admin, f); hechas++; } catch (e) { errores.push(`${f.lote}-${f.seq}: ${String(e.message || e).slice(0, 120)}`); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(CONCURRENCIA, cola.length || 1) }, worker));
  res.status(200).json({ hechas, errores, restantes: b.backfill ? await pendientes() : cola.length, ms: Date.now() - inicio });
}
