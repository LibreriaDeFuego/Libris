-- Libris — migración 077: el banderín de cada club en "Mis clubes de
-- lectura". Modelo de la tela y color, los mismos para todos los
-- integrantes. Vacío = el Clásico, con el color que le toca según su id
-- (src/lib/clubBanners.js, que también tiene la lista de modelos). La
-- política de siempre (migración 009) ya deja que solo los administradores
-- editen el club.
--
-- Se puede volver a correr sin romper nada.

alter table public.clubs add column if not exists banner_model text
  check (banner_model ~ '^[a-z]{1,20}$');
alter table public.clubs add column if not exists banner_color text
  check (banner_color ~ '^[a-z]{1,20}$');
