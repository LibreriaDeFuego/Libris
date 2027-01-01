'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef, useState, useTransition } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { Textarea } from '@/design-system/components/forms/Textarea.jsx';
import { Modal } from '@/design-system/components/feedback/Modal.jsx';
import { updateProgress, getChapterQuestions, answerChapterQuestion } from '@/app/actions/clubs';
import { ChapterComposerTabs } from '@/components/ChapterComposerTabs';
import { AddChapterModal, EditableChapterList, BookInfoEditForm, ChapterQuestionsModal } from '@/components/ChapterAdminPanels';
import { badgeTypeOf, badgeSentence } from '@/lib/chapterBadges';

// Lo leído ya no es un color plano: el camino recorrido va de un gris
// azulado frío (el capítulo más viejo) al coral de siempre — justo en
// tu capítulo actual, siempre. Lo que falta se queda gris, sin degradé.
const PATH_START = '#3B4B66';
const PATH_END = '#FF4F32'; // = --accent-500 — así el capítulo actual siempre queda con el color de acento de toda la vida.
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function lerpColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return '#' + a.map((v, i) => Math.round(v + (b[i] - v) * t).toString(16).padStart(2, '0')).join('');
}
// El color de un capítulo ya leído (o el actual): 0 = el más viejo,
// 1 = el actual. Con un solo capítulo leído (currentIndex 0) no hay
// degradé posible — va directo al color del capítulo actual.
function pathColor(originalIndex, currentIndex) {
  return lerpColor(PATH_START, PATH_END, currentIndex <= 0 ? 1 : originalIndex / currentIndex);
}

// Un color por volumen — se cicla si hay más volúmenes que colores. No
// tiene nada que ver con `pathColor` (ese marca qué leíste; este solo
// distingue un volumen del otro en su título de sección).
const VOLUME_PALETTE = ['#5B4B8A', '#C98A2E', '#2B7A78', '#9C5261', '#5C8A46', '#3B5B7A'];

// El camino de capítulos del club, de punta a punta como una tabla de
// contenidos: Cap. 1 arriba, el último abajo, en orden. (Se probó al
// revés — estilo Duolingo, lo que falta arriba — pero se sintió menos
// natural que simplemente leer el camino de corrido.) Una sola columna
// recta — el nombre del capítulo siempre del mismo lado, sin zigzag
// (se probó alternando izquierda/derecha capítulo por capítulo, pero
// esta versión se lee más tranquila). Lo ya leído no es un solo color
// plano: va de un gris azulado frío en el capítulo más viejo al coral
// de siempre justo en tu capítulo actual — un degradé, no un color fijo
// (`pathColor`, arriba). Tocar un nodo actualiza el progreso al toque,
// igual que hacían los chips que reemplaza. La racha de lectura
// (migración 035) se sigue calculando y guardando (`nextStreak`,
// `clubs.js`) pero su insignia (🔥 sobre el nodo actual) está sacada de
// la vista por pedido — a propósito reversible: ni el cálculo ni la
// columna `streak_count` se tocaron, solo dejó de dibujarse.
//
// Junto a cada capítulo, cuántos comentarios tiene — siempre a la vista,
// sin botón (es información útil de entrada). Si el capítulo es TU
// CAPÍTULO ACTUAL o queda más adelante, tocar la pastilla no lleva a los
// comentarios directo: avisa que podría haber spoilers primero — estar
// "en" un capítulo no significa haberlo terminado, así que sus propios
// comentarios podrían adelantar algo que todavía no leíste de ese mismo
// capítulo. Solo en los capítulos ya pasados (marcados como leídos) es
// un link directo. Esa pastilla es la única que MUESTRA lo que ya se
// dijo — el broche "+" (más abajo) es solo para agregar, nunca para ver.
//
// El camino siempre termina en un nodo de "FIN" — un libro cerrado con
// "FIN" como título abajo, con borde punteado — así se ve desde el
// principio hasta dónde llega el libro, no solo al alcanzarlo. Mientras
// no sea tu capítulo actual queda apagado (gris, sin tocar); al llegar
// se enciende (dorado) y tocarlo marca el libro entero como terminado,
// sin salir a buscar esa opción en el modal.
//
// Si el libro tiene más de un volumen, su nombre real aparece como título
// de sección — centrado, sin nada más — la primera vez que aparece un
// capítulo suyo. (Se probó también un carril de color corrido al lado del
// camino, pero se sacó: quedaba mejor sin esas líneas.) Con un solo
// volumen (o ninguno, el caso de siempre) no se muestra nada.
//
// Agregar algo en un capítulo, sin salir de acá — cada nodo tiene su propio
// broche "+" (esquina inferior derecha — la insignia de racha, cuando
// estaba, iba en la esquina opuesta), con un solo trabajo: agregar un
// comentario, una cita, una foto/GIF o una nota de voz — nunca mostrar lo
// que ya hay (para eso está la pastilla, a la izquierda). Se probaron antes
// un botón aparte junto a la pastilla de comentarios y varios gestos
// (deslizar, tocar la etiqueta, mantener presionado) — se eligió el broche
// sobre el nodo por quedar siempre a la vista sin sumar un objeto nuevo a
// la fila. No se abre solo al marcar un capítulo como leído — marcar
// progreso solo marca progreso; el broche es la única puerta a agregar
// algo.
//
// "Quiénes están leyendo" — se había sacado del todo (ver README), quedaba
// redundante frente a los integrantes del club en "Mis clubes de lectura".
// Vuelve, siempre a la vista (sin ningún botón para mostrarla u ocultarla —
// se probó así, opcional, pero el pedido fue verlo sí o sí): el capítulo
// actual de cada compañero (`companions`, ya resuelto por el servidor —
// page.js, getClubMembersProgress) se muestra como un stack de avatares
// chicos debajo del nodo donde va cada uno.
//
// Distintivo de pregunta (migraciones 053/054) — hasta acá, una pregunta
// de capítulo solo se veía al toparte con ella, en el modal que salta al
// marcar ESE capítulo como el actual: el resto del tiempo era invisible en
// el camino, incluso para capítulos que ya tenían una esperando — y, peor,
// una vez respondida desaparecía del todo, sin ninguna forma de volver a
// entrar para ver qué habían contestado los demás.
// `pendingQuestionChapterIds`/`answeredQuestionChapterIds`
// (getChaptersWithQuestions, clubDetail.js) traen, de una sola vez, en qué
// capítulos hay algo sin responder para VOS puntualmente y en cuáles ya
// respondiste TODO — y cada uno de esos nodos (sea pasado, el actual o uno
// que todavía no alcanzás) dibuja un circulito fijo en la esquina superior
// izquierda del nodo: sólido si falta responder algo, apagado (solo el
// borde) si ya respondiste todo — pero
// SIEMPRE tocable, en cualquiera de los dos estados (`openQuestionsFor`),
// para poder entrar a ver el agregado. Se armaron varios mockups con más
// formas de resolver esto (un chip aparte, una tarjeta de pendientes
// arriba del camino, una raya al borde de la fila, entre otras) antes de
// elegir esta — la más discreta de todas: no agrega ninguna fila nueva al
// camino, ni compite con la pastilla de comentarios o el stack de
// compañeros cuando coinciden en el mismo capítulo. Pasa de sólido a
// apagado solo apenas respondés (`answerChapterQuestion` revalida la
// página entera) — no hace falta ningún estado local para eso acá.
// `streakCount` ya no se recibe acá (ver arriba) — `ClubScreen` lo sigue
// pasando igual, no hace falta tocarlo: una prop de más que nadie lee no
// rompe nada, y reactivar la insignia el día de mañana es no más que
// sumarla de nuevo a esta firma.
export function ChapterPath({ clubId, clubBookId, book, chapters, volumes = [], currentChapterId, meeting = null, commentCounts = {}, chapterBadges = {}, companions = [], pendingQuestionChapterIds = [], answeredQuestionChapterIds = [], isAdmin = false, currentUserId, onOpenFull, onFinishBook }) {
  const [pending, startTransition] = useTransition();
  const [optimisticId, setOptimisticId] = useState(null);
  const [toast, setToast] = useState(null);
  const [error, setError] = useState(null);
  const [spoilerWarning, setSpoilerWarning] = useState(null); // { chapterId, label } | null
  const [composerChapterId, setComposerChapterId] = useState(null);
  const [finishPending, setFinishPending] = useState(false);
  const [questionQueue, setQuestionQueue] = useState(null); // { chapterLabel, total, items } | null — migración 053/054; "items" se va achicando a medida que se responde/salta cada una
  const currentNodeRef = useRef(null);

  // Administrar el libro, los capítulos y los volúmenes, ahora desde el
  // propio camino (antes, Preferencias → "El libro principal" →
  // "Gestionar capítulos" — cuatro toques para la acción más frecuente de
  // un admin). Un solo lápiz (en la tira del libro) prende `editMode`, que
  // convierte TODO el camino en un editor inline — sin lápiz por nodo ni
  // un modal por capítulo (ver EditableChapterList/BookInfoEditForm en
  // ChapterAdminPanels.jsx). Las preguntas de un capítulo puntual siguen
  // siendo su propia hoja chica (`ChapterQuestionsModal`), tanto desde acá
  // como desde el distintivo de cada nodo.
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [editMode, setEditMode] = useState(false);
  const [questionsForChapter, setQuestionsForChapter] = useState(null);

  useEffect(() => {
    if (!toast) return undefined;
    const t = setTimeout(() => setToast(null), 2400);
    return () => clearTimeout(t);
  }, [toast]);

  // Centra el capítulo actual al abrir la pantalla, para no obligar a
  // buscarlo scrolleando en libros largos — solo al montar: si después
  // tocás otro capítulo, no te saca del lugar donde acabás de tocar.
  useEffect(() => {
    currentNodeRef.current?.scrollIntoView({ block: 'center' });
  }, []);

  // Agrupa a los compañeros (ya resueltos por el servidor) por el
  // capítulo donde está cada uno.
  const companionsByChapter = useMemo(() => {
    const map = new Map();
    for (const m of companions) {
      const list = map.get(m.chapterId) ?? [];
      list.push(m);
      map.set(m.chapterId, list);
    }
    return map;
  }, [companions]);

  // Migraciones 053/054 — qué capítulos tienen, para vos, alguna pregunta
  // sin responder (o ya toda respondida): el distintivo se dibuja sobre
  // CUALQUIER nodo que esté en alguna de las dos listas, no solo el actual
  // (a diferencia del modal, que solo salta al marcar el capítulo). Ver
  // "Ordenar el capítulo cargado" en el historial de mockups — se eligió
  // esta, la más discreta de las ocho: un solo circulito fijo, sin sumar
  // ninguna fila nueva al camino.
  const pendingQuestionSet = useMemo(() => new Set(pendingQuestionChapterIds), [pendingQuestionChapterIds]);
  const answeredQuestionSet = useMemo(() => new Set(answeredQuestionChapterIds), [answeredQuestionChapterIds]);

  if (!chapters || chapters.length === 0) return null;

  const activeId = optimisticId != null && optimisticId !== currentChapterId ? optimisticId : currentChapterId;
  const currentIndex = chapters.findIndex((c) => c.id === activeId);

  // El camino completo, sin ventana — se probó recortarlo (2 atrás, 3
  // adelante del actual, con "+N capítulos más" en las puntas) pero
  // tapaba la ruta entera; ahora se ve toda, de principio a fin.
  const path = chapters;

  // Los títulos de sección por volumen: `chapters` ya llega agrupado por
  // volumen (lo ordena `orderChapters` antes de pasarlo), así que alcanza
  // con mirar el volumen de cada capítulo, en orden, para saber dónde
  // empieza uno nuevo. Solo se activa si hay más de un grupo real entre
  // los capítulos — un solo volumen (o ninguno) es el caso de siempre.
  const sortedVolumes = [...volumes].sort((a, b) => a.position - b.position);
  function volumeKeyOf(chapter) {
    return chapter.volume_id && sortedVolumes.some((v) => v.id === chapter.volume_id) ? chapter.volume_id : null;
  }
  function volumeColorOf(key) {
    if (key == null) return 'var(--neutral-400)';
    const idx = sortedVolumes.findIndex((v) => v.id === key);
    return idx === -1 ? 'var(--neutral-400)' : VOLUME_PALETTE[idx % VOLUME_PALETTE.length];
  }
  function volumeLabelOf(key) {
    return key == null ? 'Sin volumen' : (sortedVolumes.find((v) => v.id === key)?.name ?? 'Sin volumen');
  }
  const showVolumeHeaders = new Set(chapters.map((c) => volumeKeyOf(c))).size > 1;

  function chapterLabel(chapter) {
    return chapter.title ? `Cap. ${chapter.number}` : (chapter.label ?? `Cap. ${chapter.number}`);
  }

  // El número sugerido para el próximo capítulo — mismo criterio que
  // "Gestionar capítulos" de siempre.
  const nextNumber = chapters.length > 0 ? Math.max(...chapters.map((c) => c.number)) + 1 : 1;

  // El broche "+" de cada nodo — abre (o cierra, si ya estaba abierto) el
  // panel para agregar algo en ese capítulo, sin ir a la pantalla de
  // Comentarios.
  function openComposerFor(chapter) {
    setSpoilerWarning(null);
    setComposerChapterId((current) => (current === chapter.id ? null : chapter.id));
  }

  function handleTap(chapter) {
    if (chapter.id === activeId || pending) return;
    setError(null);
    setOptimisticId(chapter.id);
    setToast(`Listo, vas por el ${chapterLabel(chapter)}`);
    setSpoilerWarning(null);

    const formData = new FormData();
    formData.set('clubBookId', clubBookId);
    formData.set('mode', 'chapter');
    formData.set('chapterId', chapter.id);

    startTransition(async () => {
      const result = await updateProgress(formData);
      if (result?.error) {
        setError(result.error);
        setOptimisticId(null);
        setToast(null);
        return;
      }
      // Si alguien armó preguntas para este capítulo (migración 053; más
      // de una desde la 054, cualquier miembro desde la 064) y todavía
      // faltan por responder, saltan acá mismo, una por una — nunca
      // vuelven a aparecer solas las que ya respondiste antes.
      const { questions } = await getChapterQuestions(chapter.id);
      const pendingQuestions = questions.filter((q) => !q.answered);
      if (pendingQuestions.length > 0) {
        setQuestionQueue({ chapterLabel: chapterLabel(chapter), total: pendingQuestions.length, items: pendingQuestions });
      }
    });
  }

  // El distintivo del nodo (sólido o apagado, ver arriba) llama a esto — a
  // diferencia de handleTap, ACÁ no se filtra por `answered`: se abren
  // TODAS las preguntas del capítulo, en el mismo orden de siempre. Las ya
  // respondidas entran directo mostrando el resultado agregado
  // (`ChapterQuestionModal` arranca su estado desde `question.results` /
  // `myOptionIndex` / `myBody`, que ahora manda `getChapterQuestions`); las
  // que faltan, con el formulario para responder — mismo componente,
  // ningún caso especial. Tampoco marca el capítulo como el actual: es
  // solo para ver/responder, no cambia el progreso de nadie.
  function openQuestionsFor(chapter) {
    getChapterQuestions(chapter.id).then(({ questions }) => {
      if (questions.length === 0) return;
      setQuestionQueue({ chapterLabel: chapterLabel(chapter), total: questions.length, items: questions });
    });
  }

  // Solo se llama para capítulos más adelante de tu progreso — para los
  // otros, la pastilla es directamente un link (ver SideExtras).
  function handleSpoilerTap(chapter) {
    setSpoilerWarning({ chapterId: chapter.id, label: chapterLabel(chapter) });
  }

  // El nodo de FIN, al final del camino, siempre se ve — pero solo se
  // "enciende" y se puede tocar cuando ya estás en el último capítulo.
  const isLastChapter = currentIndex !== -1 && currentIndex === chapters.length - 1;

  function handleFinishTap() {
    if (finishPending) return;
    setFinishPending(true);
    setError(null);

    const formData = new FormData();
    formData.set('clubBookId', clubBookId);
    formData.set('mode', 'finished');

    startTransition(async () => {
      const result = await updateProgress(formData);
      setFinishPending(false);
      if (result?.error) {
        setError(result.error);
        return;
      }
      onFinishBook?.();
    });
  }

  return (
    <div style={{ padding: '18px 0 4px', display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div style={{ padding: '0 18px', display: 'flex', flexDirection: 'column', gap: 2 }}>
        <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: 8 }}>
          <div style={{ fontFamily: 'var(--font-display)', fontSize: 'var(--fs-md)', color: 'var(--text-primary)' }}>Tu camino</div>
          {onOpenFull && (
            <button
              type="button"
              onClick={onOpenFull}
              style={{
                flexShrink: 0, background: 'none', border: 'none', padding: '2px 0', cursor: 'pointer',
                fontSize: 11, fontWeight: 700, color: 'var(--text-link)', fontFamily: 'var(--font-body)',
              }}
            >
              Actualizar por página
            </button>
          )}
        </div>
        <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)' }}>Toca el capítulo en el que vas</div>
        {companions.length === 0 && (
          <div style={{ fontSize: 11, color: 'var(--text-tertiary)' }}>Nadie más registró su progreso todavía.</div>
        )}
      </div>

      <BookInfoStrip book={book} meeting={meeting} isAdmin={isAdmin} editMode={editMode} onToggleEdit={() => setEditMode((v) => !v)} />

      {editMode ? (
        <EditableChapterList
          clubBookId={clubBookId}
          chapters={chapters}
          volumes={volumes}
          nextNumber={nextNumber}
          onOpenQuestions={setQuestionsForChapter}
          onAddChapter={() => setShowAddChapter(true)}
        />
      ) : (
      <div style={{ position: 'relative', padding: '10px 24px 4px' }}>
        <div style={{ display: 'flex', flexDirection: 'column' }}>
          {path.map((chapter, i) => {
            const originalIndex = chapters.findIndex((c) => c.id === chapter.id);
            const isCurrent = chapter.id === activeId;
            const isDone = currentIndex !== -1 && originalIndex < currentIndex;
            // "isAhead" = todavía no está marcado como leído — incluye tu
            // capítulo actual (>=, no solo >): estar "en" un capítulo no
            // significa haberlo terminado, así que sus comentarios también
            // avisan de spoilers en vez de ir directo. Solo lo YA leído
            // (isDone) es un link directo.
            const isAhead = currentIndex !== -1 && originalIndex >= currentIndex;
            const isSaving = pending && optimisticId === chapter.id;
            const hasPendingQuestion = pendingQuestionSet.has(chapter.id);
            const hasAnsweredQuestion = !hasPendingQuestion && answeredQuestionSet.has(chapter.id);
            const commentInfo = commentCounts[chapter.id];
            const nodeColor = isDone || isCurrent ? pathColor(originalIndex, currentIndex) : null;

            const nextChapter = path[i + 1];
            const nextOriginalIndex = nextChapter ? chapters.findIndex((c) => c.id === nextChapter.id) : null;
            const showSegmentAfter = i < path.length - 1;
            const segmentColored = showSegmentAfter && currentIndex !== -1 && nextOriginalIndex <= currentIndex;

            const volumeKey = volumeKeyOf(chapter);
            const isFirstOfVolume = showVolumeHeaders && (i === 0 || volumeKeyOf(path[i - 1]) !== volumeKey);
            const chapterCompanions = companionsByChapter.get(chapter.id) ?? [];

            // Emociones de capítulo (migración 067, ampliada en la 068) —
            // acá solo se VEN, no se ponen (eso vive en Comentarios, el
            // botón "Tu emoción" o el broche del panel de Agregar); por
            // eso el broche de abajo es un <div>, no un botón.
            const badgesHere = chapterBadges[chapter.id] ?? [];
            const myBadge = badgeTypeOf(badgesHere.find((b) => b.profileId === currentUserId)?.kind);

            const extras = (
              <SideExtras
                commentInfo={commentInfo}
                isAhead={isAhead}
                onCommentTap={() => handleSpoilerTap(chapter)}
                href={!isAhead ? `/club/${clubId}/comentarios?capitulo=${chapter.id}&libro=${clubBookId}` : null}
              />
            );
            const composerOpen = composerChapterId === chapter.id;

            return (
              <div key={chapter.id}>
                {isFirstOfVolume && (
                  <div
                    style={{
                      textAlign: 'center', fontSize: 10.5, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase',
                      color: volumeColorOf(volumeKey), margin: i === 0 ? '0 0 10px' : '14px 0 10px',
                    }}
                  >
                    {volumeLabelOf(volumeKey)}
                  </div>
                )}
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', alignItems: 'center', gap: 12 }}>
                  <div style={{ textAlign: 'right' }}>
                    {extras}
                  </div>
                  <div style={{ position: 'relative', width: isCurrent ? 48 : 40, height: isCurrent ? 48 : 40, justifySelf: 'center' }}>
                    <button
                      type="button"
                      ref={isCurrent ? currentNodeRef : undefined}
                      onClick={() => handleTap(chapter)}
                      disabled={isCurrent || isSaving}
                      aria-label={`Cap. ${chapter.number}${isCurrent ? ' (tu capítulo actual)' : ''}${hasPendingQuestion ? ' — tiene una pregunta sin responder' : hasAnsweredQuestion ? ' — ya respondiste la pregunta de este capítulo' : ''}`}
                      style={{
                        width: '100%', height: '100%', borderRadius: '50%',
                        border: isDone || isCurrent ? 'none' : '2px solid var(--neutral-200)',
                        background: nodeColor ?? 'var(--surface-card)',
                        boxShadow: isCurrent ? '0 0 0 5px rgba(255,79,50,.18)' : 'none',
                        color: isDone || isCurrent ? 'var(--text-on-accent)' : 'var(--text-tertiary)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                        fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: isCurrent ? 15 : 13,
                        cursor: isCurrent || isSaving ? 'default' : 'pointer', opacity: isSaving ? 0.7 : 1,
                      }}
                    >
                      {isDone ? <Icon name="check" size={16} color="var(--text-on-accent)" strokeWidth={3} /> : chapter.number}
                    </button>
                    {(hasPendingQuestion || hasAnsweredQuestion) && (
                      <button
                        type="button"
                        onClick={() => openQuestionsFor(chapter)}
                        title={hasPendingQuestion ? 'Este capítulo tiene una pregunta sin responder' : 'Ya respondiste — toca para ver las respuestas de los demás'}
                        aria-label={hasPendingQuestion ? `Responder la pregunta del ${chapterLabel(chapter)}` : `Ver las respuestas de la pregunta del ${chapterLabel(chapter)}`}
                        style={{
                          position: 'absolute', top: -7, left: -9, width: 20, height: 20, borderRadius: '50%', padding: 0, cursor: 'pointer',
                          background: hasPendingQuestion ? 'var(--gold-500)' : 'var(--surface-card)',
                          border: hasPendingQuestion ? '2.5px solid var(--surface-page)' : '2px solid var(--gold-500)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center',
                        }}
                      >
                        <Icon name="clipboard-list" size={10} color={hasPendingQuestion ? '#7A5300' : 'var(--gold-700)'} />
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openComposerFor(chapter)}
                      aria-label={composerOpen ? 'Cerrar' : 'Comentar, grabar una nota o adjuntar una foto en este capítulo'}
                      aria-pressed={composerOpen}
                      style={{
                        position: 'absolute', bottom: -6, right: -8, width: 20, height: 20, borderRadius: '50%',
                        background: composerOpen ? 'var(--accent-500)' : 'var(--surface-card)',
                        border: '2px solid var(--surface-page)', boxShadow: 'var(--shadow-sm)',
                        color: composerOpen ? 'var(--text-on-accent)' : 'var(--accent-600)',
                        display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0,
                      }}
                    >
                      <Icon name={composerOpen ? 'x' : 'plus'} size={11} />
                    </button>
                    {myBadge && (
                      <div
                        role="img"
                        aria-label={`Tu emoción: ${myBadge.label}`}
                        title={myBadge.label}
                        style={{
                          position: 'absolute', top: -7, right: -9, width: 20, height: 20, borderRadius: '50%',
                          background: myBadge.bg, border: '2px solid var(--surface-page)', boxShadow: 'var(--shadow-sm)',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11,
                        }}
                      >
                        {myBadge.emoji}
                      </div>
                    )}
                  </div>
                  <div style={{ textAlign: 'left' }}>
                    <NodeLabel chapter={chapter} isCurrent={isCurrent} isDone={isDone} align="left" />
                  </div>
                </div>

                {chapterCompanions.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', margin: '2px 0' }}>
                    <div />
                    <div style={{ display: 'flex', justifyContent: 'center' }}>
                      <CompanionAvatars companions={chapterCompanions} />
                    </div>
                    <div />
                  </div>
                )}

                {badgesHere.length > 0 && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', margin: '4px 0 0' }}>
                    <div />
                    <div />
                    <ChapterBadgeChips badges={badgesHere} currentUserId={currentUserId} />
                  </div>
                )}

                {spoilerWarning?.chapterId === chapter.id && (
                  <SpoilerWarning
                    label={spoilerWarning.label}
                    href={`/club/${clubId}/comentarios?capitulo=${chapter.id}&libro=${clubBookId}`}
                    onDismiss={() => setSpoilerWarning(null)}
                  />
                )}

                {composerChapterId === chapter.id && (
                  <ChapterCommentsPanel
                    clubBookId={clubBookId}
                    book={book}
                    chapterId={chapter.id}
                    label={chapterLabel(chapter)}
                    isAdmin={isAdmin}
                    currentUserId={currentUserId}
                    chapterBadges={badgesHere}
                    onDismiss={() => setComposerChapterId(null)}
                  />
                )}

                {showSegmentAfter && (
                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', height: 26 }}>
                    <div />
                    <div
                      style={{
                        width: 3, borderRadius: 2, justifySelf: 'center',
                        background: segmentColored
                          ? `linear-gradient(${nodeColor}, ${pathColor(nextOriginalIndex, currentIndex)})`
                          : 'var(--neutral-200)',
                      }}
                    />
                    <div />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {isAdmin && (
          <div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', height: 22 }}>
              <div />
              <div style={{ width: 3, borderLeft: '3px dashed var(--neutral-200)', justifySelf: 'center' }} />
              <div />
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', alignItems: 'center', gap: 12 }}>
              <div style={{ textAlign: 'right', fontSize: 12.5, fontWeight: 700, color: 'var(--accent-600)', lineHeight: 1.3 }}>
                + Agregar<br />capítulo {nextNumber}
              </div>
              <button
                type="button"
                onClick={() => setShowAddChapter(true)}
                aria-label="Agregar el próximo capítulo"
                style={{
                  width: 44, height: 44, borderRadius: '50%', justifySelf: 'center',
                  background: 'var(--accent-50)', border: '2px dashed var(--accent-500)', color: 'var(--accent-600)',
                  display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
                }}
              >
                <Icon name="plus" size={18} />
              </button>
              <div />
            </div>
          </div>
        )}

        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', height: 26 }}>
            <div />
            <div style={{ width: 3, borderLeft: `3px dashed ${isLastChapter ? 'var(--gold-500)' : 'var(--neutral-200)'}`, justifySelf: 'center' }} />
            <div />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr', alignItems: 'center', gap: 12 }}>
            <div style={{ textAlign: 'right' }}>
              {isLastChapter ? (
                <>
                  <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--accent-500)' }}>¡Llegaste al final!</div>
                  <div style={{ fontSize: 11, color: 'var(--text-secondary)' }}>Toca para terminarlo</div>
                </>
              ) : (
                <div style={{ fontSize: 12.5, color: 'var(--text-tertiary)' }}>Fin del libro</div>
              )}
            </div>
            <button
              type="button"
              onClick={isLastChapter ? handleFinishTap : undefined}
              disabled={!isLastChapter || finishPending}
              aria-label={isLastChapter ? 'Marcar el libro como terminado' : 'Fin del libro — todavía no llegaste'}
              style={{
                width: 48, height: 48, borderRadius: '50%',
                background: isLastChapter ? 'var(--gold-500)' : 'var(--surface-card)',
                border: isLastChapter ? '3px dashed rgba(255,79,50,.4)' : '2px dashed var(--neutral-200)',
                display: 'flex', alignItems: 'center', justifyContent: 'center', justifySelf: 'center',
                cursor: isLastChapter && !finishPending ? 'pointer' : 'default', opacity: finishPending ? 0.7 : 1,
              }}
            >
              <Icon name="book" size={20} color={isLastChapter ? '#7A3E00' : 'var(--text-tertiary)'} />
            </button>
            <div />
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 48px 1fr' }}>
            <div />
            <div
              style={{
                textAlign: 'center', fontFamily: 'var(--font-display)', fontWeight: 700, fontSize: 15, marginTop: 2,
                color: isLastChapter ? '#7A3E00' : 'var(--text-tertiary)',
              }}
            >
              FIN
            </div>
            <div />
          </div>
        </div>
      </div>
      )}

      {toast && (
        <div
          style={{
            margin: '2px 18px 0', alignSelf: 'flex-start', display: 'flex', alignItems: 'center', gap: 6,
            background: 'var(--neutral-900)', color: 'var(--hero-cream)', fontSize: 'var(--fs-xs)', fontWeight: 600,
            padding: '7px 12px', borderRadius: 'var(--radius-pill)', boxShadow: 'var(--shadow-md)',
          }}
        >
          <Icon name="check" size={12} color="var(--success)" />
          {toast}
        </div>
      )}

      {error && (
        <div style={{ margin: '2px 18px 0', color: 'var(--danger)', fontSize: 'var(--fs-xs)' }}>{error}</div>
      )}

      {questionQueue && (
        <ChapterQuestionModal
          key={questionQueue.items[0].id}
          chapterLabel={questionQueue.chapterLabel}
          question={questionQueue.items[0]}
          position={questionQueue.total > 1 ? { index: questionQueue.total - questionQueue.items.length + 1, total: questionQueue.total } : null}
          onNext={() => {
            setQuestionQueue((prev) => {
              if (!prev) return null;
              const rest = prev.items.slice(1);
              return rest.length > 0 ? { ...prev, items: rest } : null;
            });
          }}
          onDismiss={() => setQuestionQueue(null)}
        />
      )}

      {showAddChapter && (
        <AddChapterModal
          clubBookId={clubBookId}
          volumes={volumes}
          nextNumber={nextNumber}
          onClose={() => setShowAddChapter(false)}
        />
      )}

      {questionsForChapter && (
        <ChapterQuestionsModal
          chapter={questionsForChapter}
          clubBookId={clubBookId}
          isAdmin={isAdmin}
          currentUserId={currentUserId}
          onClose={() => setQuestionsForChapter(null)}
        />
      )}
    </div>
  );
}

// La tira de arriba de Tu camino — tapa, título, autor y (si el club tiene
// reunión agendada) una tercera línea con la fecha y el link/mapa, todo en
// la misma tarjeta (antes era una tarjeta aparte, fija arriba de toda la
// pantalla). Para un admin, tocar la tapa/título/autor prende `editMode`
// — el mismo lápiz ahora abre TODO: el libro, sus capítulos y sus
// volúmenes (antes solo abría "Datos del libro"). La línea de la reunión
// es su PROPIO link, nunca anidado dentro de ese botón — un link adentro
// de un botón no es HTML válido, y acá hacen falta los dos: tocar el
// libro edita, tocar "Cómo llegar"/"Entrar" abre el mapa o la
// videollamada.
function BookInfoStrip({ book, meeting, isAdmin, editMode, onToggleEdit }) {
  if (editMode) return <BookInfoEditForm book={book} onDone={onToggleEdit} />;

  const coverAndText = (
    <>
      <div
        style={{
          width: 34, height: 48, borderRadius: 4, flexShrink: 0,
          background: book.cover_url ? `center/cover no-repeat url(${book.cover_url})` : 'var(--accent-500)',
        }}
      />
      <div style={{ flex: 1, minWidth: 0 }}>
        <div style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {book.title}
        </div>
        <div style={{ fontSize: 11, color: 'var(--text-tertiary)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
          {book.author}
        </div>
      </div>
    </>
  );

  return (
    <div style={{ margin: '10px 18px 4px', padding: '10px 12px', background: 'var(--surface-card-alt)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: 2 }}>
      {isAdmin ? (
        <button
          type="button"
          onClick={onToggleEdit}
          aria-label="Editar el libro, sus capítulos y volúmenes"
          style={{ display: 'flex', alignItems: 'center', gap: 10, background: 'none', border: 'none', padding: 0, cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)', width: '100%' }}
        >
          {coverAndText}
          <div
            style={{
              width: 26, height: 26, borderRadius: '50%', background: 'var(--surface-card)', border: '1px solid var(--border-default)',
              display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0,
            }}
          >
            <Icon name="pencil" size={12} color="var(--text-secondary)" />
          </div>
        </button>
      ) : (
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>{coverAndText}</div>
      )}
      {meeting?.at && (
        <div style={{ display: 'flex', alignItems: 'center', gap: 4, paddingLeft: 44 }}>
          <Icon name="calendar" size={11} color="var(--text-tertiary)" />
          <span style={{ fontSize: 11, color: 'var(--text-secondary)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {meeting.dateLabel}
          </span>
          <a
            href={meeting.ctaHref}
            target="_blank"
            rel="noopener noreferrer"
            style={{ marginLeft: 'auto', flexShrink: 0, fontSize: 11, fontWeight: 700, color: 'var(--accent-600)', textDecoration: 'none' }}
          >
            {meeting.ctaLabel}
          </a>
        </div>
      )}
    </div>
  );
}

function NodeLabel({ chapter, isCurrent, isDone, align }) {
  const style = {
    textAlign: align, lineHeight: 1.35, fontFamily: 'var(--font-body)',
  };
  if (isCurrent) {
    return (
      <div style={style}>
        <div style={{ fontSize: 13.5, fontWeight: 700, color: 'var(--text-primary)' }}>Cap. {chapter.number}</div>
        {chapter.title && <div style={{ fontSize: 12, color: 'var(--text-secondary)', marginTop: 1 }}>{chapter.title}</div>}
        <div style={{ fontSize: 11, color: 'var(--accent-500)', fontWeight: 700, marginTop: 1, letterSpacing: '.02em' }}>AQUÍ VAS</div>
      </div>
    );
  }
  return (
    <div style={{ ...style, fontSize: 12.5, color: isDone ? 'var(--text-secondary)' : 'var(--text-tertiary)' }}>
      Cap. {chapter.number}
      {chapter.title && <><br />{chapter.title}</>}
    </div>
  );
}

// Lo que va del lado libre de cada nodo (opuesto a la etiqueta del
// capítulo): la pastilla de comentarios, si el capítulo tiene alguno — el
// broche "+" para agregar algo vive sobre el propio nodo (ver más arriba),
// no acá. Una sola pastilla — antes solo con el ícono de "comentario";
// ahora, si entre los comentarios de este capítulo hay alguna nota de voz
// y/o alguna foto o GIF, se les suma su propio ícono antes del total (mismo
// color que el resto de la pastilla — ni "mic" ni "image" tienen un color
// propio en ningún otro lugar de la app, así que no se les inventa uno
// acá). No desglosa cuántos hay de cada tipo, solo cuáles hay.
function SideExtras({ commentInfo, isAhead, onCommentTap, href }) {
  if (!commentInfo?.total) return null;
  const { total, hasVoice, hasPhoto } = commentInfo;
  const label = `${total} ${total === 1 ? 'comentario' : 'comentarios'}`;
  // Diseño pedido: siempre en dos líneas fijas, no un pill de una sola
  // línea que a veces envuelve — arriba la fila de íconos, abajo el
  // total, las dos alineadas al borde IZQUIERDO entre sí (alignItems
  // 'flex-start'). Con contenido en columna, un radio de pill (999px) ya
  // no tiene sentido — pasa a un radio de tarjeta chica (radius-md), más
  // acorde a esta forma de chip de dos líneas que a una cápsula.
  return isAhead ? (
    <button
      type="button"
      onClick={onCommentTap}
      style={{
        display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3,
        background: 'var(--neutral-100)', border: '1px solid var(--neutral-200)',
        borderRadius: 'var(--radius-md)', padding: '6px 10px', cursor: 'pointer',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Icon name="triangle-alert" size={11} color="var(--text-tertiary)" />
        {hasVoice && <Icon name="mic" size={11} color="var(--text-tertiary)" />}
        {hasPhoto && <Icon name="image" size={11} color="var(--text-tertiary)" />}
      </span>
      <span style={{ fontSize: 12, color: 'var(--text-tertiary)', whiteSpace: 'nowrap' }}>{label}</span>
    </button>
  ) : (
    <Link
      href={href}
      style={{
        display: 'inline-flex', flexDirection: 'column', alignItems: 'flex-start', gap: 3,
        background: 'var(--surface-card)', border: '1px solid var(--border-default)',
        borderRadius: 'var(--radius-md)', padding: '6px 10px', textDecoration: 'none',
      }}
    >
      <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
        <Icon name="message-circle" size={11} color="var(--text-secondary)" />
        {hasVoice && <Icon name="mic" size={11} color="var(--text-secondary)" />}
        {hasPhoto && <Icon name="image" size={11} color="var(--text-secondary)" />}
      </span>
      <span style={{ fontSize: 12, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>{label}</span>
    </Link>
  );
}

// El stack de avatares de compañeros que están en ESTE capítulo ("Quiénes
// están leyendo", ver README) — solo se pide y se muestra si se tocó "Ver
// compañeros". Hasta 4 avatares superpuestos; el resto queda en un "+N". El
// `title` nativo (tooltip al pasar el mouse) lista los nombres — no hace
// falta nada más elaborado para algo tan chico.
function CompanionAvatars({ companions }) {
  const shown = companions.slice(0, 4);
  const extra = companions.length - shown.length;
  const names = companions.map((c) => c.displayName).join(', ');
  return (
    <div title={`Leyendo acá: ${names}`} style={{ display: 'flex', alignItems: 'center' }}>
      {shown.map((c, i) => (
        <div key={c.profileId} style={{ marginLeft: i === 0 ? 0 : -8, borderRadius: '50%', border: '2px solid var(--surface-page)', lineHeight: 0 }}>
          <Avatar name={c.displayName} src={c.avatarUrl} size={22} />
        </div>
      ))}
      {extra > 0 && (
        <div
          style={{
            marginLeft: -8, width: 22, height: 22, borderRadius: '50%', background: 'var(--neutral-200)',
            border: '2px solid var(--surface-page)', display: 'flex', alignItems: 'center', justifyContent: 'center',
            fontSize: 9, fontWeight: 700, color: 'var(--text-secondary)',
          }}
        >
          +{extra}
        </div>
      )}
    </div>
  );
}

// Las emociones de este capítulo, en una oración por tipo — "A Camila
// le rompió el corazón", "Te enganchó a ti y a Camila" si vos también
// la pusiste (ver badgeSentence, chapterBadges.js). La propia ya se ve
// además en el broche del nodo; acá igual se nombra ("Te...") porque
// la burbuja cuenta entre quiénes, no es solo un recordatorio de la
// propia. Agrupadas por tipo, no por persona, para no llenar la fila
// si varios eligieron lo mismo.
function ChapterBadgeChips({ badges, currentUserId }) {
  const byKind = new Map();
  for (const b of badges) {
    const list = byKind.get(b.kind) ?? [];
    if (b.profileId !== currentUserId) list.push(b.displayName);
    byKind.set(b.kind, list);
  }
  const includesMe = new Set(badges.filter((b) => b.profileId === currentUserId).map((b) => b.kind));

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5 }}>
      {[...byKind.entries()].map(([kind, otherNames]) => {
        const type = badgeTypeOf(kind);
        if (!type) return null;
        return (
          <div
            key={kind}
            style={{
              display: 'flex', alignItems: 'center', gap: 5, padding: '3px 9px', borderRadius: 'var(--radius-pill)',
              background: type.bg, fontSize: 11, color: type.text, fontWeight: 600,
            }}
          >
            {type.emoji} {badgeSentence(kind, otherNames, includesMe.has(kind))}
          </div>
        );
      })}
    </div>
  );
}

// El aviso de spoiler — pedido tal cual: avisa que de acá para allá todavía
// no marcaste como leído, así que puede haber spoilers, y deja elegir si
// igual querés ver los comentarios.
function SpoilerWarning({ label, href, onDismiss }) {
  return (
    <div
      style={{
        margin: '2px 18px 10px', padding: 12, borderRadius: 'var(--radius-md)',
        background: 'var(--gold-50, #FFF8E1)', border: '1px solid var(--gold-500)',
        display: 'flex', flexDirection: 'column', gap: 8,
      }}
    >
      <div style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}>
        <Icon name="triangle-alert" size={15} color="#8A5A00" />
        <div style={{ fontSize: 12.5, color: '#5A3D00', lineHeight: 1.4 }}>
          Puede que encuentres spoilers acá si todavía no terminaste {label}.
        </div>
      </div>
      <div style={{ display: 'flex', gap: 14 }}>
        <Link href={href} onClick={onDismiss} style={{ fontSize: 12, fontWeight: 700, color: '#5A3D00', textDecoration: 'none' }}>
          Ver de todas formas
        </Link>
        <button
          type="button"
          onClick={onDismiss}
          style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 12, fontWeight: 600, color: '#8A5A00' }}
        >
          Mejor no
        </button>
      </div>
    </div>
  );
}

// El panel de "agregar" de un capítulo puntual — se abre solo al tocar su
// broche "+" (ver el nodo, más arriba). Un solo trabajo: comentar, citar,
// adjuntar foto/GIF o grabar una nota de voz — nunca mostrar lo que ya hay
// (para eso está la pastilla de comentarios, a la izquierda de cada nodo).
//
// Misma dinámica que el panel de "Compartir" del Perfil (PostComposer), en
// TODO sentido — antes era un panel inline que empujaba el resto de Tu
// camino hacia abajo; ahora es el mismo `Modal` compartido (hoja que sube
// desde abajo), así que el título y el botón de cerrar los pone el propio
// Modal, ya no hace falta un header a mano acá. Las cinco pestañas
// (Comentario/Cita/Foto·GIF/Voz/Pregunta) viven en `ChapterComposerTabs`
// (`@/components/ChapterComposerTabs`) — compartido con la barra fija al
// pie de "Comentarios de tu camino" (`ComentariosScreen.jsx`,
// `ChapterComposerBar`), que usa exactamente el mismo componente, sin la
// pestaña de Pregunta. `isAdmin` ahí adentro ya no decide si se ve la
// pestaña (cualquier miembro puede armar una, migración 064) — decide si
// se pueden editar/borrar las preguntas de OTROS, no solo la propia.
//
// "Emoción" (migración 067, ampliada en la 068) sí va en las dos — el
// broche "+" de acá es, para la mayoría, la puerta de entrada de
// siempre a "agregar algo en este capítulo"; dejar la emoción solo en
// la barra de Comentarios (y no acá) hacía que no se encontrara.
function ChapterCommentsPanel({ clubBookId, book, chapterId, label, isAdmin, currentUserId, chapterBadges = [], onDismiss }) {
  return (
    <Modal title={`Agregar · ${label}`} onClose={onDismiss}>
      <ChapterComposerTabs
        clubBookId={clubBookId}
        chapterId={chapterId}
        book={book}
        isAdmin={isAdmin}
        currentUserId={currentUserId}
        chapterBadges={chapterBadges}
        onDone={onDismiss}
      />
    </Modal>
  );
}

const QUESTION_KIND_META = {
  poll: { icon: 'bar-chart-2', label: 'Encuesta del club' },
  trivia: { icon: 'help-circle', label: 'Trivia del club' },
  open: { icon: 'message-square', label: 'Pregunta del club' },
};

// Una pregunta de un capítulo (migración 053; puede haber varias desde
// la 054) — salta sola, como hoja desde abajo, apenas `handleTap` marca
// ese capítulo como el actual y `getChapterQuestions` dice que todavía
// quedan sin responder. Antes de responder muestra el enunciado con sus
// opciones (poll/trivia) o una caja de texto (open); `answerChapterQuestion`
// ya devuelve el resultado agregado en la misma llamada, así que
// responder cambia directo a la vista de resultados, sin un segundo
// viaje al servidor.
//
// La × del propio `Modal` (`onDismiss`) cierra TODO de una — se sale de
// la cola entera, aunque queden preguntas sin ver. Para avanzar de a una
// dentro de la cola hay un botón aparte, "Siguiente pregunta →"
// (`onNext`): antes la × hacía las dos cosas a la vez (avanzar si quedaba
// otra, cerrar si no) — confundía "cerrar" con "pasar a la siguiente", ya
// que las dos vivían en el mismo lugar. `onNext` remonta este componente
// entero para la próxima pregunta de la cola, vía `key`, en ChapterPath.
// `position` (`{ index, total }`) solo se muestra cuando hay más de una en
// la cola — para una sola no hace falta ninguna de las dos cosas.
// El `key={questionQueue.items[0].id}` con el que ChapterPath monta esto
// (una vez por cada pregunta de la cola) es lo que permite sembrar el
// estado inicial directo desde `question`, sin ningún useEffect: si ya la
// habías respondido, `getChapterQuestions` viene con `results` (y
// `myOptionIndex`/`myBody`) armados de entrada, y esta pantalla arranca
// mostrando el agregado en vez del formulario — es como volver a entrar a
// una que acabás de contestar en la misma sesión.
function ChapterQuestionModal({ chapterLabel, question, position, onNext, onDismiss }) {
  const [results, setResults] = useState(question.results ?? null); // null = todavía no respondiste
  const [myPick, setMyPick] = useState(question.myOptionIndex ?? null); // optionIndex elegido, poll/trivia
  const [openBody, setOpenBody] = useState(question.myBody ?? '');
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();

  function submitOption(index) {
    if (pending) return;
    setError(null);
    setMyPick(index);
    const formData = new FormData();
    formData.set('questionId', question.id);
    formData.set('optionIndex', String(index));
    startTransition(async () => {
      const result = await answerChapterQuestion(formData);
      if (result?.error) {
        setError(result.error);
        setMyPick(null);
        return;
      }
      setResults(result.results);
    });
  }

  function submitOpen() {
    if (pending || !openBody.trim()) return;
    setError(null);
    const formData = new FormData();
    formData.set('questionId', question.id);
    formData.set('body', openBody.trim());
    startTransition(async () => {
      const result = await answerChapterQuestion(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setResults(result.results);
    });
  }

  const kindMeta = QUESTION_KIND_META[question.kind];
  const isTrivia = question.kind === 'trivia';
  const gotItRight = isTrivia && myPick === question.correct_option_index;

  return (
    <Modal title={chapterLabel} onClose={onDismiss}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--accent-600)', textTransform: 'uppercase', letterSpacing: '.04em' }}>
            <Icon name={kindMeta.icon} size={13} />
            {kindMeta.label}
          </div>
          {position && (
            <div style={{ fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--text-tertiary)' }}>
              {position.index} de {position.total}
            </div>
          )}
        </div>

        {results && isTrivia && (
          <div
            style={{
              display: 'flex', alignItems: 'center', gap: 8, padding: '10px 12px', borderRadius: 'var(--radius-md)',
              fontSize: 'var(--fs-sm)', fontWeight: 700,
              background: gotItRight ? 'var(--success-bg)' : 'var(--surface-sunken)',
              color: gotItRight ? 'var(--success-700)' : 'var(--text-secondary)',
            }}
          >
            <Icon name={gotItRight ? 'check-circle' : 'x-circle'} size={17} />
            {gotItRight ? '¡Acertaste!' : 'Esta vez no — mira cuál era'}
          </div>
        )}

        <div style={{ fontSize: 'var(--fs-base)', fontWeight: 600, color: 'var(--text-primary)', lineHeight: 'var(--lh-snug)' }}>
          {question.prompt}
        </div>

        {!results && question.kind !== 'open' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {question.options.map((opt, i) => (
              <button
                key={i}
                type="button"
                disabled={pending}
                onClick={() => submitOption(i)}
                style={{
                  width: '100%', textAlign: 'left', padding: '13px 14px', borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--border-default)', background: 'var(--surface-card)', color: 'var(--text-primary)',
                  fontFamily: 'var(--font-body)', fontSize: 'var(--fs-sm)', fontWeight: 600, cursor: 'pointer',
                }}
              >
                {opt}
              </button>
            ))}
          </div>
        )}

        {!results && question.kind === 'open' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            <Textarea value={openBody} onChange={(e) => setOpenBody(e.target.value)} rows={3} placeholder="Escribe tu respuesta..." />
            <Button variant="primary" size="md" type="button" onClick={submitOpen} disabled={pending || !openBody.trim()}>
              {pending ? 'Enviando…' : 'Responder'}
            </Button>
          </div>
        )}

        {results && question.kind !== 'open' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
            {question.options.map((opt, i) => {
              const count = results.counts[i] ?? 0;
              const pct = results.total > 0 ? Math.round((count / results.total) * 100) : 0;
              const isCorrect = isTrivia && i === question.correct_option_index;
              const isMine = i === myPick;
              return (
                <div key={i} style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--text-primary)' }}>
                    <span>
                      {opt}
                      {isCorrect && (
                        <span style={{ marginLeft: 6, color: 'var(--success-700)', fontWeight: 700 }}>
                          ✓ correcta{isMine ? ' · tu voto' : ''}
                        </span>
                      )}
                      {isMine && !isCorrect && (
                        <span style={{ marginLeft: 6, color: 'var(--accent-600)', fontWeight: 700 }}>· tu voto</span>
                      )}
                    </span>
                    <span style={{ fontVariantNumeric: 'tabular-nums', color: 'var(--text-secondary)', fontWeight: 700 }}>{pct}%</span>
                  </div>
                  <div style={{ height: 10, borderRadius: 'var(--radius-pill)', background: 'var(--surface-sunken)', overflow: 'hidden' }}>
                    <div
                      style={{
                        height: '100%', borderRadius: 'var(--radius-pill)', width: `${pct}%`,
                        background: isCorrect ? 'var(--success)' : isMine ? 'var(--accent-500)' : 'var(--accent-300)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
            <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-tertiary)' }}>
              {results.total} {results.total === 1 ? 'voto' : 'votos'} del club
            </div>
          </div>
        )}

        {results && question.kind === 'open' && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
            <div style={{ background: 'var(--surface-card-alt)', borderRadius: 'var(--radius-md)', padding: 12 }}>
              <div style={{ fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '.03em' }}>
                Tu respuesta
              </div>
              <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-primary)', marginTop: 4 }}>{openBody}</div>
            </div>
            {results.answers.length > 0 && (
              <>
                <div style={{ fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '.03em' }}>
                  Respuestas del club ({results.answers.length})
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, maxHeight: 220, overflowY: 'auto' }}>
                  {results.answers.map((a) => (
                    <div key={a.profileId} style={{ display: 'flex', gap: 10 }}>
                      <Avatar name={a.displayName} src={a.avatarUrl} size={30} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-primary)' }}>{a.displayName}</div>
                        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)', lineHeight: 'var(--lh-snug)' }}>{a.body}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>
        )}

        {error && (
          <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10 }}>
            {error}
          </div>
        )}

        {position && position.index < position.total && (
          <Button variant="secondary" size="md" type="button" onClick={onNext}>
            Siguiente pregunta <Icon name="arrow-right" size={16} />
          </Button>
        )}
      </div>
    </Modal>
  );
}
