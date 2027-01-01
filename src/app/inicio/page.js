import { redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { getNotifications } from '@/lib/notifications';
import { mergeNotices } from '@/lib/readingNotices';
import { InicioScreen } from '@/screens/InicioScreen.jsx';

export const metadata = { title: 'Inicio · Libris' };

const ACTIVITY_LIMIT = 30;

export default async function Page() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect('/login');

  const [{ data: activity }, { data: notices }, { notifications, hasUnread }] = await Promise.all([
    supabase.rpc('recent_activity', { limit_count: ACTIVITY_LIMIT }),
    supabase.rpc('reading_feed', { limit_count: 30 }),
    getNotifications(supabase, user.id),
  ]);

  return (
    <InicioScreen
      activity={mergeNotices(activity ?? [], notices ?? [], ACTIVITY_LIMIT)}
      myProfileId={user.id}
      notifications={notifications}
      hasUnread={hasUnread}
    />
  );
}
