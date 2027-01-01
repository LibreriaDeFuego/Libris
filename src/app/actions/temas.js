'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireUser } from '@/lib/requireUser';
import { friendlyDbError } from '@/lib/friendlyError';
import { isPathTheme } from '@/lib/pathThemes';

// El tema propio para UN libro del club. `theme` en null lo saca: vuelves
// a ver el que tenga el club.
export async function setMyPathTheme(clubBookId, theme) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!clubBookId || (theme !== null && !isPathTheme(theme))) return { error: 'Ese tema no existe.' };

  const { error } = theme === null
    ? await supabase.from('club_book_themes').delete().eq('club_book_id', clubBookId).eq('profile_id', user.id)
    : await supabase
        .from('club_book_themes')
        .upsert(
          { club_book_id: clubBookId, profile_id: user.id, theme, updated_at: new Date().toISOString() },
          { onConflict: 'club_book_id,profile_id' },
        );
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/club/[clubId]', 'page');
  return { error: null };
}

// El tema del club para ese libro, el que ve quien no eligió uno propio.
// Solo administradores: lo decide la política de UPDATE de club_books
// (migración 056). Cuando esa política no deja pasar, Supabase no devuelve
// error sino cero filas, por eso el `.select()`.
export async function setClubPathTheme(clubBookId, theme) {
  const supabase = await createClient();
  await requireUser(supabase);
  if (!clubBookId || !isPathTheme(theme)) return { error: 'Ese tema no existe.' };

  const { data, error } = await supabase.from('club_books').update({ theme }).eq('id', clubBookId).select('id');
  if (error) return { error: friendlyDbError(error) };
  if (!data || data.length === 0) return { error: 'Solo un administrador puede cambiar el tema del club.' };

  revalidatePath('/club/[clubId]', 'page');
  return { error: null };
}
