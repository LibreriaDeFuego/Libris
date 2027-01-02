import { isProfileColor, profileColor } from '@/lib/profileColors';

// Los modelos de banderín que puede elegir cada club. El primero es el que
// se ve si nadie ha elegido. La forma de cada uno está en ClubBanner.jsx.
export const BANNER_MODELS = [
  { id: 'clasico', name: 'Clásico', detail: 'Dos puntas' },
  { id: 'escudo', name: 'Escudo', detail: 'Borde curvo' },
  { id: 'punta', name: 'Punta', detail: 'Con borlas' },
  { id: 'flecos', name: 'Flecos', detail: 'Borde recto' },
  { id: 'ondas', name: 'Ondas', detail: 'Borde redondeado' },
  { id: 'bordado', name: 'Bordado', detail: 'Nombre en franja' },
];

const isBannerModel = (id) => BANNER_MODELS.some((m) => m.id === id);
export const isClubBanner = ({ model, color }) => isBannerModel(model) && isProfileColor(color);

// El banderín de cada club, por id. Aparte del resto del club: si la
// migración 077 todavía no corrió, se ven todos con el Clásico y su color
// automático, y Preferencias no ofrece elegir.
export async function getClubBanners(supabase, clubIds) {
  const { data, error } = await supabase.from('clubs').select('id, banner_model, banner_color').in('id', clubIds);
  const saved = new Map((data ?? []).map((row) => [row.id, row]));
  return {
    canChoose: !error,
    banners: new Map(clubIds.map((id) => [id, {
      model: isBannerModel(saved.get(id)?.banner_model) ? saved.get(id).banner_model : BANNER_MODELS[0].id,
      color: profileColor(id, saved.get(id)?.banner_color),
    }])),
  };
}
