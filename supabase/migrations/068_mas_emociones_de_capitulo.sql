-- Libris — migración 068: más emociones de capítulo. Se suman nueve
-- opciones nuevas a las seis de la migración 067 — "me hizo llorar",
-- "me emocionó", "me dio rabia", "me dio miedo", "me explotó la
-- cabeza", "me enamoré", "vergüenza ajena", "me hizo pensar" y "me
-- encantó" — y la palabra que usa la app para esto pasa de "insignia"
-- a "emoción" (solo en la interfaz: la tabla, sus columnas y sus
-- políticas quedan exactamente igual, no hace falta tocar nada más
-- acá por el cambio de nombre).
--
-- No se puede "alter table ... add check" sobre un check ya existente
-- con el mismo nombre, así que se saca el viejo y se pone uno nuevo con
-- la lista completa — "drop constraint if exists" para poder volver a
-- correr esto sin romper si quedó cortado a mitad de camino. El nombre
-- "chapter_badges_kind_check" es el que Postgres le puso solo al check
-- de la columna "kind" en la migración 067 (nunca se le dio uno
-- explícito ahí).
alter table public.chapter_badges drop constraint if exists chapter_badges_kind_check;
alter table public.chapter_badges add constraint chapter_badges_kind_check
  check (kind in (
    'engancho', 'corazon_roto', 'risa', 'sorpresa', 'fome', 'lo_deje',
    'llanto', 'conmovio', 'rabia', 'miedo', 'giro', 'enamoro', 'verguenza_ajena', 'reflexivo', 'encanto'
  ));
