-- Libris — migración 074: avisos de lectura en Inicio. Cuando alguien
-- empieza o termina un libro, Inicio lo cuenta ("Camila empezó…").
--
-- - Solo desde esta migración en adelante: cada aviso es una fila que crea
--   un trigger en el momento, así que no aparece nada de lo ya leído, ni
--   corregir una fecha vieja genera un aviso.
-- - Nunca se dice en qué club se lee. Y se mantiene la regla de siempre
--   (profile_books_read, migración 048): lo de un club solo con invitación
--   lo ven únicamente sus miembros.
-- - Cada persona puede apagarlos en "Editar perfil". Apagados, no se crean
--   avisos nuevos y los anteriores dejan de verse.
--
-- Se puede volver a correr sin romper nada.

alter table public.profiles add column if not exists share_started boolean not null default true;
alter table public.profiles add column if not exists share_finished boolean not null default true;

create table if not exists public.reading_notices (
  id uuid primary key default gen_random_uuid(),
  profile_id uuid not null references public.profiles(id) on delete cascade,
  kind text not null check (kind in ('started', 'finished')),
  -- Uno de los dos: un libro de club, o uno agregado a mano.
  club_book_id uuid references public.club_books(id) on delete cascade,
  personal_book_id uuid references public.personal_books(id) on delete cascade,
  created_at timestamptz not null default now(),
  check (num_nonnulls(club_book_id, personal_book_id) = 1),
  unique (profile_id, club_book_id, kind),
  unique (personal_book_id, kind)
);

create index if not exists reading_notices_created_at_idx on public.reading_notices(created_at desc);
create index if not exists reading_notices_club_book_id_idx on public.reading_notices(club_book_id);

create table if not exists public.reading_notice_likes (
  notice_id uuid not null references public.reading_notices(id) on delete cascade,
  profile_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (notice_id, profile_id)
);

create index if not exists reading_notice_likes_profile_id_idx on public.reading_notice_likes(profile_id);

-- ============================================================
-- Quién puede ver un aviso
-- ============================================================
create or replace function public.can_see_reading_notice(target_notice_id uuid)
returns boolean
language sql security definer stable set search_path = public
as $$
  select exists (
    select 1
      from reading_notices n
      join profiles p on p.id = n.profile_id
      left join club_books cb on cb.id = n.club_book_id
      left join clubs cl on cl.id = cb.club_id
     where n.id = target_notice_id
       and auth.uid() is not null
       and case n.kind when 'started' then p.share_started else p.share_finished end
       and (
         n.club_book_id is null
         or n.profile_id = auth.uid()
         or cl.join_mode <> 'invite'
         or exists (select 1 from club_members m where m.club_id = cl.id and m.profile_id = auth.uid())
       )
  );
$$;

revoke all on function public.can_see_reading_notice(uuid) from public, anon;
grant execute on function public.can_see_reading_notice(uuid) to authenticated;

-- ============================================================
-- Permisos: los avisos solo los crea el trigger; cada quien puede borrar
-- los suyos. Los de los demás llegan por reading_feed, no por la tabla.
-- ============================================================
alter table public.reading_notices enable row level security;
alter table public.reading_notice_likes enable row level security;

drop policy if exists "cada quien ve sus propios avisos" on public.reading_notices;
create policy "cada quien ve sus propios avisos"
  on public.reading_notices for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "cada quien borra sus propios avisos" on public.reading_notices;
create policy "cada quien borra sus propios avisos"
  on public.reading_notices for delete to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "cada quien ve sus me gusta en avisos" on public.reading_notice_likes;
create policy "cada quien ve sus me gusta en avisos"
  on public.reading_notice_likes for select to authenticated
  using (profile_id = (select auth.uid()));

drop policy if exists "cada quien pone su me gusta en avisos" on public.reading_notice_likes;
create policy "cada quien pone su me gusta en avisos"
  on public.reading_notice_likes for insert to authenticated
  with check (profile_id = (select auth.uid()) and public.can_see_reading_notice(notice_id));

drop policy if exists "cada quien saca su me gusta en avisos" on public.reading_notice_likes;
create policy "cada quien saca su me gusta en avisos"
  on public.reading_notice_likes for delete to authenticated
  using (profile_id = (select auth.uid()));

-- ============================================================
-- Cuándo se crea un aviso
-- ============================================================
-- Un libro de club se empieza con el primer avance registrado. Uno agregado
-- a mano, al ponerle la fecha. Una fecha de hace más de una semana es
-- alguien poniendo al día su biblioteca: no es novedad.
create or replace function public.create_reading_notice()
returns trigger
language plpgsql security definer set search_path = public
as $$
declare
  is_club boolean := tg_table_name = 'reading_progress';
  was_started boolean := false;
  was_finished boolean := false;
  new_kind text;
begin
  if tg_op = 'UPDATE' then
    was_started := is_club or old.started_at is not null;
    was_finished := old.finished_at is not null;
  end if;

  if new.finished_at is not null then
    if not was_finished and new.finished_at::date between current_date - 7 and current_date + 1 then
      new_kind := 'finished';
    end if;
  elsif new.started_at is not null and not was_started and not was_finished
    and new.started_at::date between current_date - 7 and current_date + 1 then
    new_kind := 'started';
  end if;

  if new_kind is null or not exists (
    select 1 from profiles p where p.id = new.profile_id
      and case new_kind when 'started' then p.share_started else p.share_finished end
  ) then
    return null;
  end if;

  if is_club then
    insert into reading_notices (profile_id, kind, club_book_id)
    values (new.profile_id, new_kind, new.club_book_id) on conflict do nothing;
  else
    insert into reading_notices (profile_id, kind, personal_book_id)
    values (new.profile_id, new_kind, new.id) on conflict do nothing;
  end if;
  return null;
exception when others then
  -- Un aviso que falla nunca debe impedir guardar el avance.
  raise warning 'aviso de lectura: %', sqlerrm;
  return null;
end;
$$;

revoke all on function public.create_reading_notice() from public, anon, authenticated;

drop trigger if exists trg_reading_notice on public.reading_progress;
create trigger trg_reading_notice
  after insert or update of finished_at on public.reading_progress
  for each row execute function public.create_reading_notice();

drop trigger if exists trg_reading_notice on public.personal_books;
create trigger trg_reading_notice
  after insert or update of started_at, finished_at on public.personal_books
  for each row execute function public.create_reading_notice();

-- ============================================================
-- Los avisos para Inicio
-- ============================================================
-- "days" es null cuando no se sabe de verdad: se empezó y terminó el mismo
-- día (lo usual es haberlo registrado recién al final), o "empezaste" quedó
-- en el momento exacto en que corrió la migración 047. Un aviso de término
-- deja de verse si la persona quita esa fecha.
create or replace function public.reading_feed(limit_count int default 30)
returns table (
  id uuid, kind text, notice text, created_at timestamptz,
  profile_id uuid, display_name text, avatar_url text,
  book_title text, book_author text, book_cover_url text,
  days int, like_count int, liked_by_me boolean
)
language sql security definer stable set search_path = public
as $$
  select n.id, 'notice'::text, n.kind, n.created_at,
         n.profile_id, p.display_name, p.avatar_url,
         coalesce(b.title, pb.title), coalesce(b.author, pb.author), coalesce(b.cover_url, pb.cover_url),
         case
           when n.kind = 'finished'
            and d.finished > d.started
            and rp.started_at is distinct from timestamptz '2026-09-07 22:10:02.062126+00'
           then d.finished - d.started
         end,
         coalesce(l.like_count, 0), coalesce(l.liked_by_me, false)
    from reading_notices n
    join profiles p on p.id = n.profile_id
    left join club_books cb on cb.id = n.club_book_id
    left join books b on b.id = cb.book_id
    left join reading_progress rp on rp.club_book_id = n.club_book_id and rp.profile_id = n.profile_id
    left join personal_books pb on pb.id = n.personal_book_id
    cross join lateral (
      select coalesce(rp.started_at::date, pb.started_at) as started,
             coalesce(rp.finished_at::date, pb.finished_at) as finished
    ) d
    left join lateral (
      select count(*)::int as like_count, bool_or(x.profile_id = auth.uid()) as liked_by_me
        from reading_notice_likes x where x.notice_id = n.id
    ) l on true
   where public.can_see_reading_notice(n.id)
     and (n.kind = 'started' or d.finished is not null)
   order by n.created_at desc
   limit limit_count;
$$;

revoke all on function public.reading_feed(int) from public, anon;
grant execute on function public.reading_feed(int) to authenticated;
