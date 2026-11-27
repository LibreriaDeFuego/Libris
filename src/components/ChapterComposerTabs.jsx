'use client';

import { useEffect, useState } from 'react';
import { getChapterQuestions } from '@/app/actions/clubs';
import { NewCommentForm } from '@/components/NewCommentForm';
import { VoiceRecorder } from '@/components/VoiceRecorder';
import { ChapterQuestionsManager } from '@/screens/GestionCapitulosScreen.jsx';
import { ChapterBadgePicker } from '@/components/ChapterBadgePicker';

// Trae las preguntas que ya tenga este capítulo (puede haber varias desde
// la migración 054) antes de mostrar el administrador de la lista — igual
// que ya hace Gestión de capítulos. Se pide de nuevo cada vez que se abre
// este panel (sin cachear entre capítulos): es información que solo
// importa mientras se está mirando esto, no vale la pena guardarla en
// ningún estado más arriba.
function QuestionPanel({ chapterId, clubBookId, isAdmin, currentUserId }) {
  const [questions, setQuestions] = useState(undefined); // undefined = cargando; array después

  useEffect(() => {
    let cancelled = false;
    getChapterQuestions(chapterId).then((result) => {
      if (!cancelled) setQuestions(result?.questions ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [chapterId]);

  if (questions === undefined) {
    return <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)', padding: '8px 0' }}>Cargando…</div>;
  }
  return (
    <ChapterQuestionsManager
      chapterId={chapterId}
      clubBookId={clubBookId}
      questions={questions}
      isAdmin={isAdmin}
      currentUserId={currentUserId}
    />
  );
}

// Agregar algo en UN capítulo puntual: Comentario, Cita, Foto/GIF, Voz,
// Pregunta o Insignia. Usado envuelto en un `Modal` en DOS lugares —
// el broche "+" de cada nodo en Tu camino (ChapterPath.jsx,
// ChapterCommentsPanel) y la barra fija al pie de "Comentarios de tu
// camino" (ComentariosScreen.jsx, ChapterComposerBar) — misma pinta y
// mismo comportamiento en los dos.
//
// Antes esto era un juego de pestañas (Comentario/Cita/Foto·GIF/Voz/
// Pregunta/Insignia) que remontaba el formulario entero al cambiar de
// una a otra (`key={activeTab}`) — escribir un comentario y después ir a
// agregar una foto lo borraba. Ahora `NewCommentForm` es un cuadro único
// que nunca se desmonta: Foto/GIF y Cita viven como botones en su propia
// esquina (de verdad se agregan a ESE comentario, o cambian cómo se va a
// ver sin tocar el texto). Voz/Pregunta/Insignia no son partes de un
// comentario — una nota de voz se publica sola, una pregunta administra
// la lista de preguntas del capítulo (otra tabla), una insignia es una
// marca sin texto — así que viven en el mismo broche (para no sentirse
// apartadas, como quedaron en una primera vuelta) pero con el borde
// punteado, y lo que abren (`panelContent`) es su propio panel con su
// propio guardado, debajo del cuadro de texto, sin tocar lo que ya
// escribiste arriba.
export function ChapterComposerTabs({ clubBookId, chapterId, book, isAdmin = false, currentUserId, chapterBadges = [], onDone }) {
  const [expandedPanel, setExpandedPanel] = useState(null); // 'voice' | 'question' | 'badge' | null

  function togglePanel(panel) {
    setExpandedPanel((current) => (current === panel ? null : panel));
  }

  const panelContent =
    expandedPanel === 'voice' ? (
      <VoiceRecorder extraFields={{ clubBookId, chapterId }} showSpoilerOption={false} onDone={onDone} />
    ) : expandedPanel === 'question' ? (
      <QuestionPanel chapterId={chapterId} clubBookId={clubBookId} isAdmin={isAdmin} currentUserId={currentUserId} />
    ) : expandedPanel === 'badge' ? (
      <ChapterBadgePicker chapterId={chapterId} clubBookId={clubBookId} myProfileId={currentUserId} badges={chapterBadges} />
    ) : null;

  return (
    <NewCommentForm
      clubBookId={clubBookId}
      chapterId={chapterId}
      book={book}
      onPosted={onDone}
      attachIcons={[
        { key: 'voice', icon: 'mic', label: 'Nota de voz', active: expandedPanel === 'voice', onClick: () => togglePanel('voice') },
      ]}
      chapterIcons={[
        { key: 'question', icon: 'clipboard-list', label: 'Pregunta del capítulo', active: expandedPanel === 'question', onClick: () => togglePanel('question') },
        { key: 'badge', icon: 'sparkles', label: 'Insignia del capítulo', active: expandedPanel === 'badge', onClick: () => togglePanel('badge') },
      ]}
      panelContent={panelContent}
    />
  );
}
