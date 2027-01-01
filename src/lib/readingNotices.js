// Los avisos de lectura de Inicio ("Camila empezó…", migración 074).

// Suma los avisos a las publicaciones, por fecha. Si la lista de
// publicaciones vino cortada por su límite, un aviso más viejo que la
// última quedaría suelto al final: se deja fuera.
export function mergeNotices(activity, notices, activityLimit) {
  const oldest = activity.length >= activityLimit ? Date.parse(activity[activity.length - 1].created_at) : -Infinity;
  return [...activity, ...notices.filter((n) => Date.parse(n.created_at) >= oldest)]
    .sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at));
}

// Qué avisos comparte la persona. Aparte del resto del perfil para que,
// si la 074 todavía no corrió, solo falte esta parte y no todo el perfil.
export async function getReadingPrefs(supabase, userId) {
  const { data } = await supabase.from('profiles').select('share_started, share_finished').eq('id', userId).maybeSingle();
  return data ?? null;
}
