-- Libris — chequeo rápido del setup de la base.
-- Pegar en el SQL Editor de Supabase y correr: cada fila debe decir OK.
-- Si alguna dice FALTA, correr la migración correspondiente de supabase/migrations/.

select 'Migración 002 — trigger que crea el perfil al registrarse' as paso,
       case when exists (select 1 from pg_trigger where tgname = 'on_auth_user_created')
            then 'OK' else 'FALTA' end as estado
union all
select 'Migración 002 — política: crear libros',
       case when exists (select 1 from pg_policies where tablename = 'books' and policyname = 'authenticated users create books')
            then 'OK' else 'FALTA' end
union all
select 'Migración 002 — política: crear libro activo del club',
       case when exists (select 1 from pg_policies where tablename = 'club_books' and policyname = 'members create club_books in their clubs')
            then 'OK' else 'FALTA' end
union all
select 'Migración 002 — política: guardar progreso',
       case when exists (select 1 from pg_policies where tablename = 'reading_progress' and policyname = 'users create progress in clubs they belong to')
            then 'OK' else 'FALTA' end
union all
select 'Migración 003 — política: el creador puede leer su club',
       case when exists (select 1 from pg_policies where tablename = 'clubs' and policyname = 'members and creator read their clubs')
            then 'OK' else 'FALTA' end
union all
select 'Migración 004 — datos del club para invitaciones',
       case when exists (select 1 from pg_proc where proname = 'club_invite_info')
            then 'OK' else 'FALTA' end
union all
select 'Migración 005 — bucket de portadas',
       case when exists (select 1 from storage.buckets where id = 'book-covers')
            then 'OK' else 'FALTA' end
union all
select 'Migración 005 — bucket de notas de voz',
       case when exists (select 1 from storage.buckets where id = 'voice-notes')
            then 'OK' else 'FALTA' end
union all
select 'Migración 005 — funciones de descubrimiento',
       case when exists (select 1 from pg_proc where proname = 'other_clubs_activity')
        and exists (select 1 from pg_proc where proname = 'popular_books')
            then 'OK' else 'FALTA' end
union all
select 'Migración 005 — tabla editorial con contenido',
       case when exists (select 1 from information_schema.tables where table_name = 'editorial_items')
            then 'OK' else 'FALTA' end
union all
select 'Migración 008 — Recursos sin categoría Autor',
       case when not exists (select 1 from public.editorial_items where category = 'Autor')
        and exists (select 1 from information_schema.check_constraints where constraint_name = 'editorial_items_category_check' and check_clause not like '%Autor%')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — función is_club_admin',
       case when exists (select 1 from pg_proc where proname = 'is_club_admin')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — tope de 3 administradores (trigger)',
       case when exists (select 1 from pg_trigger where tgname = 'trg_max_admins')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — protección contra quedarse sin administradores',
       case when exists (select 1 from pg_trigger where tgname = 'trg_prevent_last_admin_leaving')
        and exists (select 1 from pg_trigger where tgname = 'trg_prevent_last_admin_demotion')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — tabla de volúmenes',
       case when exists (select 1 from information_schema.tables where table_name = 'volumes')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — política: administradores crean capítulos',
       case when exists (select 1 from pg_policies where tablename = 'chapters' and policyname = 'administradores crean capítulos en su club')
            then 'OK' else 'FALTA' end
union all
select 'Migración 009 — ya no quedan roles "owner"',
       case when not exists (select 1 from public.club_members where role = 'owner')
            then 'OK' else 'FALTA' end
union all
select 'Migración 010 — número de capítulo único por volumen',
       case when exists (select 1 from pg_indexes where tablename = 'chapters' and indexname = 'chapters_number_por_volumen')
        and exists (select 1 from pg_indexes where tablename = 'chapters' and indexname = 'chapters_number_sin_volumen')
            then 'OK' else 'FALTA' end
union all
select 'Migración 011 — progreso por página',
       case when exists (select 1 from information_schema.columns where table_name = 'reading_progress' and column_name = 'current_page')
        and exists (select 1 from information_schema.columns where table_name = 'reading_progress' and column_name = 'total_pages')
            then 'OK' else 'FALTA' end
union all
select 'Migración 012 — mensajes en español neutro',
       case when exists (select 1 from pg_proc where proname = 'prevent_last_admin_leaving' and prosrc not like '%Nombrá%')
        and not exists (select 1 from public.editorial_items where body like '%che, esto me voló%')
            then 'OK' else 'FALTA' end
union all
select 'Migración 013 — encuadre de portada',
       case when exists (select 1 from information_schema.columns where table_name = 'books' and column_name = 'cover_crop')
        and exists (select 1 from information_schema.columns where table_name = 'books' and column_name = 'cover_has_title')
        and exists (select 1 from pg_policies where tablename = 'books' and policyname = 'administradores actualizan los libros de su club')
            then 'OK' else 'FALTA' end
union all
select 'Migración 014 — join_mode en clubs',
       case when exists (select 1 from information_schema.columns where table_name = 'clubs' and column_name = 'join_mode')
            then 'OK' else 'FALTA' end
union all
select 'Migración 014 — tabla de solicitudes',
       case when exists (select 1 from information_schema.tables where table_name = 'club_join_requests')
            then 'OK' else 'FALTA' end
union all
select 'Migración 014 — política: administradores suman con solicitud aprobada',
       case when exists (select 1 from pg_policies where tablename = 'club_members' and policyname = 'administradores suman gente con solicitud aprobada')
            then 'OK' else 'FALTA' end
union all
select 'Migración 014 — discover_public_clubs incluye join_mode',
       case when exists (
              select 1 from information_schema.routines
              where routine_name = 'discover_public_clubs' and data_type = 'record'
            ) and exists (
              select 1 from pg_proc where proname = 'discover_public_clubs' and prosrc like '%join_mode%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 015 — bio en profiles',
       case when exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'bio')
            then 'OK' else 'FALTA' end
union all
select 'Migración 015 — bucket de avatares',
       case when exists (select 1 from storage.buckets where id = 'avatars')
            then 'OK' else 'FALTA' end
union all
select 'Migración 015 — tabla de seguidores',
       case when exists (select 1 from information_schema.tables where table_name = 'follows')
            then 'OK' else 'FALTA' end
union all
select 'Migración 015 — función profile_activity',
       case when exists (select 1 from pg_proc where proname = 'profile_activity')
            then 'OK' else 'FALTA' end
union all
select 'Migración 015 — función profile_stats',
       case when exists (select 1 from pg_proc where proname = 'profile_stats')
            then 'OK' else 'FALTA' end
union all
select 'Migración 016 — tabla posts',
       case when exists (select 1 from information_schema.tables where table_name = 'posts')
            then 'OK' else 'FALTA' end
union all
select 'Migración 016 — bucket de fotos del feed',
       case when exists (select 1 from storage.buckets where id = 'post-photos')
            then 'OK' else 'FALTA' end
union all
select 'Migración 016 — profile_activity trae fotos',
       case when exists (
              select 1 from pg_proc where proname = 'profile_activity' and prosrc like '%photo_url%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 017 — username en profiles',
       case when exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'username')
            then 'OK' else 'FALTA' end
union all
select 'Migración 017 — username es único',
       case when exists (select 1 from pg_indexes where tablename = 'profiles' and indexname = 'profiles_username_unique_idx')
            then 'OK' else 'FALTA' end
union all
select 'Migración 017 — función is_username_available',
       case when exists (select 1 from pg_proc where proname = 'is_username_available')
            then 'OK' else 'FALTA' end
union all
select 'Migración 019 — quote_style en comments',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'quote_style')
            then 'OK' else 'FALTA' end
union all
select 'Migración 019 — profile_activity trae quote_style',
       case when exists (
              select 1 from pg_proc where proname = 'profile_activity' and prosrc like '%quote_style%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 020 — función recent_activity',
       case when exists (select 1 from pg_proc where proname = 'recent_activity')
            then 'OK' else 'FALTA' end
union all
select 'Migración 021 — bucket quote-cards',
       case when exists (select 1 from storage.buckets where id = 'quote-cards')
            then 'OK' else 'FALTA' end
union all
select 'Migración 021 — quote_image_url en comments',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'quote_image_url')
            then 'OK' else 'FALTA' end
union all
select 'Migración 021 — profile_activity trae quote_image_url',
       case when exists (
              select 1 from pg_proc where proname = 'profile_activity' and prosrc like '%quote_image_url%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 021 — recent_activity trae quote_image_url',
       case when exists (
              select 1 from pg_proc where proname = 'recent_activity' and prosrc like '%quote_image_url%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 023 — finished_at en reading_progress',
       case when exists (select 1 from information_schema.columns where table_name = 'reading_progress' and column_name = 'finished_at')
            then 'OK' else 'FALTA' end
union all
select 'Migración 023 — title en comments + kind review',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'title')
        and exists (select 1 from pg_constraint where conname = 'comments_kind_check' and pg_get_constraintdef(oid) like '%review%')
            then 'OK' else 'FALTA' end
union all
select 'Migración 023 — recent_activity trae las reseñas',
       case when exists (
              select 1 from pg_proc where proname = 'recent_activity' and prosrc like '%''review''%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 024 — política de editar comentarios propios',
       case when exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'UPDATE'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 024 — política de borrar comentarios propios',
       case when exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'DELETE'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 025 — editar/borrar limitado a la reseña (kind review)',
       case when exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'UPDATE' and qual like '%review%'
            ) and exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'DELETE' and qual like '%review%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 026 — política de editar el texto de tus propias fotos',
       case when exists (
              select 1 from pg_policies where tablename = 'posts' and cmd = 'UPDATE'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 027 — editar/borrar también alcanza a las citas (kind quote)',
       case when exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'UPDATE' and qual like '%quote%'
            ) and exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'DELETE' and qual like '%quote%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 028 — editar/borrar alcanza también comentarios y notas de voz',
       case when exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'UPDATE' and qual like '%voice%'
            ) and exists (
              select 1 from pg_policies where tablename = 'comments' and cmd = 'DELETE' and qual like '%voice%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 029 — tablas de "Me gusta" (comment_likes, post_likes)',
       case when exists (select 1 from information_schema.tables where table_name = 'comment_likes')
        and exists (select 1 from information_schema.tables where table_name = 'post_likes')
            then 'OK' else 'FALTA' end
union all
select 'Migración 029 — recent_activity trae like_count',
       case when exists (
              select 1 from pg_proc where proname = 'recent_activity' and prosrc like '%like_count%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 030 — comments.parent_comment_id (Responder)',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'parent_comment_id')
            then 'OK' else 'FALTA' end
union all
select 'Migración 031 — comments.shared_to_feed (Compartir)',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'shared_to_feed')
            then 'OK' else 'FALTA' end
union all
select 'Migración 032 — recent_activity trae el hilo de respuestas (replies)',
       case when exists (
              select 1 from pg_proc where proname = 'recent_activity' and prosrc like '%replies%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 033 — tabla de comentarios de fotos (post_comments)',
       case when exists (select 1 from information_schema.tables where table_name = 'post_comments')
            then 'OK' else 'FALTA' end
union all
select 'Migración 034 — comments.reply_to_id (agrupar respuestas)',
       case when exists (select 1 from information_schema.columns where table_name = 'comments' and column_name = 'reply_to_id')
            then 'OK' else 'FALTA' end
union all
select 'Migración 035 — reading_progress.streak_count (racha de lectura)',
       case when exists (select 1 from information_schema.columns where table_name = 'reading_progress' and column_name = 'streak_count')
            then 'OK' else 'FALTA' end
union all
select 'Migración 036 — recent_activity trae chapter_id',
       case when exists (
              select 1 from pg_proc where proname = 'recent_activity' and prosrc like '%chapter_id%'
            )
            then 'OK' else 'FALTA' end
union all
select 'Migración 037 — profiles.notifications_seen_at (notificaciones)',
       case when exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'notifications_seen_at')
            then 'OK' else 'FALTA' end
union all
select 'Migración 037 — función notifications_feed',
       case when exists (select 1 from pg_proc where proname = 'notifications_feed')
            then 'OK' else 'FALTA' end
union all
select 'Migración 074 — avisos de lectura (reading_notices y reading_feed)',
       case when exists (select 1 from information_schema.tables where table_name = 'reading_notices')
             and exists (select 1 from pg_proc where proname = 'reading_feed')
            then 'OK' else 'FALTA' end
union all
select 'Migración 075 — color del perfil (profiles.profile_color)',
       case when exists (select 1 from information_schema.columns where table_name = 'profiles' and column_name = 'profile_color')
            then 'OK' else 'FALTA' end
union all
select 'Migración 076 — decorado de Mi biblioteca (profiles.library_*)',
       case when (select count(*) from information_schema.columns where table_name = 'profiles' and column_name in ('library_paper', 'library_shelf', 'library_ornaments')) = 3
            then 'OK' else 'FALTA' end
union all
select 'Migración 077 — banderín del club (clubs.banner_*)',
       case when (select count(*) from information_schema.columns where table_name = 'clubs' and column_name in ('banner_model', 'banner_color')) = 2
            then 'OK' else 'FALTA' end
union all
select 'Migración 078 — salir de un club',
       case when exists (select 1 from pg_policies where tablename = 'club_members' and policyname = 'los usuarios pueden salir de un club' and cmd = 'DELETE')
            then 'OK' else 'FALTA' end;
