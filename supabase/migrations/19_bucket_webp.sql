-- ============================================================
-- ARKAPHOTO · migración 19 · el bucket acepta image/webp (miniaturas)
-- Versión de app asociada: v0.30.2
-- Fecha: 2026-12-17 · Chat: ARKAPHOTO — adopción protocolo 1.5
-- Reemplaza: la lista allowed_mime_types del bucket arkaphoto fijada en la migración 01 (vigente = esta)
-- Requiere: migraciones 01..18 aplicadas
-- Idempotente: sí
-- Datos: no toca (cambia la configuración del bucket; ni filas ni archivos)
-- Reversa: update storage.buckets set allowed_mime_types = array['image/jpeg','image/png'] where id = 'arkaphoto';  (las miniaturas ya subidas se quedan; dejan de poder subirse nuevas)
-- Verificación: 1712.6 (al final)
-- ============================================================

-- La migración 01 creó el bucket aceptando solo image/jpeg e image/png. Las miniaturas son webp (v0.27.0, migración 18),
-- así que Storage rechazaba cada una con "mime type image/webp is not supported" y ninguna foto llegó a tener miniatura.
-- El bucket sigue privado y con el mismo tope de 50 MB por archivo.
update storage.buckets
   set allowed_mime_types = array['image/jpeg','image/png','image/webp']
 where id = 'arkaphoto';

insert into public.arkaphoto_migraciones (num, nombre, version) values (19, '19_bucket_webp', 'v0.30.2')
on conflict (num) do update set nombre = excluded.nombre, version = excluded.version;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 1712.6 · ¿mig 19 aplicada? (esperado: 1 fila · mime = {image/jpeg,image/png,image/webp} · publico = false · migracion = 19)
-- select b.allowed_mime_types as mime, b.public as publico, (select max(num) from public.arkaphoto_migraciones) as migracion
--   from storage.buckets b where b.id = 'arkaphoto';
-- ------------------------------------------------------------
