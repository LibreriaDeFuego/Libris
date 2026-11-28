-- Libris — migración 069: todavía más emociones de capítulo. Se suman
-- dieciocho opciones nuevas a las quince de las migraciones 067/068 —
-- qué asco, me frustró, me dejó en shock, me relajó, me tuvo en
-- tensión, me dio ternura, me dejó triste, me dio escalofríos, me dejó
-- sin palabras, qué alivio, me inspiró, me dio nostalgia, no entendí
-- nada, me hizo sentir orgullo, me llegó al alma, muy cinematográfico,
-- me deslumbró y me decepcionó.
--
-- Mismo mecanismo que la 068: se saca el check viejo y se pone uno
-- nuevo con la lista completa (las quince de antes más las dieciocho
-- de acá) — "drop constraint if exists" para poder volver a correr
-- esto sin romper si quedó cortado a mitad de camino.
alter table public.chapter_badges drop constraint if exists chapter_badges_kind_check;
alter table public.chapter_badges add constraint chapter_badges_kind_check
  check (kind in (
    'engancho', 'corazon_roto', 'risa', 'sorpresa', 'fome', 'lo_deje',
    'llanto', 'conmovio', 'rabia', 'miedo', 'giro', 'enamoro', 'verguenza_ajena', 'reflexivo', 'encanto',
    'asco', 'frustracion', 'shock', 'calma', 'tension', 'ternura', 'tristeza', 'escalofrios', 'sin_palabras',
    'alivio', 'inspiro', 'nostalgia', 'confusion', 'orgullo', 'alma', 'cinematico', 'admiracion', 'decepcion'
  ));
