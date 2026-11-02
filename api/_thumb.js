// Miniaturas para la galería: webp de hasta 480 px (lado mayor), ~20–40 KB, en el mismo bucket privado,
// en <uid>/<lote>/t/<lote>-<seq>.webp (primera carpeta = uid, así aplican las mismas policies de Storage).
// La galería firma y muestra la miniatura; el original solo se baja en pase, guardar, abrir y ZIP.
import sharp from 'sharp';

export const THUMB_PX = 480;
export const rutaThumb = (uid, lote, seq) => `${uid}/${lote}/t/${lote}-${seq}.webp`;

export function miniatura(buf) {
  return sharp(buf, { failOn: 'none' }).rotate().resize({ width: THUMB_PX, height: THUMB_PX, fit: 'inside', withoutEnlargement: true }).webp({ quality: 72 }).toBuffer();
}

// Genera y registra la miniatura de una fila de arkaphoto_imagenes. Si ya se tiene el original en memoria se pasa `buf`.
export async function generarThumb(admin, fila, buf = null) {
  if (!buf) {
    const { data, error } = await admin.storage.from('arkaphoto').download(fila.ruta);
    if (error) throw new Error(`descarga: ${error.message}`);
    buf = Buffer.from(await data.arrayBuffer());
  }
  const t = await miniatura(buf);
  const tr = rutaThumb(fila.user_id, fila.lote, fila.seq);
  const up = await admin.storage.from('arkaphoto').upload(tr, t, { contentType: 'image/webp', upsert: true });
  if (up.error) throw new Error(`subida: ${up.error.message}`);
  const upd = await admin.from('arkaphoto_imagenes').update({ thumb_ruta: tr }).eq('id', fila.id);
  if (upd.error) throw new Error(`registro: ${upd.error.message}`);
  return { ruta: tr, bytes: t.length };
}
