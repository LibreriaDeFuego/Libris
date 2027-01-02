import { getPrincipalClubBook, getClubMembers } from '@/lib/activeClub';
import { getClubProgressSummary } from '@/lib/clubDetail';
import { computeHeroProgress } from '@/lib/heroProgress';

// Un club con todo lo que muestra su banderín: el libro, el progreso propio
// en ese libro y los integrantes. Lo usan "Mis clubes de lectura",
// Preferencias y la vista previa de "Banderín del club". El libro es el
// principal, salvo que se pase otro (`givenBook`: uno en paralelo, o null).
export async function getClubCard(supabase, club, userId, givenBook) {
  const [clubBook, members] = await Promise.all([
    givenBook === undefined ? getPrincipalClubBook(supabase, club.id) : givenBook,
    getClubMembers(supabase, club.id),
  ]);
  if (!clubBook) return { ...club, book: null, members };

  const { chapters, myProgress } = await getClubProgressSummary(supabase, { clubBookId: clubBook.id, userId });
  return { ...club, book: clubBook.books, percent: myProgress?.percent ?? 0, ...computeHeroProgress({ chapters, myProgress }), members };
}
