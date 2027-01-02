import { redirect, notFound } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getLibraryData } from '@/lib/profileData';
import { DecorarScreen } from '@/screens/DecorarScreen.jsx';

export const metadata = { title: 'Decorar mi biblioteca · Libris' };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const data = await getLibraryData(supabase, user.id, user.id);
  if (!data.profile) notFound();
  // Sin la migración 076 no hay dónde guardar lo elegido.
  if (!data.profile.decor.canDecorate) redirect('/perfil/biblioteca');

  return <DecorarScreen profile={data.profile} booksRead={data.booksRead} />;
}
