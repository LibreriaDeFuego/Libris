import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyClubs } from '@/lib/activeClub';
import { getClubBanners } from '@/lib/clubBanners';
import { getClubCard } from '@/lib/clubCard';
import { BanderinScreen } from '@/screens/BanderinScreen.jsx';

export const metadata = { title: 'Banderín del club · Libris' };

export default async function Page({ params }) {
  const { clubId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const club = (await getMyClubs(supabase, user.id)).find((c) => c.id === clubId);
  if (!club) notFound();

  const [{ banners, canChoose }, card] = await Promise.all([
    getClubBanners(supabase, [clubId]),
    getClubCard(supabase, club, user.id),
  ]);
  // Lo elige quien administra, y sin la migración 077 no hay dónde guardarlo.
  if (club.role !== 'admin' || !canChoose) redirect(`/club/${clubId}/preferencias`);

  return <BanderinScreen club={{ ...card, banner: banners.get(clubId) }} />;
}
