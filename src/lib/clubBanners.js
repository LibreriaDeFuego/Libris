import { isProfileColor, profileColor } from '@/lib/profileColors';

// Los modelos de banderín que puede elegir cada club. El primero es el que
// se ve si nadie ha elegido. La forma de cada uno está en ClubBanner.jsx.
// `medal` es la medalla que trae si no se elige otra.
export const BANNER_MODELS = [
  { id: 'clasico', name: 'Clásico', medal: 'deportiva' },
  { id: 'escudo', name: 'Escudo', medal: 'estrellas' },
  { id: 'punta', name: 'Punta', medal: 'cordon' },
  { id: 'flecos', name: 'Flecos', medal: 'escarapela' },
  { id: 'ondas', name: 'Ondas', medal: 'olas' },
  { id: 'bordado', name: 'Bordado', medal: 'gemas' },
];

// Las medallas con el avance. `track` es la franja del avance, de 0 (el
// centro) a 1 (el borde), y `face` de qué es el centro: 'cream', 'color' (el
// del club) o 'metal'. El resto del dibujo está en medallas.css.
export const MEDALS = [
  { id: 'deportiva', name: 'Deportiva', track: [0.62, 0.765], face: 'metal' },
  { id: 'cordon', name: 'Cordón', track: [0.64, 0.79], face: 'color' },
  { id: 'estrellas', name: 'Estrellas', track: [0.64, 0.79], face: 'color' },
  { id: 'olas', name: 'Olas', track: [0.64, 0.79], face: 'cream' },
  { id: 'escarapela', name: 'Escarapela', track: [0.58, 0.71], face: 'cream' },
  { id: 'gemas', name: 'Gemas', track: [0.64, 0.79], face: 'cream' },
];

const isBannerModel = (id) => BANNER_MODELS.some((m) => m.id === id);
export const isMedal = (id) => MEDALS.some((m) => m.id === id);
export const isClubBanner = ({ model, color }) => isBannerModel(model) && isProfileColor(color);

// La medalla elegida o, si no hay, la que trae el modelo.
export const medalOf = ({ model, medal }) => MEDALS.find((m) => m.id === medal)
  ?? MEDALS.find((m) => m.id === BANNER_MODELS.find((b) => b.id === model).medal);

// El banderín de cada club, por id. Aparte del resto del club: si la
// migración 077 todavía no corrió, se ven todos con el Clásico y su color
// automático, y "Mis clubes de lectura" no ofrece decorar. Sin la 079, cada
// modelo lleva su medalla y "Decorar" no ofrece cambiarla.
export async function getClubBanners(supabase, clubIds) {
  const read = (columns) => supabase.from('clubs').select(columns).in('id', clubIds);
  const full = await read('id, banner_model, banner_color, banner_medal');
  const { data, error } = full.error ? await read('id, banner_model, banner_color') : full;
  const saved = new Map((data ?? []).map((row) => [row.id, row]));
  return {
    canChoose: !error,
    canChooseMedal: !full.error,
    banners: new Map(clubIds.map((id) => [id, {
      model: isBannerModel(saved.get(id)?.banner_model) ? saved.get(id).banner_model : BANNER_MODELS[0].id,
      color: profileColor(id, saved.get(id)?.banner_color),
      medal: isMedal(saved.get(id)?.banner_medal) ? saved.get(id).banner_medal : null,
    }])),
  };
}
