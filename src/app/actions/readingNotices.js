'use server';

import { revalidatePath } from 'next/cache';
import { createClient } from '@/lib/supabase/server';
import { requireUser } from '@/lib/requireUser';
import { friendlyDbError } from '@/lib/friendlyError';

// "Me gusta" en un aviso de lectura — mismo toggle que toggleQuoteLike
// (quotes.js), sobre reading_notice_likes.
export async function toggleNoticeLike(noticeId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!noticeId) return { error: 'Falta el aviso.' };

  const { data: existing } = await supabase
    .from('reading_notice_likes')
    .select('notice_id')
    .eq('notice_id', noticeId)
    .eq('profile_id', user.id)
    .maybeSingle();

  const { error } = existing
    ? await supabase.from('reading_notice_likes').delete().eq('notice_id', noticeId).eq('profile_id', user.id)
    : await supabase.from('reading_notice_likes').insert({ notice_id: noticeId, profile_id: user.id });
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/inicio');
  return { error: null };
}

// Saca de Inicio un aviso propio. El avance y las fechas del libro no se
// tocan. Para no compartir ninguno más está "Editar perfil".
export async function deleteNotice(noticeId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!noticeId) return { error: 'Falta el aviso.' };

  const { error } = await supabase.from('reading_notices').delete().eq('id', noticeId).eq('profile_id', user.id);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/inicio');
  return { error: null };
}
