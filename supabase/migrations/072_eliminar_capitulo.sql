-- Borrar un capítulo, desde el modo edición de Tu camino (antes no existía
-- ningún permiso de DELETE para `chapters` — esta es la primera vez que se
-- puede borrar uno solo, a diferencia de borrar el libro entero).

-- Admin del club puede borrar capítulos de su propio club (mismo criterio
-- que ya usa la política de UPDATE de esta tabla).
create policy "administradores eliminan capítulos de su club"
on public.chapters for delete
using (
  exists (
    select 1 from club_books cb
    where cb.id = chapters.club_book_id and is_club_admin(cb.club_id)
  )
);

-- Sus comentarios (citas, notas de voz, texto — no las reseñas finales,
-- que no son de un capítulo puntual) se borran con él.
alter table public.comments drop constraint comments_chapter_id_fkey;
alter table public.comments add constraint comments_chapter_id_fkey
  foreign key (chapter_id) references public.chapters(id) on delete cascade;

-- El progreso de cada miembro NO se borra — solo deja de apuntar a un
-- capítulo que ya no existe (vuelve a quedar "sin marcar", como antes de
-- que alguien tocara un nodo del camino).
alter table public.reading_progress drop constraint reading_progress_chapter_id_fkey;
alter table public.reading_progress add constraint reading_progress_chapter_id_fkey
  foreign key (chapter_id) references public.chapters(id) on delete set null;

-- El historial de moderación tampoco se borra — solo pierde la referencia
-- a ese capítulo puntual.
alter table public.moderation_deletes drop constraint moderation_deletes_chapter_id_fkey;
alter table public.moderation_deletes add constraint moderation_deletes_chapter_id_fkey
  foreign key (chapter_id) references public.chapters(id) on delete set null;
