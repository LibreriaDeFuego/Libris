-- Libris — migración 071: optimiza las políticas de RLS y suma índices
-- que faltaban. Pedido del 2027-01 al notar la app lenta en general, no
-- en una pantalla puntual — el advisor de performance de Supabase marcó
-- dos cosas reales:
--
-- 1) 47 políticas (y las funciones is_club_member/is_club_admin, las más
--    usadas de lejos — casi todo lo de un club pasa por alguna de las
--    dos) llaman `auth.uid()`/`auth.role()` tal cual, sin envolver en un
--    `select` — eso hace que Postgres las vuelva a calcular en CADA FILA
--    de la tabla en vez de una sola vez por consulta. Con tablas chicas
--    no se nota; apenas crecen, sí. El arreglo es mecánico: el mismo
--    chequeo de seguridad, letra por letra, solo que `auth.uid()` pasa a
--    ser `(select auth.uid())` — no cambia a quién deja pasar cada
--    política, solo cuántas veces Postgres hace el cálculo.
-- 2) 27 llaves foráneas sin índice — cada join por esa columna (ver
--    quién comentó qué, de qué capítulo, etc.) escaneaba la tabla entera
--    en vez de ir directo.
--
-- Nada de esto cambia qué puede ver o hacer cada quien — es today el
-- mismo comportamiento, solo que la base hace bastante menos trabajo
-- para llegar al mismo resultado.

-- ---------------------------------------------------------------------
-- Funciones: is_club_member/is_club_admin, la base de casi todas las
-- políticas de clubes. Mismo cuerpo, auth.uid() envuelto.
-- ---------------------------------------------------------------------
create or replace function public.is_club_member(target_club_id uuid)
returns boolean
language sql stable security definer
as $$
  select exists (
    select 1 from public.club_members
    where club_id = target_club_id and profile_id = (select auth.uid())
  );
$$;

create or replace function public.is_club_admin(target_club_id uuid)
returns boolean
language sql stable security definer
set search_path to 'public'
as $$
  select exists (
    select 1 from public.club_members
    where club_id = target_club_id and profile_id = (select auth.uid()) and role = 'admin'
  );
$$;

-- ---------------------------------------------------------------------
-- Políticas — mismo qual/with_check de siempre, auth.uid()/auth.role()
-- envueltos en (select ...).
-- ---------------------------------------------------------------------

alter policy "authenticated users create books" on public.books
  with check ((select auth.role()) = 'authenticated'::text);

alter policy "books are readable by authenticated users" on public.books
  using ((select auth.role()) = 'authenticated'::text);

alter policy "cada quien cambia su propia insignia" on public.chapter_badges
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

alter policy "cada quien pone su propia insignia" on public.chapter_badges
  with check (
    (profile_id = (select auth.uid()))
    and (exists (select 1 from club_books cb where cb.id = chapter_badges.club_book_id and is_club_member(cb.club_id)))
  );

alter policy "cada quien saca su propia insignia" on public.chapter_badges
  using (profile_id = (select auth.uid()));

alter policy "cada quien responde una vez por pregunta" on public.chapter_question_answers
  with check (
    (profile_id = (select auth.uid()))
    and (exists (
      select 1 from chapter_questions q join club_books cb on cb.id = q.club_book_id
      where q.id = chapter_question_answers.question_id and is_club_member(cb.club_id)
    ))
  );

alter policy "miembros arman preguntas de capítulo" on public.chapter_questions
  with check (
    (created_by = (select auth.uid()))
    and (exists (select 1 from club_books cb where cb.id = chapter_questions.club_book_id and is_club_member(cb.club_id)))
  );

alter policy "quien armó la pregunta o un administrador la borran" on public.chapter_questions
  using (
    (created_by = (select auth.uid()))
    or (exists (
      select 1 from club_books cb join club_members m on m.club_id = cb.club_id
      where cb.id = chapter_questions.club_book_id and m.profile_id = (select auth.uid()) and m.role = 'admin'::text
    ))
  );

alter policy "quien armó la pregunta o un administrador la editan" on public.chapter_questions
  using (
    (created_by = (select auth.uid()))
    or (exists (
      select 1 from club_books cb join club_members m on m.club_id = cb.club_id
      where cb.id = chapter_questions.club_book_id and m.profile_id = (select auth.uid()) and m.role = 'admin'::text
    ))
  );

alter policy "cualquiera postula a un club que reciba solicitudes" on public.club_join_requests
  with check (
    (profile_id = (select auth.uid()))
    and (exists (select 1 from clubs c where c.id = club_join_requests.club_id and c.join_mode = 'request'::text))
    and (not exists (select 1 from club_members m where m.club_id = club_join_requests.club_id and m.profile_id = (select auth.uid())))
  );

alter policy "el solicitante puede volver a postular si lo rechazaron" on public.club_join_requests
  using ((profile_id = (select auth.uid())) and (status = 'rejected'::text))
  with check ((profile_id = (select auth.uid())) and (status = 'pending'::text));

alter policy "el solicitante ve sus propias solicitudes" on public.club_join_requests
  using (profile_id = (select auth.uid()));

alter policy "users join clubs (insert own membership)" on public.club_members
  with check (profile_id = (select auth.uid()));

alter policy "authenticated users create clubs" on public.clubs
  with check ((select auth.uid()) = created_by);

alter policy "members and creator read their clubs" on public.clubs
  using (is_club_member(id) or (created_by = (select auth.uid())));

alter policy "cada quien pone sus propios likes en comentarios" on public.comment_likes
  with check (
    (profile_id = (select auth.uid()))
    and (exists (select 1 from comments c join club_books cb on cb.id = c.club_book_id where c.id = comment_likes.comment_id and is_club_member(cb.club_id)))
  );

alter policy "cada quien saca sus propios likes en comentarios" on public.comment_likes
  using (profile_id = (select auth.uid()));

alter policy "cada quien agrega fotos a su propio comentario" on public.comment_photos
  with check (exists (select 1 from comments c where c.id = comment_photos.comment_id and c.profile_id = (select auth.uid())));

alter policy "cada quien borra las fotos de su propio comentario" on public.comment_photos
  using (exists (select 1 from comments c where c.id = comment_photos.comment_id and c.profile_id = (select auth.uid())));

alter policy "borra comentarios propios, o ajenos si sos admin del club" on public.comments
  using (
    ((profile_id = (select auth.uid())) and (kind = any (array['review'::text, 'quote'::text, 'text'::text, 'voice'::text])))
    or ((kind = any (array['quote'::text, 'text'::text, 'voice'::text])) and (exists (select 1 from club_books cb where cb.id = comments.club_book_id and is_club_admin(cb.club_id))))
  );

alter policy "cada quien edita sus propios comentarios" on public.comments
  using ((profile_id = (select auth.uid())) and (kind = any (array['review'::text, 'quote'::text, 'text'::text, 'voice'::text])))
  with check ((profile_id = (select auth.uid())) and (kind = any (array['review'::text, 'quote'::text, 'text'::text, 'voice'::text])));

alter policy "members post comments in their clubs" on public.comments
  with check (
    (profile_id = (select auth.uid()))
    and (
      ((repost_id is null) and (exists (select 1 from club_books cb where cb.id = comments.club_book_id and is_club_member(cb.club_id))))
      or ((repost_id is not null) and can_comment_on_repost(repost_id))
    )
  );

alter policy "cada quien deja de seguir por su cuenta" on public.follows
  using (follower_id = (select auth.uid()));

alter policy "cada quien sigue por su cuenta" on public.follows
  with check (follower_id = (select auth.uid()));

alter policy "administradores registran sus borrados de moderación" on public.moderation_deletes
  with check (
    (actor_profile_id = (select auth.uid()))
    and (exists (select 1 from club_books cb where cb.id = moderation_deletes.club_book_id and is_club_admin(cb.club_id)))
  );

alter policy "cada quien ve sus propios avisos de moderación" on public.moderation_deletes
  using (target_profile_id = (select auth.uid()));

alter policy "cada quien agrega los suyos" on public.personal_books
  with check (profile_id = (select auth.uid()));

alter policy "cada quien borra los suyos" on public.personal_books
  using (profile_id = (select auth.uid()));

alter policy "cada quien edita los suyos" on public.personal_books
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

alter policy "cada quien publica sus propios comentarios en fotos" on public.post_comments
  with check ((profile_id = (select auth.uid())) and ((repost_id is null) or can_comment_on_repost(repost_id)));

alter policy "cada quien pone sus propios likes en fotos" on public.post_likes
  with check (profile_id = (select auth.uid()));

alter policy "cada quien saca sus propios likes en fotos" on public.post_likes
  using (profile_id = (select auth.uid()));

alter policy "cada quien borra las suyas" on public.posts
  using (profile_id = (select auth.uid()));

alter policy "cada quien edita el texto de sus propias fotos" on public.posts
  using (profile_id = (select auth.uid()))
  with check (profile_id = (select auth.uid()));

alter policy "cada quien publica las suyas" on public.posts
  with check (profile_id = (select auth.uid()));

alter policy "cada quien pone su me gusta" on public.profile_quote_likes
  with check (profile_id = (select auth.uid()));

alter policy "cada quien saca su me gusta" on public.profile_quote_likes
  using (profile_id = (select auth.uid()));

alter policy "cada quien agrega las suyas" on public.profile_quotes
  with check (profile_id = (select auth.uid()));

alter policy "cada quien borra las suyas" on public.profile_quotes
  using (profile_id = (select auth.uid()));

alter policy "profiles are readable by authenticated users" on public.profiles
  using ((select auth.role()) = 'authenticated'::text);

alter policy "users insert their own profile" on public.profiles
  with check ((select auth.uid()) = id);

alter policy "users manage their own profile" on public.profiles
  using ((select auth.uid()) = id);

alter policy "users create progress in clubs they belong to" on public.reading_progress
  with check (
    (profile_id = (select auth.uid()))
    and (exists (select 1 from club_books cb where cb.id = reading_progress.club_book_id and is_club_member(cb.club_id)))
  );

alter policy "users update their own progress" on public.reading_progress
  using (profile_id = (select auth.uid()));

alter policy "cada quien saca sus propios reposts" on public.reposts
  using (profile_id = (select auth.uid()));

alter policy "cada quien ve sus propios reposts" on public.reposts
  using (profile_id = (select auth.uid()));

alter policy "repostear solo contenido elegible para el feed" on public.reposts
  with check ((profile_id = (select auth.uid())) and ((post_id is not null) or can_repost_comment(comment_id)));

-- ---------------------------------------------------------------------
-- Índices que faltaban en llaves foráneas.
-- ---------------------------------------------------------------------
create index if not exists idx_chapter_badges_profile_id on public.chapter_badges(profile_id);
create index if not exists idx_chapter_question_answers_profile_id on public.chapter_question_answers(profile_id);
create index if not exists idx_chapter_questions_club_book_id on public.chapter_questions(club_book_id);
create index if not exists idx_chapter_questions_created_by on public.chapter_questions(created_by);
create index if not exists idx_chapters_volume_id on public.chapters(volume_id);
create index if not exists idx_club_books_book_id on public.club_books(book_id);
create index if not exists idx_club_join_requests_profile_id on public.club_join_requests(profile_id);
create index if not exists idx_clubs_created_by on public.clubs(created_by);
create index if not exists idx_comment_likes_profile_id on public.comment_likes(profile_id);
create index if not exists idx_comments_chapter_id on public.comments(chapter_id);
create index if not exists idx_comments_profile_id on public.comments(profile_id);
create index if not exists idx_comments_repost_id on public.comments(repost_id);
create index if not exists idx_follows_followed_id on public.follows(followed_id);
create index if not exists idx_moderation_deletes_actor_profile_id on public.moderation_deletes(actor_profile_id);
create index if not exists idx_moderation_deletes_chapter_id on public.moderation_deletes(chapter_id);
create index if not exists idx_moderation_deletes_club_book_id on public.moderation_deletes(club_book_id);
create index if not exists idx_personal_books_profile_id on public.personal_books(profile_id);
create index if not exists idx_post_comments_post_id on public.post_comments(post_id);
create index if not exists idx_post_comments_profile_id on public.post_comments(profile_id);
create index if not exists idx_post_comments_repost_id on public.post_comments(repost_id);
create index if not exists idx_post_likes_profile_id on public.post_likes(profile_id);
create index if not exists idx_posts_profile_id on public.posts(profile_id);
create index if not exists idx_profile_quote_likes_profile_id on public.profile_quote_likes(profile_id);
create index if not exists idx_profile_quotes_profile_id on public.profile_quotes(profile_id);
create index if not exists idx_reading_progress_chapter_id on public.reading_progress(chapter_id);
create index if not exists idx_reposts_comment_id on public.reposts(comment_id);
create index if not exists idx_reposts_post_id on public.reposts(post_id);
