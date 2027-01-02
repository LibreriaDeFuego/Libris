import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getMyClubs, getPrincipalClubBook } from '@/lib/activeClub';
import { getClubBanners } from '@/lib/clubBanners';
import { NewBookScreen } from '@/screens/NewBookScreen.jsx';

export const metadata = { title: 'Empezar un libro nuevo · Libris' };

export default async function Page({ params }) {
  const { clubId } = await params;
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const club = (await getMyClubs(supabase, user.id)).find((c) => c.id === clubId);
  if (!club) notFound();
  if (club.role !== 'admin') redirect(`/club/${clubId}`);

  const [{ banners }, clubBook] = await Promise.all([
    getClubBanners(supabase, [clubId]),
    getPrincipalClubBook(supabase, clubId),
  ]);

  return <NewBookScreen club={{ id: club.id, name: club.name, banner: banners.get(clubId) }} currentBook={clubBook?.books ?? null} />;
}
