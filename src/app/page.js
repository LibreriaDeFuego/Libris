import { createClient } from '@/lib/supabase/server';
import { getMyClubs } from '@/lib/activeClub';
import { getClubCard } from '@/lib/clubCard';
import { getClubBanners } from '@/lib/clubBanners';
import { OnboardingScreen } from '@/screens/OnboardingScreen.jsx';
import { MisClubesScreen } from '@/screens/MisClubesScreen.jsx';
import { WelcomeScreen } from '@/screens/WelcomeScreen.jsx';

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  // Antes redirigía directo a /login — la puerta de entrada real de la app
  // (el logo, para qué sirve, un botón para arrancar) era el login mismo,
  // sin ninguna presentación antes. Cualquier link a una página puntual
  // (club, perfil, invitación) sigue mandando directo a /login como
  // siempre — esto solo cambia lo que ve alguien que abre la app "pelada".
  if (!user) return <WelcomeScreen />;

  const clubs = await getMyClubs(supabase, user.id);
  if (clubs.length === 0) return <OnboardingScreen />;

  // A quién ya sigue el usuario — una sola consulta para todos los clubes,
  // en vez de una por integrante, para saber qué botón mostrar en la lista
  // de integrantes de cada banderín.
  const [{ data: followRows }, { banners, canChoose, canChooseMedal, canChooseMount }, cards] = await Promise.all([
    supabase.from('follows').select('followed_id').eq('follower_id', user.id),
    getClubBanners(supabase, clubs.map((club) => club.id)),
    Promise.all(clubs.map((club) => getClubCard(supabase, club, user.id))),
  ]);
  const followingSet = new Set((followRows ?? []).map((f) => f.followed_id));

  const enrichedClubs = cards.map((club) => ({
    ...club,
    banner: banners.get(club.id),
    members: club.members.map((m) => ({ ...m, isFollowing: followingSet.has(m.profileId) })),
  }));

  return <MisClubesScreen clubs={enrichedClubs} currentUserId={user.id} canChooseBanner={canChoose} canChooseMedal={canChooseMedal} canChooseMount={canChooseMount} />;
}
