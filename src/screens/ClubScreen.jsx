'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { InviteButton } from '@/components/InviteButton';
import { ChapterPath } from '@/components/ChapterPath';
import { PastBooksList } from '@/components/PastBooksList';
import { SwipeableSections } from '@/components/SwipeableSections';
import { PreferenciasIconButton } from '@/components/PreferenciasIconButton';
import { StartNewBookModal } from './StartNewBookModal.jsx';
import { UpdateProgressModal } from './UpdateProgressModal.jsx';
import { FinalReviewModal } from './FinalReviewModal.jsx';
import { orderChapters } from '@/lib/orderChapters';
import { formatMeetingDate, googleMapsUrl } from '@/lib/meetingFormat';
import { Button } from '@/design-system/components/core/Button.jsx';

// El héroe grande ya no vive acá — se ve como tarjeta chica en "Mis clubes
// de lectura", y tocarla entra directo a esta pantalla en "Tu camino"
// (ver README). Acá arriba solo queda volver — el nombre del club,
// invitar y ajustes se mudaron adentro de la tarjeta de Tu camino
// (ver `backButton`/`fallbackHeader`, más abajo).
//
// "Otros libros del club" (migraciones 058/060) se suma como una sección
// más del mismo carrusel, PERO solo si el club tiene alguno — antes de "Tu
// camino", así que deslizar a la izquierda es cómo se llega. Con esa
// sección de más, "Tu camino" deja de ser la 0 (initialIndex se lo pasa a
// SwipeableSections para que la pantalla siga arrancando ahí, como
// siempre); sin otros libros, "Tu camino" sigue siendo la primera y el
// carrusel queda exactamente como antes. "Tu camino" en sí muestra SIEMPRE
// el libro que resolvió la página (el principal del club, o el que pida
// "?libro=" — ver club/[clubId]/page.js) — un libro en paralelo se ve y se
// usa exactamente igual que el principal, nada queda en solo lectura ahí.
export function ClubScreen({ club, clubs, book, clubBookId, chapters, volumes, myProgress, myReview, commentCounts, chapterBadges, companions, pendingQuestionChapterIds, answeredQuestionChapterIds, isAdmin, currentUserId, pendingRequestCount = 0, otherBooks = [] }) {
  const [showModal, setShowModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const router = useRouter();

  const orderedChapters = orderChapters(chapters, volumes ?? []);

  // El botón de volver es navegación de página — queda siempre acá afuera,
  // nunca se mudó. El nombre del club, invitar y ajustes SÍ se mudaron: si
  // hay un libro activo, viven adentro de la tarjeta de Tu camino
  // (BookInfoStrip, ChapterPath.jsx — "Variante C" de las maquetas), así
  // que acá arriba solo queda la flecha. Sin libro activo no hay tarjeta
  // donde meterlos, así que este encabezado completo (con nombre, invitar
  // y ajustes) sigue siendo el único lugar para llegar a esas acciones.
  const backButton = (
    <div style={{ padding: '16px 18px 0' }}>
      <IconButton aria-label="Volver a mis clubes" onClick={() => router.push('/')} size={34}>
        <Icon name="arrow-left" size={15} />
      </IconButton>
    </div>
  );

  const fallbackHeader = (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '16px 18px 14px', gap: 8 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
        <IconButton aria-label="Volver a mis clubes" onClick={() => router.push('/')} size={34}>
          <Icon name="arrow-left" size={15} />
        </IconButton>
        <div
          style={{
            fontFamily: 'var(--font-display)', fontSize: 'var(--fs-xl)', fontWeight: 600, color: 'var(--text-primary)',
            minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
          }}
        >
          {club.name}
        </div>
      </div>
      <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
        <InviteButton clubId={club.id} />
        <PreferenciasIconButton clubId={club.id} clubBookId={clubBookId} pendingRequestCount={isAdmin ? pendingRequestCount : 0} />
      </div>
    </div>
  );

  // Opcional — solo se arma si un administrador cargó fecha en
  // Preferencias (ver README). Antes era una tarjeta aparte, fija arriba
  // de toda la pantalla; ahora es una 3ra línea dentro de la tira del
  // libro, en Tu camino (BookInfoStrip, ChapterPath.jsx) — un dato menos
  // repartido por la pantalla. El destino del link depende de la
  // modalidad: el link tal cual si es por videollamada, o un link de
  // Google Maps armado con el texto del lugar si es presencial (sin API
  // key ni mapa embebido, solo la búsqueda pública de Maps).
  const meeting = club.meeting_at
    ? {
        at: club.meeting_at,
        dateLabel: formatMeetingDate(club.meeting_at),
        ctaHref: club.meeting_mode === 'lugar' ? googleMapsUrl(club.meeting_place) : club.meeting_link,
        ctaLabel: club.meeting_mode === 'lugar' ? 'Cómo llegar' : 'Entrar',
      }
    : null;

  return (
    <div style={{ display: 'flex', flexDirection: 'column' }}>
      {book ? backButton : fallbackHeader}

      {book ? (
        <>
          <SwipeableSections
            key={clubBookId}
            initialIndex={otherBooks.length > 0 ? 1 : 0}
            sections={[
              ...(otherBooks.length > 0
                ? [{ key: 'otros', node: <PastBooksList clubId={club.id} books={otherBooks} isAdmin={isAdmin} /> }]
                : []),
              {
                key: 'camino',
                node: (
                  <ChapterPath
                    clubId={club.id}
                    clubBookId={clubBookId}
                    book={book}
                    chapters={orderedChapters}
                    volumes={volumes ?? []}
                    currentChapterId={myProgress?.chapter_id ?? null}
                    streakCount={myProgress?.streak_count ?? 0}
                    meeting={meeting}
                    clubName={club.name}
                    pendingRequestCount={isAdmin ? pendingRequestCount : 0}
                    commentCounts={commentCounts ?? {}}
                    chapterBadges={chapterBadges ?? {}}
                    companions={companions ?? []}
                    pendingQuestionChapterIds={pendingQuestionChapterIds ?? []}
                    answeredQuestionChapterIds={answeredQuestionChapterIds ?? []}
                    isAdmin={isAdmin}
                    currentUserId={currentUserId}
                    onOpenFull={() => setShowModal(true)}
                    onFinishBook={() => setShowReviewModal(true)}
                  />
                ),
              },
              ...(isAdmin
                ? [{ key: 'nuevo-libro', node: <StartNewBookPanel clubId={club.id} currentBookTitle={book?.title} /> }]
                : []),
            ]}
          />

          {showModal && (
            <UpdateProgressModal
              clubBookId={clubBookId}
              chapters={orderedChapters}
              volumes={volumes ?? []}
              initialCurrentPage={myProgress?.current_page ?? null}
              initialTotalPages={myProgress?.total_pages ?? null}
              initialChapterId={myProgress?.chapter_id ?? null}
              onClose={() => setShowModal(false)}
            />
          )}

          {showReviewModal && (
            <FinalReviewModal
              clubBookId={clubBookId}
              book={book}
              myReview={myReview}
              onClose={() => setShowReviewModal(false)}
            />
          )}
        </>
      ) : (
        <div style={{ color: 'var(--text-tertiary)', fontSize: 'var(--fs-sm)', padding: '24px 18px', textAlign: 'center' }}>
          Este club todavía no tiene un libro activo.
        </div>
      )}
    </div>
  );
}

// Lo que se ve al deslizar a la derecha — antes era "Actividad del club"
// para todos; se sacó de ahí para todo el mundo (se pidió explícito) y en
// su lugar, solo para administradores, queda el lugar para empezar un
// libro nuevo (antes vivía en Preferencias). Quien no es admin ya no
// tiene nada que ver deslizando para este lado — por eso esta sección ni
// se arma si `isAdmin` es falso (ver el array de `sections`, arriba).
function StartNewBookPanel({ clubId, currentBookTitle }) {
  const [showModal, setShowModal] = useState(false);

  return (
    <div style={{ padding: '32px 18px', display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 12 }}>
      <div style={{ width: 52, height: 52, borderRadius: 'var(--radius-round)', background: 'var(--accent-50)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Icon name="book-open" size={24} color="var(--accent-600)" />
      </div>
      <div>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-md)', fontWeight: 600, color: 'var(--text-primary)' }}>
          Empezar un libro nuevo
        </div>
        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginTop: 4, maxWidth: 260 }}>
          Pasa a ser el libro principal del club. {currentBookTitle ? `"${currentBookTitle}" sigue abierto en "Otros libros del club".` : ''}
        </div>
      </div>
      <div>
        <Button variant="primary" size="md" type="button" onClick={() => setShowModal(true)}>
          <Icon name="plus" size={15} />
          Empezar un libro nuevo
        </Button>
      </div>

      {showModal && (
        <StartNewBookModal clubId={clubId} currentBookTitle={currentBookTitle} onClose={() => setShowModal(false)} />
      )}
    </div>
  );
}
