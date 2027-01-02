-- Libris — migración 079: la medalla del banderín de cada club, elegida en
-- "Decorar" aparte del modelo (077). Vacío = la que viene con su modelo
-- (src/lib/clubBanners.js, que también tiene la lista de medallas). La
-- política de siempre (migración 009) ya deja que solo los administradores
-- editen el club.
--
-- Se puede volver a correr sin romper nada.

alter table public.clubs add column if not exists banner_medal text
  check (banner_medal ~ '^[a-z]{1,20}$');
