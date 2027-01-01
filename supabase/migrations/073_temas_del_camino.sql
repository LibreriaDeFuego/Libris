-- Libris — migración 073: temas de "Tu camino". Así como los libros son
-- distintos, el fondo del camino también puede serlo. Tres niveles, del
-- más fuerte al más débil:
--   1. El tema propio de cada persona para ESE libro (club_book_themes).
--   2. El tema del club para ese libro, que fija un administrador
--      (club_books.theme).
--   3. El de siempre, "indice", si nadie eligió nada (theme = null).
--
-- Los nombres válidos viven en src/lib/pathThemes.js, no acá: sumar o
-- retirar un tema no debería pedir una migración. Un nombre que la app ya
-- no conoce se ignora y cae al siguiente nivel. Acá solo se cuida la forma.
--
-- Se puede volver a correr sin romper nada.

alter table public.club_books add column if not exists theme text;

alter table public.club_books drop constraint if exists club_books_theme_check;
alter table public.club_books add constraint club_books_theme_check
  check (theme is null or theme ~ '^[a-z]{1,30}$');

-- El UPDATE de club_books ya es solo para administradores (migración 056).

create table if not exists public.club_book_themes (
  club_book_id uuid not null references public.club_books(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  theme text not null check (theme ~ '^[a-z]{1,30}$'),
  updated_at timestamptz not null default now(),
  primary key (club_book_id, profile_id)
);

create index if not exists club_book_themes_profile_id_idx on public.club_book_themes(profile_id);

alter table public.club_book_themes enable row level security;

-- El tema propio es privado: a nadie más le sirve saber cuál usas.
drop policy if exists "cada quien ve su propio tema" on public.club_book_themes;
create policy "cada quien ve su propio tema"
  on public.club_book_themes for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "cada quien elige su propio tema" on public.club_book_themes;
create policy "cada quien elige su propio tema"
  on public.club_book_themes for insert to authenticated
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.club_books cb
      where cb.id = club_book_themes.club_book_id and public.is_club_member(cb.club_id)
    )
  );

drop policy if exists "cada quien cambia su propio tema" on public.club_book_themes;
create policy "cada quien cambia su propio tema"
  on public.club_book_themes for update to authenticated
  using (profile_id = (select auth.uid()))
  with check (
    profile_id = (select auth.uid())
    and exists (
      select 1 from public.club_books cb
      where cb.id = club_book_themes.club_book_id and public.is_club_member(cb.club_id)
    )
  );

drop policy if exists "cada quien saca su propio tema" on public.club_book_themes;
create policy "cada quien saca su propio tema"
  on public.club_book_themes for delete to authenticated
  using (profile_id = (select auth.uid()));
