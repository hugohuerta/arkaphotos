-- ============================================================
-- ARKAPHOTO · migración 18 · miniaturas (thumb_ruta) para la galería
-- Versión de app asociada: v0.27.0
-- Fecha: 2026-11-02 · Chat: ARKAPHOTO — organizador de lotes
-- Reemplaza: nada
-- Requiere: migraciones 01..17 aplicadas
-- Idempotente: sí
-- Verificación: 0211.1 (al final)
-- ============================================================

-- thumb_ruta: objeto webp de ~480 px en el mismo bucket (<uid>/<lote>/t/<lote>-<seq>.webp), generado por api/_thumb.js.
-- null = pendiente; la galería usa el original mientras tanto. Índice parcial para el backfill (más recientes primero).
alter table public.arkaphoto_imagenes
  add column if not exists thumb_ruta text;
create index if not exists arkaphoto_imagenes_sin_thumb on public.arkaphoto_imagenes (user_id, id desc) where thumb_ruta is null;

grant select, insert, update, delete on public.arkaphoto_imagenes to authenticated, service_role;

insert into public.arkaphoto_migraciones (num, nombre, version) values (18, '18_miniaturas', 'v0.27.0')
on conflict (num) do update set nombre = excluded.nombre, version = excluded.version;

notify pgrst, 'reload schema';

-- ------------------------------------------------------------
-- 0211.1 · ¿mig 18 aplicada? (esperado: 2 filas: columna thumb_ruta · índice arkaphoto_imagenes_sin_thumb)
-- select 'columna' tipo, column_name valor from information_schema.columns where table_name='arkaphoto_imagenes' and column_name='thumb_ruta'
-- union all select 'indice', indexname from pg_indexes where indexname='arkaphoto_imagenes_sin_thumb';
-- ------------------------------------------------------------
