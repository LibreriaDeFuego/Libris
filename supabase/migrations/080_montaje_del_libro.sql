-- Libris — migración 080: cómo va puesto el libro en el banderín de cada
-- club, elegido en "Decorar" aparte del modelo (077) y la medalla (079).
-- Vacío = el que viene con su modelo (src/lib/clubBanners.js, que también
-- tiene la lista). La política de siempre (migración 009) ya deja que solo
-- los administradores editen el club.
--
-- Se puede volver a correr sin romper nada.

alter table public.clubs add column if not exists banner_mount text
  check (banner_mount ~ '^[a-z]{1,20}$');
