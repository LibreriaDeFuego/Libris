-- Libris — migración 070: doce emociones más. Se suman a las treinta y
-- tres de las migraciones 067/068/069 — me hizo sonreír, qué
-- ingenioso, me hizo sentir cómplice, me identifiqué, me pareció
-- mágico, me subió la adrenalina, me incomodó, me angustió, me
-- indignó, me dejó con la duda, qué personaje y me dejó indiferente.
--
-- Mismo mecanismo que la 068 y la 069: se saca el check viejo y se
-- pone uno nuevo con la lista completa — "drop constraint if exists"
-- para poder volver a correr esto sin romper si quedó cortado a mitad
-- de camino.
alter table public.chapter_badges drop constraint if exists chapter_badges_kind_check;
alter table public.chapter_badges add constraint chapter_badges_kind_check
  check (kind in (
    'engancho', 'corazon_roto', 'risa', 'sorpresa', 'fome', 'lo_deje',
    'llanto', 'conmovio', 'rabia', 'miedo', 'giro', 'enamoro', 'verguenza_ajena', 'reflexivo', 'encanto',
    'asco', 'frustracion', 'shock', 'calma', 'tension', 'ternura', 'tristeza', 'escalofrios', 'sin_palabras',
    'alivio', 'inspiro', 'nostalgia', 'confusion', 'orgullo', 'alma', 'cinematico', 'admiracion', 'decepcion',
    'sonrisa', 'ingenio', 'complicidad', 'identificacion', 'magia', 'adrenalina', 'incomodidad', 'angustia',
    'indignacion', 'intriga', 'personaje', 'indiferencia'
  ));
