-- Libris — migración 076: el decorado de Mi biblioteca. Lo que cada quien
-- elige en "Decorar": papel tapiz, repisa y dos adornos. Vacío = lo de
-- siempre (src/lib/libraryDecor.js, que también tiene las listas). La
-- política de siempre ya deja que cada quien edite solo lo suyo.
--
-- Se puede volver a correr sin romper nada.

alter table public.profiles add column if not exists library_paper text
  check (library_paper ~ '^[a-z]{1,20}$');
alter table public.profiles add column if not exists library_shelf text
  check (library_shelf ~ '^[a-z]{1,20}$');
alter table public.profiles add column if not exists library_ornaments text[]
  check (cardinality(library_ornaments) = 2 and array_to_string(library_ornaments, ' ', '?') ~ '^[a-z]{1,20} [a-z]{1,20}$');
