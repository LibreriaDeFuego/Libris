'use client';

import Link from 'next/link';
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { Textarea } from '@/design-system/components/forms/Textarea.jsx';
import { Modal } from '@/design-system/components/feedback/Modal.jsx';
import { updateProgress, getChapterQuestions, answerChapterQuestion } from '@/app/actions/clubs';
import { ChapterComposerTabs } from '@/components/ChapterComposerTabs';
import { AddChapterModal, EditableChapterList, BookInfoEditForm } from '@/components/ChapterAdminPanels';
import { InviteButton } from '@/components/InviteButton';
import { PreferenciasIconButton } from '@/components/PreferenciasIconButton';
import { ThemePicker } from '@/components/ThemePicker';
import { NodeArt, PathBend, FinArt, finText, rowVars } from '@/components/ChapterPathArt';
import { setMyPathTheme, setClubPathTheme } from '@/app/actions/temas';
import { pathThemeOf, pathThemeFontUrl } from '@/lib/pathThemes';
import { badgeTypeOf, badgeSentence } from '@/lib/chapterBadges';
import './chapterThemes.css';

// El camino de capítulos del club, de punta a punta como una tabla de
// contenidos: Cap. 1 arriba, el último abajo, en orden. (Se probó al
// revés — estilo Duolingo, lo que falta arriba — pero se sintió menos
// natural que simplemente leer el camino de corrido.) El nombre del
// capítulo siempre del mismo lado, sin zigzag, aunque en algunos temas el
// nodo sí se mueva. Tocar un capítulo actualiza el progreso al toque.
//
// TEMAS (migración 073) — cómo se ve todo esto depende del tema del libro:
// "El índice" si nadie eligió, el que fije un administrador para el club, o
// el propio de cada persona, que le gana a los otros dos. El HTML es UNO
// solo para todos; lo que cambia es `data-tema`, del que cuelgan los
// estilos de chapterThemes.css, y los dibujos de ChapterPathArt.jsx. Así
// ningún tema puede perder un botón ni hacer algo distinto. En modo
// edición no hay tema: se edita siempre sobre el fondo neutro de Libris.
// La racha (migración 035) se sigue calculando pero no se dibuja.
//
// Junto a cada capítulo, cuántos comentarios tiene — siempre a la vista,
// sin botón (es información útil de entrada). Si el capítulo es TU
// CAPÍTULO ACTUAL o queda más adelante, tocar la pastilla no lleva a los
// comentarios directo: avisa que podría haber spoilers primero — estar
// "en" un capítulo no significa haberlo terminado, así que sus propios
// comentarios podrían adelantar algo que todavía no leíste de ese mismo
// capítulo. Solo en los capítulos ya pasados (marcados como leídos) es
// un link directo. Esa pastilla es la única que MUESTRA lo que ya se
// dijo — el botón "+" es solo para agregar, nunca para ver.
//
// El camino siempre termina en "Fin", así se ve desde el principio hasta
// dónde llega el libro. Mientras no estés en el último capítulo queda
// apagado; al llegar se enciende y tocarlo marca el libro entero como
// terminado, sin salir a buscar esa opción en el modal.
//
// Si el libro tiene más de un volumen, su nombre aparece como título de
// sección antes de su primer capítulo. Con un solo volumen (o ninguno, el
// caso de siempre) no se muestra nada.
//
// Cada capítulo tiene su propio "+", con un solo trabajo: agregar un
// comentario, una cita, una foto/GIF o una nota de voz — nunca mostrar lo
// que ya hay (para eso está la pastilla). No se abre solo al marcar un
// capítulo como leído: marcar progreso solo marca progreso.
//
// "Quiénes están leyendo" — se había sacado del todo (ver README), quedaba
// redundante frente a los integrantes del club en "Mis clubes de lectura".
// Vuelve, siempre a la vista (sin ningún botón para mostrarla u ocultarla —
// se probó así, opcional, pero el pedido fue verlo sí o sí): el capítulo
// actual de cada compañero (`companions`, ya resuelto por el servidor —
// page.js, getClubMembersProgress) se muestra como un stack de avatares
// en el capítulo donde va cada uno.
//
// Distintivo de pregunta (migraciones 053/054) — hasta acá, una pregunta
// de capítulo solo se veía al toparte con ella, en el modal que salta al
// marcar ESE capítulo como el actual: el resto del tiempo era invisible en
// el camino, incluso para capítulos que ya tenían una esperando — y, peor,
// una vez respondida desaparecía del todo, sin ninguna forma de volver a
// entrar para ver qué habían contestado los demás.
// `pendingQuestionChapterIds`/`answeredQuestionChapterIds`
// (getChaptersWithQuestions, clubDetail.js) traen, de una sola vez, en qué
// capítulos hay algo sin responder para ti y en cuáles ya respondiste TODO.
// Cada uno de esos capítulos (pasado, actual o futuro) muestra un botón:
// relleno si falta responder algo, solo el borde si ya respondiste todo —
// pero SIEMPRE tocable (`openQuestionsFor`), para poder ver el agregado.
// Pasa de un estado al otro solo apenas respondes (`answerChapterQuestion`
// revalida la página entera).
export function ChapterPath({ clubId, clubBookId, book, chapters, volumes = [], currentChapterId, meeting = null, clubName, pendingRequestCount = 0, commentCounts = {}, chapterBadges = {}, companions = [], pendingQuestionChapterIds = [], answeredQuestionChapterIds = [], isAdmin = false, currentUserId, pathThemes = { club: null, mine: null }, dots = null, onBack, onOpenFull, onFinishBook }) {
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
  // un admin). Un solo lápiz (en el encabezado del libro) prende `editMode`, que
  // convierte TODO el camino en un editor inline — sin lápiz por nodo ni
  // un modal por capítulo (ver EditableChapterList/BookInfoEditForm en
  // ChapterAdminPanels.jsx). Ahí cada fila también se puede borrar entera
  // (no tiene ninguna relación con las preguntas de un capítulo — esas
  // siguen viéndose/respondiéndose solo desde el distintivo de cada nodo,
  // `openQuestionsFor`/`questionQueue`, más abajo).
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [editMode, setEditMode] = useState(false);

  // El tema se aplica al tocarlo, antes de que conteste el servidor; si
  // falla, vuelve solo al que estaba (useOptimistic se descarta al
  // terminar la transición) y el error se ve en la misma hoja.
  const [showThemes, setShowThemes] = useState(false);
  const [themeError, setThemeError] = useState(null);
  const [, startThemeTransition] = useTransition();
  const [themes, setOptimisticThemes] = useOptimistic(pathThemes, (prev, change) => ({ ...prev, ...change }));
  const theme = pathThemeOf(themes.mine ?? themes.club);
  const themeId = editMode ? undefined : theme.id;

  function pickTheme(change, save) {
    setThemeError(null);
    startThemeTransition(async () => {
      setOptimisticThemes(change);
      const result = await save();
      if (result?.error) setThemeError(result.error);
    });
  }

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
  function volumeLabelOf(key) {
    return key == null ? 'Sin volumen' : (sortedVolumes.find((v) => v.id === key)?.name ?? 'Sin volumen');
  }
  const showVolumeHeaders = new Set(chapters.map((c) => volumeKeyOf(c))).size > 1;
  // El título de sección, solo si el capítulo `i` es el primero de su
  // volumen.
  function volumeTitle(i) {
    const chapter = path[i];
    if (!showVolumeHeaders || !chapter) return null;
    const key = volumeKeyOf(chapter);
    if (i > 0 && volumeKeyOf(path[i - 1]) === key) return null;
    return (
      <div className="tc-vol">
        <span>{volumeLabelOf(key)}</span>
      </div>
    );
  }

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
  // otros, la pastilla es directamente un link (ver CommentPill).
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

  function spoilerHref(chapter) {
    return `/club/${clubId}/comentarios?capitulo=${chapter.id}&libro=${clubBookId}`;
  }

  return (
    <div className="tc" data-tema={themeId} lang="es">
      {themeId && <link rel="stylesheet" href={pathThemeFontUrl(theme)} precedence="default" />}

      <BookInfoStrip
        book={book}
        meeting={meeting}
        clubId={clubId}
        clubBookId={clubBookId}
        clubName={clubName}
        pendingRequestCount={pendingRequestCount}
        isAdmin={isAdmin}
        editMode={editMode}
        onBack={onBack}
        onOpenThemes={() => { setThemeError(null); setShowThemes(true); }}
        onToggleEdit={() => setEditMode((v) => !v)}
      />

      <div className="tc-head">
        {dots}
        <div className="tc-headrow">
          <h2 className="tc-h2">Tu camino</h2>
          {onOpenFull && (
            <button type="button" className="tc-link" onClick={onOpenFull}>Actualizar por página</button>
          )}
        </div>
        <div className="tc-sub">Toca el capítulo en el que vas</div>
        {companions.length === 0 && (
          <div className="tc-sub">Nadie más registró su progreso todavía.</div>
        )}
      </div>

      {editMode ? (
        <EditableChapterList
          clubBookId={clubBookId}
          chapters={chapters}
          volumes={volumes}
          nextNumber={nextNumber}
          onAddChapter={() => setShowAddChapter(true)}
        />
      ) : (
      <>
        <ol className="tc-list">
          {showVolumeHeaders && <li className="tc-first">{volumeTitle(0)}</li>}
          {path.map((chapter, i) => {
            const isCurrent = chapter.id === activeId;
            const isDone = currentIndex !== -1 && i < currentIndex;
            // "isAhead" = todavía no está marcado como leído — incluye tu
            // capítulo actual (>=, no solo >): estar "en" un capítulo no
            // significa haberlo terminado, así que sus comentarios también
            // avisan de spoilers en vez de ir directo. Solo lo YA leído
            // (isDone) es un link directo.
            const isAhead = currentIndex !== -1 && i >= currentIndex;
            const isSaving = pending && optimisticId === chapter.id;
            const hasPendingQuestion = pendingQuestionSet.has(chapter.id);
            const hasAnsweredQuestion = !hasPendingQuestion && answeredQuestionSet.has(chapter.id);
            const composerOpen = composerChapterId === chapter.id;
            const chapterCompanions = companionsByChapter.get(chapter.id) ?? [];

            // Emociones de capítulo (migración 067, ampliada en la 068) —
            // acá solo se VEN, no se ponen (eso vive en Comentarios, el
            // botón "Tu emoción", o en el panel de Agregar).
            const badgesHere = chapterBadges[chapter.id] ?? [];

            const name = chapter.title || chapterLabel(chapter);
            const state = isCurrent ? 'is-current' : isDone ? 'is-done' : 'is-next';

            return (
              <li
                key={chapter.id}
                className={`tc-item ${state}`}
                data-side={i % 2 ? 'l' : 'r'}
                style={rowVars(theme, i, path.length)}
              >
                <PathBend theme={theme} colored={i < currentIndex || (isCurrent && isLastChapter)} />
                <div className="tc-row">
                  <div className="tc-rail">
                    <button
                      type="button"
                      className="tc-node"
                      ref={isCurrent ? currentNodeRef : undefined}
                      onClick={() => handleTap(chapter)}
                      disabled={isCurrent || isSaving}
                      aria-current={isCurrent ? 'step' : undefined}
                      aria-label={`Cap. ${chapter.number}${chapter.title ? `, ${chapter.title}` : ''}${isCurrent ? ' (tu capítulo actual)' : isDone ? ' (leído)' : ''}`}
                    >
                      <NodeArt theme={theme} i={i} total={path.length} number={chapter.number} />
                    </button>
                  </div>

                  <div className="tc-body">
                    {/* El título también marca el capítulo, como el nodo. Va
                        fuera del teclado y del lector de pantalla para no
                        anunciar dos veces el mismo botón. */}
                    <button type="button" className="tc-title" tabIndex={-1} aria-hidden="true" onClick={() => handleTap(chapter)} disabled={isCurrent || isSaving}>
                      {isCurrent && <span className="tc-here">Aquí vas</span>}
                      {isDone && <span className="tc-read"><Icon name="check" size={14} strokeWidth={3} />Leído</span>}
                      {chapter.title && <span className="tc-cap">Cap. {chapter.number}</span>}
                      <span className={`tc-name${lengthClass(name, 17, 9)}`}><span>{name}</span></span>
                    </button>

                    {badgesHere.length > 0 && <ChapterBadgeChips badges={badgesHere} currentUserId={currentUserId} />}

                    <div className="tc-acts">
                      <CommentPill
                        commentInfo={commentCounts[chapter.id]}
                        isAhead={isAhead}
                        onCommentTap={() => handleSpoilerTap(chapter)}
                        href={spoilerHref(chapter)}
                      />
                      {(hasPendingQuestion || hasAnsweredQuestion) && (
                        <button
                          type="button"
                          className={`tc-q${hasAnsweredQuestion ? ' is-answered' : ''}`}
                          onClick={() => openQuestionsFor(chapter)}
                          title={hasPendingQuestion ? 'Este capítulo tiene una pregunta sin responder' : 'Ya respondiste — toca para ver las respuestas de los demás'}
                          aria-label={hasPendingQuestion ? `Responder la pregunta del ${chapterLabel(chapter)}` : `Ver las respuestas de la pregunta del ${chapterLabel(chapter)}`}
                        >
                          <Icon name="clipboard-list" size={18} strokeWidth={2.2} />
                        </button>
                      )}
                      <button
                        type="button"
                        className="tc-plus"
                        onClick={() => openComposerFor(chapter)}
                        aria-label={composerOpen ? 'Cerrar' : `Comentar, grabar una nota o adjuntar una foto en el ${chapterLabel(chapter)}`}
                        aria-pressed={composerOpen}
                      >
                        <Icon name={composerOpen ? 'x' : 'plus'} size={19} strokeWidth={2.5} />
                      </button>
                      <CompanionAvatars companions={chapterCompanions} size={26} signed={theme.id === 'ficha'} />
                    </div>
                  </div>
                </div>

                {spoilerWarning?.chapterId === chapter.id && (
                  <SpoilerWarning
                    label={spoilerWarning.label}
                    href={spoilerHref(chapter)}
                    onDismiss={() => setSpoilerWarning(null)}
                  />
                )}

                {composerOpen && (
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

                {/* El título del volumen que empieza en el capítulo SIGUIENTE
                    cierra esta fila, así el tramo de camino pasa por detrás
                    y no queda cortado. */}
                {volumeTitle(i + 1)}
              </li>
            );
          })}
        </ol>

        <button
          type="button"
          className={`tc-fin${isLastChapter ? ' is-on' : ''}`}
          onClick={isLastChapter ? handleFinishTap : undefined}
          disabled={!isLastChapter || finishPending}
          aria-label={isLastChapter ? 'Marcar el libro como terminado' : 'Fin del libro — todavía no llegaste'}
        >
          <FinArt theme={theme} isOn={isLastChapter} />
          <span className="tc-fin-text">
            <span className="tc-fin-word">Fin</span>
            <span className="tc-fin-sub">{isLastChapter ? '¡Llegaste al final! Toca para terminarlo' : finText(theme)}</span>
          </span>
        </button>
      </>
      )}

      {toast && (
        <div role="status" className="tc-toast">
          <Icon name="check" size={12} color="var(--success)" />
          {toast}
        </div>
      )}

      {error && (
        <div role="alert" className="tc-error">{error}</div>
      )}

      {showThemes && (
        <ThemePicker
          clubTheme={themes.club}
          myTheme={themes.mine}
          isAdmin={isAdmin}
          error={themeError}
          onPickMine={(id) => pickTheme({ mine: id }, () => setMyPathTheme(clubBookId, id))}
          onPickClub={(id) => pickTheme({ club: id }, () => setClubPathTheme(clubBookId, id))}
          onClose={() => setShowThemes(false)}
        />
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

    </div>
  );
}

// Los títulos largos, o con una palabra muy larga, bajan de tamaño en dos
// pasos para no comerse la pantalla (chapterThemes.css).
function lengthClass(text, maxLength, maxWord) {
  const length = (text ?? '').length;
  const longestWord = Math.max(0, ...(text ?? '').split(/\s+/).map((w) => w.length));
  if (length > maxLength * 1.75 || longestWord > maxWord + 4) return ' is-xlong';
  return length > maxLength || longestWord > maxWord ? ' is-long' : '';
}

// El encabezado del libro: volver, las acciones (invitar, preferencias,
// tema y, si eres admin, editar), la tapa con el título y el club, y la
// reunión agendada si hay. Cambia de cara con el tema, igual que el camino.
function BookInfoStrip({ book, meeting, clubId, clubBookId, clubName, pendingRequestCount, isAdmin, editMode, onBack, onOpenThemes, onToggleEdit }) {
  const back = <IconButton aria-label="Volver a mis clubes" onClick={onBack}><Icon name="arrow-left" size={19} /></IconButton>;
  if (editMode) {
    return (
      <>
        <div className="tc-top" style={{ padding: '12px 18px 0' }}>{back}</div>
        <BookInfoEditForm book={book} onDone={onToggleEdit} />
      </>
    );
  }

  return (
    <header className={`tc-hero${book.cover_url ? '' : ' no-cover'}`}>
      <div className="tc-top">
        {back}
        <div className="tc-topacts">
          <InviteButton clubId={clubId} />
          <PreferenciasIconButton clubId={clubId} clubBookId={clubBookId} pendingRequestCount={pendingRequestCount} />
          <IconButton aria-label="Cambiar el tema del camino" onClick={onOpenThemes}><Icon name="palette" size={18} /></IconButton>
          {isAdmin && (
            <IconButton aria-label="Editar el libro, sus capítulos y volúmenes" onClick={onToggleEdit}><Icon name="pencil" size={18} /></IconButton>
          )}
        </div>
      </div>

      <div className="tc-book">
        <div className="tc-cover" style={book.cover_url ? { backgroundImage: `url(${JSON.stringify(book.cover_url)})` } : undefined}>
          {!book.cover_url && <Icon name="book-open" size={28} />}
        </div>
        <div className="tc-info">
          {clubName && <div className="tc-club"><Icon name="users" size={15} /><span>{clubName}</span></div>}
          <h1 className={`tc-booktitle${lengthClass(book.title, 34, 9)}`}>{book.title}</h1>
          <div className="tc-author">{book.author}</div>
        </div>
      </div>

      {meeting?.at && (
        <div className="tc-meet">
          <Icon name="calendar" size={17} />
          <span>{meeting.dateLabel}</span>
          <a href={meeting.ctaHref} target="_blank" rel="noopener noreferrer">{meeting.ctaLabel}</a>
        </div>
      )}
    </header>
  );
}

// Cuántos comentarios tiene el capítulo — solo la MUESTRA; para agregar
// está el "+". Si hay alguna nota de voz o foto/GIF suma su ícono, sin
// desglosar cuántas. En lo que todavía no lees no lleva directo: avisa
// primero de los spoilers.
function CommentPill({ commentInfo, isAhead, onCommentTap, href }) {
  if (!commentInfo?.total) return null;
  const { total, hasVoice, hasPhoto } = commentInfo;
  const label = `${total} ${total === 1 ? 'comentario' : 'comentarios'}`;
  const content = (
    <>
      <Icon name={isAhead ? 'triangle-alert' : 'message-circle'} size={15} strokeWidth={2} />
      {hasVoice && <Icon name="mic" size={14} strokeWidth={2} />}
      {hasPhoto && <Icon name="image" size={14} strokeWidth={2} />}
      <span>{total}</span>
    </>
  );
  return isAhead ? (
    <button type="button" className="tc-com is-spoiler" onClick={onCommentTap} title={label} aria-label={`${label}, puede haber spoilers`}>{content}</button>
  ) : (
    <Link className="tc-com" href={href} title={label} aria-label={label}>{content}</Link>
  );
}

// Los compañeros que van en ESTE capítulo. Hasta 4 avatares superpuestos;
// el resto queda en un "+N". El `title` lista los nombres. `signed` los
// escribe como firmas en vez de dibujar avatares (La ficha).
function CompanionAvatars({ companions, size, signed = false }) {
  if (companions.length === 0) return null;
  const shown = companions.slice(0, 4);
  const extra = companions.length - shown.length;
  const names = `Van aquí: ${companions.map((c) => c.displayName).join(', ')}`;
  if (signed) {
    const first = companions.slice(0, 2).map((c) => (c.displayName ?? '').trim().split(/\s+/)[0]);
    return (
      <div className="tc-signs" role="img" aria-label={names} title={names}>
        {first.join(' · ')}{companions.length > 2 && ` +${companions.length - 2}`}
      </div>
    );
  }
  return (
    <div className="tc-avs" role="img" aria-label={names} title={names} style={{ '--av': `${size}px` }}>
      {shown.map((c) => (
        <span key={c.profileId}><Avatar name={c.displayName} src={c.avatarUrl} size={size - 4} /></span>
      ))}
      {extra > 0 && <span className="tc-avmore">+{extra}</span>}
    </div>
  );
}

// Las emociones de este capítulo, en una oración por tipo — "A Camila
// le rompió el corazón", "Te enganchó a ti y a Camila" si tú también la
// pusiste (ver badgeSentence, chapterBadges.js). Agrupadas por tipo, no
// por persona, para no llenar la fila si varios eligieron lo mismo.
function ChapterBadgeChips({ badges, currentUserId }) {
  const byKind = new Map();
  for (const b of badges) {
    const list = byKind.get(b.kind) ?? [];
    if (b.profileId !== currentUserId) list.push(b.displayName);
    byKind.set(b.kind, list);
  }
  const includesMe = new Set(badges.filter((b) => b.profileId === currentUserId).map((b) => b.kind));

  return (
    <div className="tc-chips">
      {[...byKind.entries()].map(([kind, otherNames]) => {
        const type = badgeTypeOf(kind);
        if (!type) return null;
        return (
          <span key={kind} style={{ background: type.bg, color: type.text }}>
            {type.emoji} {badgeSentence(kind, otherNames, includesMe.has(kind))}
          </span>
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
      className="tc-spoiler"
      style={{
        padding: 12, borderRadius: 'var(--radius-md)',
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
