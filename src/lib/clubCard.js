import { getPrincipalClubBook, getClubMembers } from '@/lib/activeClub';
import { getClubProgressSummary } from '@/lib/clubDetail';
import { computeHeroProgress } from '@/lib/heroProgress';

// Un club con todo lo que muestra su banderín: el libro principal, el
// progreso propio en ese libro y los integrantes. Lo usan "Mis clubes de
// lectura" y la vista previa de "Banderín del club".
export async function getClubCard(supabase, club, userId) {
  const [clubBook, members] = await Promise.all([
    getPrincipalClubBook(supabase, club.id),
    getClubMembers(supabase, club.id),
  ]);
  if (!clubBook) return { ...club, book: null, members };

  const { chapters, myProgress } = await getClubProgressSummary(supabase, { clubBookId: clubBook.id, userId });
  return { ...club, book: clubBook.books, percent: myProgress?.percent ?? 0, ...computeHeroProgress({ chapters, myProgress }), members };
}
