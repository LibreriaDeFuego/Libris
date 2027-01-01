import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getNotifications } from '@/lib/notifications';
import { InicioScreen } from '@/screens/InicioScreen.jsx';

export const metadata = { title: 'Inicio · Libris' };

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: activity }, { notifications, hasUnread }] = await Promise.all([
    supabase.rpc('recent_activity', { limit_count: 30 }),
    getNotifications(supabase, user.id),
  ]);

  return (
    <InicioScreen
      activity={activity ?? []}
      myProfileId={user.id}
      notifications={notifications}
      hasUnread={hasUnread}
    />
  );
}
