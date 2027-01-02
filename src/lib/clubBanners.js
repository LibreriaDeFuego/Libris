import { isProfileColor, profileColor } from '@/lib/profileColors';

// Los modelos de banderín que puede elegir cada club. El primero es el que
// se ve si nadie ha elegido. La forma de cada uno está en ClubBanner.jsx.
// `medal` y `mount` son la medalla y el montaje que trae si no se eligen otros.
export const BANNER_MODELS = [
  { id: 'clasico', name: 'Clásico', medal: 'deportiva', mount: 'ranura' },
  { id: 'escudo', name: 'Escudo', medal: 'estrellas', mount: 'cordon' },
  { id: 'punta', name: 'Punta', medal: 'cordon', mount: 'dos' },
  { id: 'flecos', name: 'Flecos', medal: 'escarapela', mount: 'puntas' },
  { id: 'ondas', name: 'Ondas', medal: 'olas', mount: 'relieve' },
  { id: 'bordado', name: 'Bordado', medal: 'gemas', mount: 'ranura' },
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

// Cómo va puesto el libro en la tela. El dibujo está en BookMount.jsx.
export const MOUNTS = [
  { id: 'ranura', name: 'Ranura' },
  { id: 'puntas', name: 'Puntas' },
  { id: 'dos', name: 'Dos puntas' },
  { id: 'cordon', name: 'Cordón' },
  { id: 'relieve', name: 'Relieve' },
];

const isBannerModel = (id) => BANNER_MODELS.some((m) => m.id === id);
export const isMedal = (id) => MEDALS.some((m) => m.id === id);
export const isMount = (id) => MOUNTS.some((m) => m.id === id);
export const isClubBanner = ({ model, color }) => isBannerModel(model) && isProfileColor(color);

// La medalla elegida o, si no hay, la que trae el modelo.
export const medalOf = ({ model, medal }) => MEDALS.find((m) => m.id === medal)
  ?? MEDALS.find((m) => m.id === BANNER_MODELS.find((b) => b.id === model).medal);

// El montaje elegido o, si no hay, el que trae el modelo.
export const mountOf = ({ model, mount }) => MOUNTS.find((m) => m.id === mount)
  ?? MOUNTS.find((m) => m.id === BANNER_MODELS.find((b) => b.id === model).mount);

// El banderín de cada club, por id. Aparte del resto del club: si la
// migración 077 todavía no corrió, se ven todos con el Clásico y su color
// automático, y "Mis clubes de lectura" no ofrece decorar. Sin la 079, cada
// modelo lleva su medalla y "Decorar" no ofrece cambiarla; sin la 080 pasa lo
// mismo con el montaje del libro.
export async function getClubBanners(supabase, clubIds) {
  const read = (columns) => supabase.from('clubs').select(columns).in('id', clubIds);
  const full = await read('id, banner_model, banner_color, banner_medal, banner_mount');
  const withMedal = full.error ? await read('id, banner_model, banner_color, banner_medal') : full;
  const { data, error } = withMedal.error ? await read('id, banner_model, banner_color') : withMedal;
  const saved = new Map((data ?? []).map((row) => [row.id, row]));
  return {
    canChoose: !error,
    canChooseMedal: !withMedal.error,
    canChooseMount: !full.error,
    banners: new Map(clubIds.map((id) => [id, {
      model: isBannerModel(saved.get(id)?.banner_model) ? saved.get(id).banner_model : BANNER_MODELS[0].id,
      color: profileColor(id, saved.get(id)?.banner_color),
      medal: isMedal(saved.get(id)?.banner_medal) ? saved.get(id).banner_medal : null,
      mount: isMount(saved.get(id)?.banner_mount) ? saved.get(id).banner_mount : null,
    }])),
  };
}
