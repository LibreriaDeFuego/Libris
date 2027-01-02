-- Libris — migración 078: salir de un club, otra vez.
--
-- La migración 006 creó este permiso, pero en la base de Libris no estaba:
-- "Salir del club" no borraba nada y tampoco daba error. Solo deja borrar la
-- membresía propia; que un club no se quede sin administradores lo sigue
-- cuidando el trigger de la 009. Se puede correr más de una vez.

drop policy if exists "los usuarios pueden salir de un club" on public.club_members;
create policy "los usuarios pueden salir de un club"
  on public.club_members for delete to authenticated
  using (profile_id = (select auth.uid()));
