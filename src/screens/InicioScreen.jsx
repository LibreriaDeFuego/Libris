'use client';

import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { FeedPage } from '@/components/FeedPage';
import { TEXT_SCENE_COUNT } from '@/components/FeedBackdrop';
import { NotificationsButton } from '@/components/NotificationsButton';
import { PostComposer } from '@/components/PostComposer';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import '@/components/feedPages.css';

const RETURN_KEY = 'libris_inicio_volver';
const keyOf = (item) => item.repost_id ?? item.id;

// El feed general: lo que publica cualquier persona en Libris, y los avisos
// de quien empieza o termina un libro (readingNotices.js), más reciente
// primero, una publicación por pantalla — se desliza para pasar a la
// siguiente (ver "Inicio, una por una" en el README).
export function InicioScreen({ activity, myProfileId, notifications, hasUnread }) {
  const scrollRef = useRef(null);

  // El desplazamiento es del propio feed y no de la ventana, así que el
  // navegador no lo recuerda: al salir por un enlace se guarda en qué
  // publicación se estaba, y al volver se retoma ahí (una sola vez).
  useEffect(() => {
    const key = sessionStorage.getItem(RETURN_KEY);
    sessionStorage.removeItem(RETURN_KEY);
    const page = [...(scrollRef.current?.children ?? [])].find((el) => el.dataset.key === key);
    if (page) scrollRef.current.scrollTop = page.offsetTop;
  }, []);

  // Al publicar desde el "+", lo nuevo entra arriba de todo: se va hasta
  // ahí para verlo. Solo con algo propio que recién aparece — ni un
  // reposteo ni lo que publique otra persona mueven la pantalla.
  const seenRef = useRef(null);
  useEffect(() => {
    const seen = seenRef.current;
    seenRef.current = new Set(activity.map(keyOf));
    const first = activity[0];
    if (seen && first && !seen.has(keyOf(first)) && !first.is_repost && first.kind !== 'notice' && first.profile_id === myProfileId) {
      scrollRef.current?.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, [activity, myProfileId]);

  function rememberPage(e) {
    const el = scrollRef.current;
    if (!el || !e.target.closest('a')) return;
    const page = el.children[Math.round(el.scrollTop / el.clientHeight)];
    if (page?.dataset.key) sessionStorage.setItem(RETURN_KEY, page.dataset.key);
  }

  function goTo(index) {
    const el = scrollRef.current;
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({ top: index * el.clientHeight, behavior: calm ? 'auto' : 'smooth' });
  }

  // Los textos sin foto van turnando de fondo, para que dos seguidos no
  // salgan iguales.
  const textItems = activity.filter((item) => !['quote', 'notice'].includes(item.kind) && !item.photo_url && !item.voice_url);

  return (
    <div className="fd" onClickCapture={rememberPage}>
      <header className="fd-head">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo estático de /public, no una foto de contenido */}
        <img src="/logo-libris-cream.png" alt="Libris" />
        {/* Un link a /descubrir, no un campo de búsqueda. */}
        <Link href="/descubrir" className="fd-search" aria-label="Buscar clubes o personas">
          <Icon name="search" size={18} />
          <span>Buscar</span>
        </Link>
        <NotificationsButton notifications={notifications} hasUnread={hasUnread} />
        <PostComposer
          trigger={(open) => (
            <button type="button" className="fd-add" aria-label="Publicar" onClick={open}>
              <Icon name="plus" size={22} strokeWidth={2.25} />
            </button>
          )}
        />
      </header>

      {activity.length === 0 ? (
        <div className="fd-empty">Todavía no hay nada para mostrar acá.</div>
      ) : (
        <div ref={scrollRef} className="fd-scroll no-scrollbar" tabIndex={0} role="region" aria-label="Novedades">
          {activity.map((item, i) => (
            <div key={keyOf(item)} data-key={keyOf(item)} style={{ height: '100%' }}>
              <FeedPage
                activity={item}
                isOwn={item.profile_id === myProfileId}
                myProfileId={myProfileId}
                scene={textItems.includes(item) ? textItems.indexOf(item) % TEXT_SCENE_COUNT : undefined}
                eager={i < 2}
                onNext={i < activity.length - 1 ? () => goTo(i + 1) : undefined}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
