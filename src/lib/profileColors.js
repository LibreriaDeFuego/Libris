// Las ocho combinaciones del Perfil. Los colores de cada una viven en
// profileColors.css, bajo [data-pf="…"]; acá, el orden y los nombres.
export const PROFILE_COLORS = [
  { id: 'morado', name: 'Morado' },
  { id: 'azul', name: 'Azul' },
  { id: 'burdeo', name: 'Burdeo' },
  { id: 'verde', name: 'Verde' },
  { id: 'terracota', name: 'Terracota' },
  { id: 'noche', name: 'Noche' },
  { id: 'oliva', name: 'Oliva' },
  { id: 'fucsia', name: 'Fucsia' },
];

export const isProfileColor = (id) => PROFILE_COLORS.some((c) => c.id === id);

// Quien no ha elegido recibe siempre la misma, según el id de su cuenta.
// Se reparte entre las ocho primeras: si se agregan más al final de la
// lista, nadie cambia de color.
export function profileColor(profileId, chosen) {
  if (isProfileColor(chosen)) return chosen;
  return PROFILE_COLORS[parseInt(profileId.slice(0, 8), 16) % 8].id;
}

// Aparte del resto del perfil: si la migración 075 todavía no corrió, se ve
// el color automático y "Editar perfil" no ofrece cambiarlo.
export async function getProfileColor(supabase, profileId) {
  const { data, error } = await supabase.from('profiles').select('profile_color').eq('id', profileId).maybeSingle();
  return { color: profileColor(profileId, data?.profile_color), canChooseColor: !error };
}
