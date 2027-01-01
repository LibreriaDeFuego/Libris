'use client';

import { useEffect, useState, useTransition } from 'react';
import { Modal } from '@/design-system/components/feedback/Modal.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { Input } from '@/design-system/components/forms/Input.jsx';
import { CoverUploader } from '@/components/CoverUploader';
import { addChapter, renameChapter, createVolume, updateClubBookDetails, getChapterQuestions } from '@/app/actions/clubs';
import { ChapterQuestionsManager } from '@/screens/GestionCapitulosScreen.jsx';

// Los tres paneles de administrar el libro/los capítulos, movidos a Tu
// camino (antes vivían solo en Preferencias → "Gestionar capítulos",
// cuatro toques de distancia para la acción que un admin hace más
// seguido: sumar el capítulo que sigue). Mismos campos y mismas
// acciones del servidor de siempre — `addChapter`/`renameChapter`/
// `createVolume`/`updateClubBookDetails` — solo que ahora se llega
// directo desde el propio camino (ver ChapterPath.jsx).

const selectStyle = {
  width: '100%', padding: '12px 16px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-default)',
  background: 'var(--surface-card)', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', fontSize: 'var(--fs-base)',
};

function VolumeSelect({ volumes, value, onChange }) {
  return (
    <select value={value ?? ''} onChange={(e) => onChange(e.target.value || null)} style={selectStyle}>
      <option value="">Sin volumen</option>
      {volumes.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
    </select>
  );
}

// "+ Crear un volumen nuevo" como link que se expande adentro del mismo
// panel de agregar capítulo — no un botón aparte, para no sumar una
// tercera puerta de entrada (ya están Tu camino → "+" y este mismo link).
function NewVolumeInline({ clubBookId, onCreated }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function submit() {
    if (!name.trim()) return;
    const formData = new FormData();
    formData.set('clubBookId', clubBookId);
    formData.set('name', name.trim());
    setError(null);
    startTransition(async () => {
      const result = await createVolume(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setName('');
      setOpen(false);
      onCreated?.(result.volume);
    });
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        style={{ background: 'none', border: 'none', padding: 0, cursor: 'pointer', fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--accent-500)', fontFamily: 'var(--font-body)', marginBottom: 18 }}
      >
        + Crear un volumen nuevo
      </button>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--surface-card-alt)', borderRadius: 'var(--radius-md)', padding: 12, marginBottom: 18 }}>
      <Input placeholder='Ej: "Libro 2"' value={name} onChange={(e) => setName(e.target.value)} />
      {error && <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-2xs)' }}>{error}</div>}
      <div style={{ display: 'flex', gap: 8 }}>
        <div><Button variant="secondary" size="sm" type="button" onClick={() => setOpen(false)}>Cancelar</Button></div>
        <div>
          <Button variant="primary" size="sm" type="button" onClick={submit} disabled={pending}>
            {pending ? 'Creando...' : 'Crear volumen'}
          </Button>
        </div>
      </div>
    </div>
  );
}

// Agregar el próximo capítulo — se abre desde el nodo "+" al final de Tu
// camino. `nextNumber` ya viene sugerido (el mayor número + 1), pero se
// puede cambiar igual que en "Gestionar capítulos" de siempre.
export function AddChapterModal({ clubBookId, volumes, nextNumber, onClose }) {
  const [number, setNumber] = useState(String(nextNumber));
  const [title, setTitle] = useState('');
  const [volumeId, setVolumeId] = useState('');
  const [localVolumes, setLocalVolumes] = useState(volumes);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function submit() {
    const formData = new FormData();
    formData.set('clubBookId', clubBookId);
    formData.set('number', number);
    if (title.trim()) formData.set('title', title.trim());
    if (volumeId) formData.set('volumeId', volumeId);
    setError(null);
    startTransition(async () => {
      const result = await addChapter(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      onClose();
    });
  }

  return (
    <Modal title="Agregar capítulo" onClose={onClose}>
      <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginBottom: 14, lineHeight: 'var(--lh-snug)' }}>
        El número decide el orden. Viene sugerido el que sigue — cambialo si hace falta.
      </div>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <div style={{ width: 76, flexShrink: 0 }}>
          <Input type="number" min="1" value={number} onChange={(e) => setNumber(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <Input placeholder="Nombre del capítulo (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>
      <div style={{ marginBottom: 10 }}>
        <VolumeSelect volumes={localVolumes} value={volumeId} onChange={setVolumeId} />
      </div>
      <NewVolumeInline
        clubBookId={clubBookId}
        onCreated={(v) => {
          setLocalVolumes((prev) => [...prev, v]);
          setVolumeId(v.id);
        }}
      />
      {error && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10, marginBottom: 14 }}>
          {error}
        </div>
      )}
      <Button variant="primary" size="lg" type="button" onClick={submit} disabled={pending}>
        {pending ? 'Agregando...' : `Agregar capítulo ${number || ''}`}
      </Button>
    </Modal>
  );
}

// Editar un capítulo ya puesto — se abre desde el lápiz de su nodo. Las
// preguntas de ese capítulo (trivia/encuesta/pregunta abierta) no se
// meten acá adentro: son una tarea más rara y más armada (varios tipos,
// opciones) — quedan detrás de este link, su propia vista dentro del
// mismo panel (sin navegar a ningún lado), para no volver pesado el
// caso común de solo renombrar.
export function EditChapterModal({ chapter, clubBookId, volumes, isAdmin, currentUserId, onClose }) {
  const [view, setView] = useState('fields'); // 'fields' | 'questions'
  const [number, setNumber] = useState(String(chapter.number));
  const [title, setTitle] = useState(chapter.title ?? '');
  const [volumeId, setVolumeId] = useState(chapter.volume_id ?? '');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);
  const [questions, setQuestions] = useState(undefined);

  useEffect(() => {
    if (view !== 'questions' || questions !== undefined) return;
    getChapterQuestions(chapter.id).then((result) => setQuestions(result?.questions ?? []));
  }, [view, questions, chapter.id]);

  function save() {
    const formData = new FormData();
    formData.set('chapterId', chapter.id);
    formData.set('title', title);
    formData.set('number', number);
    if (volumeId) formData.set('volumeId', volumeId);
    setError(null);
    startTransition(async () => {
      const result = await renameChapter(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      onClose();
    });
  }

  if (view === 'questions') {
    return (
      <Modal title={`Cap. ${chapter.number} — Preguntas`} onClose={onClose}>
        <button
          type="button"
          onClick={() => setView('fields')}
          style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, marginBottom: 16, cursor: 'pointer', fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-secondary)', fontFamily: 'var(--font-body)' }}
        >
          <Icon name="arrow-left" size={14} />
          Volver a editar el capítulo
        </button>
        {questions === undefined ? (
          <div style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-tertiary)', padding: '8px 0' }}>Cargando…</div>
        ) : (
          <ChapterQuestionsManager chapterId={chapter.id} clubBookId={clubBookId} questions={questions} isAdmin={isAdmin} currentUserId={currentUserId} />
        )}
      </Modal>
    );
  }

  return (
    <Modal title={`Cap. ${chapter.number}`} onClose={onClose}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 14 }}>
        <div style={{ width: 76, flexShrink: 0 }}>
          <Input type="number" min="1" value={number} onChange={(e) => setNumber(e.target.value)} />
        </div>
        <div style={{ flex: 1 }}>
          <Input placeholder="Nombre del capítulo (opcional)" value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
      </div>
      <div style={{ marginBottom: 18 }}>
        <VolumeSelect volumes={volumes} value={volumeId} onChange={setVolumeId} />
      </div>
      {error && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10, marginBottom: 14 }}>
          {error}
        </div>
      )}
      <div style={{ marginBottom: 14 }}>
        <Button variant="primary" size="lg" type="button" onClick={save} disabled={pending}>
          {pending ? 'Guardando...' : 'Guardar cambios'}
        </Button>
      </div>
      <div style={{ height: 1, background: 'var(--border-subtle)', margin: '4px 0 14px' }} />
      <button
        type="button"
        onClick={() => setView('questions')}
        style={{
          display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%',
          background: 'var(--surface-card-alt)', border: 'none', borderRadius: 'var(--radius-md)',
          padding: '13px 14px', cursor: 'pointer', fontFamily: 'var(--font-body)',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--text-primary)' }}>
          <Icon name="clipboard-list" size={15} />
          Preguntas de este capítulo
        </span>
        <Icon name="chevron-right" size={14} color="var(--text-tertiary)" />
      </button>
    </Modal>
  );
}

// Datos del libro — se abre desde la tira de arriba de Tu camino. Mismos
// campos que ya existían en Preferencias y en "Gestionar capítulos"
// (título, autor, portada), solo que ahora se llega en un toque.
export function EditBookModal({ book, onClose }) {
  const [title, setTitle] = useState(book.title ?? '');
  const [author, setAuthor] = useState(book.author ?? '');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function submit() {
    if (!title.trim() || !author.trim()) {
      setError('Completa el título y el autor.');
      return;
    }
    const formData = new FormData();
    formData.set('bookId', book.id);
    formData.set('title', title.trim());
    formData.set('author', author.trim());
    setError(null);
    startTransition(async () => {
      const result = await updateClubBookDetails(null, formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      onClose();
    });
  }

  return (
    <Modal title="Datos del libro" onClose={onClose}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 18 }}>
        <div
          style={{
            width: 52, height: 74, borderRadius: 'var(--radius-sm)', flexShrink: 0,
            background: book.cover_url ? `center/cover no-repeat url(${book.cover_url})` : 'var(--accent-500)',
          }}
        />
        <CoverUploader bookId={book.id} hasCover={Boolean(book.cover_url)} tone="light" />
      </div>
      <div style={{ marginBottom: 14 }}>
        <Input placeholder="Título" value={title} onChange={(e) => setTitle(e.target.value)} />
      </div>
      <div style={{ marginBottom: 14 }}>
        <Input placeholder="Autor" value={author} onChange={(e) => setAuthor(e.target.value)} />
      </div>
      {error && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10, marginBottom: 14 }}>
          {error}
        </div>
      )}
      <Button variant="primary" size="lg" type="button" onClick={submit} disabled={pending}>
        {pending ? 'Guardando…' : 'Guardar datos del libro'}
      </Button>
    </Modal>
  );
}
