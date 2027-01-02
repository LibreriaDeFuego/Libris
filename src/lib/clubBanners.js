import { isProfileColor, profileColor } from '@/lib/profileColors';

// Los modelos de banderín que puede elegir cada club. El primero es el que
// se ve si nadie ha elegido. La forma de cada uno está en ClubBanner.jsx.
export const BANNER_MODELS = [
  { id: 'clasico', name: 'Clásico' },
  { id: 'escudo', name: 'Escudo' },
  { id: 'punta', name: 'Punta' },
  { id: 'flecos', name: 'Flecos' },
  { id: 'ondas', name: 'Ondas' },
  { id: 'bordado', name: 'Bordado' },
];

const isBannerModel = (id) => BANNER_MODELS.some((m) => m.id === id);
export const isClubBanner = ({ model, color }) => isBannerModel(model) && isProfileColor(color);

// El banderín de cada club, por id. Aparte del resto del club: si la
// migración 077 todavía no corrió, se ven todos con el Clásico y su color
// automático, y "Mis clubes de lectura" no ofrece decorar.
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
