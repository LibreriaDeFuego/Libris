'use client';

import { useState, useTransition } from 'react';
import { Modal } from '@/design-system/components/feedback/Modal.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { Input } from '@/design-system/components/forms/Input.jsx';
import { CoverUploader } from '@/components/CoverUploader';
import { addChapter, renameChapter, deleteChapter, createVolume, renameVolume, updateClubBookDetails } from '@/app/actions/clubs';
import { groupChaptersByVolume } from '@/lib/orderChapters';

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

// Un volumen, en modo edición — tocar su nombre lo vuelve un campo (mismo
// gesto que `VolumeHeader` en "Gestionar capítulos").
function EditableVolumeHeader({ volume }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(volume.name);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function save() {
    if (!name.trim()) return;
    const formData = new FormData();
    formData.set('volumeId', volume.id);
    formData.set('name', name.trim());
    setError(null);
    startTransition(async () => {
      const result = await renameVolume(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setEditing(false);
    });
  }

  if (editing) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 6, margin: '14px 0 6px' }}>
        <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
          <div style={{ flex: 1 }}>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div><Button variant="secondary" size="sm" type="button" onClick={() => setEditing(false)}>Cancelar</Button></div>
          <div><Button variant="primary" size="sm" type="button" onClick={save} disabled={pending}>Guardar</Button></div>
        </div>
        {error && <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-2xs)' }}>{error}</div>}
      </div>
    );
  }

  return (
    <button
      type="button"
      onClick={() => setEditing(true)}
      style={{ display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: 0, margin: '14px 0 6px', cursor: 'pointer' }}
    >
      <span style={{ fontFamily: 'var(--font-display)', fontSize: 14, fontWeight: 600, color: 'var(--text-primary)' }}>{volume.name}</span>
      <Icon name="pencil" size={11} color="var(--text-tertiary)" />
    </button>
  );
}

// Una fila de capítulo, en modo edición — número y título quedan como
// campos de entrada directos (sin un modal aparte): cambiar el número
// reordena, porque el orden del camino sale solo de ese número
// (`renameChapter` ya lo soportaba). Por eso esto reemplaza la idea de
// arrastrar para reordenar (variante B, como se mockeó) — es más simple
// y más confiable en el celular que un drag-and-drop de verdad, y no
// hace falta ninguna Server Action nueva. El broche de "Preguntas" que
// tenía esta fila se sacó (se pidió explícito) — en su lugar, borrar el
// capítulo entero (`deleteChapter`, migración 072: sus comentarios se
// borran con él, el progreso de cada quien solo deja de apuntarle).
function EditableChapterRow({ chapter }) {
  const [number, setNumber] = useState(String(chapter.number));
  const [title, setTitle] = useState(chapter.title ?? '');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePending, startDelete] = useTransition();
  const [deleteError, setDeleteError] = useState(null);

  function save(changes) {
    const formData = new FormData();
    formData.set('chapterId', chapter.id);
    formData.set('title', changes.title ?? title);
    formData.set('number', changes.number ?? number);
    if (chapter.volume_id) formData.set('volumeId', chapter.volume_id);
    setError(null);
    startTransition(async () => {
      const result = await renameChapter(formData);
      if (result?.error) setError(result.error);
    });
  }

  function confirmAndDelete() {
    const formData = new FormData();
    formData.set('chapterId', chapter.id);
    setDeleteError(null);
    startDelete(async () => {
      const result = await deleteChapter(formData);
      if (result?.error) setDeleteError(result.error);
    });
  }

  if (confirmDelete) {
    return (
      <div style={{ padding: '8px 0', display: 'flex', flexDirection: 'column', gap: 8, background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', marginBottom: 2 }}>
        <div style={{ padding: '0 10px', fontSize: 'var(--fs-2xs)', color: 'var(--text-secondary)', lineHeight: 'var(--lh-snug)' }}>
          Se borra el Cap. {chapter.number} con sus comentarios. No se puede deshacer.
        </div>
        {deleteError && <div style={{ padding: '0 10px', color: 'var(--danger)', fontSize: 'var(--fs-2xs)' }}>{deleteError}</div>}
        <div style={{ display: 'flex', gap: 8, padding: '0 10px' }}>
          <Button variant="secondary" size="sm" type="button" onClick={() => setConfirmDelete(false)}>Cancelar</Button>
          <Button variant="primary" size="sm" type="button" onClick={confirmAndDelete} disabled={deletePending}>
            {deletePending ? 'Borrando…' : 'Sí, borrar'}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div style={{ padding: '5px 0' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <input
          type="number"
          min="1"
          value={number}
          disabled={pending}
          onChange={(e) => setNumber(e.target.value)}
          onBlur={() => { if (number.trim() && number !== String(chapter.number)) save({ number }); }}
          style={{
            width: 46, flexShrink: 0, padding: '8px 4px', textAlign: 'center', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-default)', fontSize: 'var(--fs-sm)', fontWeight: 700,
            color: 'var(--text-primary)', fontFamily: 'var(--font-body)', background: 'var(--surface-card)',
          }}
        />
        <input
          value={title}
          disabled={pending}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => { if (title !== (chapter.title ?? '')) save({ title }); }}
          placeholder="Sin título"
          style={{
            flex: 1, minWidth: 0, padding: '8px 10px', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-default)', fontSize: 'var(--fs-sm)', color: 'var(--text-primary)',
            fontFamily: 'var(--font-body)', background: 'var(--surface-card)',
          }}
        />
        <button
          type="button"
          onClick={() => setConfirmDelete(true)}
          aria-label={`Borrar el Cap. ${chapter.number}`}
          style={{
            flexShrink: 0, width: 32, height: 32, borderRadius: '50%', padding: 0, cursor: 'pointer',
            background: 'var(--surface-card)', border: '1px solid var(--border-default)', color: 'var(--danger)',
            display: 'flex', alignItems: 'center', justifyContent: 'center',
          }}
        >
          <Icon name="trash-2" size={13} />
        </button>
      </div>
      {error && <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-2xs)', marginTop: 4 }}>{error}</div>}
    </div>
  );
}

// El camino entero, vuelto editor — se abre desde el lápiz de la tira del
// libro (ver BookInfoStrip en ChapterPath.jsx), reemplaza TODO lo que
// tenía un lápiz propio antes (un broche por nodo, un modal por capítulo):
// ahora es una sola lista plana, agrupada por volumen igual que "Gestionar
// capítulos", con cada fila ya editable (y borrable).
export function EditableChapterList({ clubBookId, chapters, volumes, nextNumber, onAddChapter }) {
  const groups = groupChaptersByVolume(chapters, volumes);
  return (
    <div style={{ padding: '4px 18px 20px', display: 'flex', flexDirection: 'column' }}>
      {groups.map((group) => (
        <div key={group.volume?.id ?? 'sin-volumen'}>
          {group.volume ? (
            <EditableVolumeHeader volume={group.volume} />
          ) : (
            volumes.length > 0 && (
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: '.06em', textTransform: 'uppercase', color: 'var(--text-tertiary)', margin: '14px 0 6px' }}>
                Sin volumen
              </div>
            )
          )}
          {group.chapters.map((chapter) => (
            <EditableChapterRow key={chapter.id} chapter={chapter} />
          ))}
        </div>
      ))}
      <NewVolumeInline clubBookId={clubBookId} />
      <button
        type="button"
        onClick={onAddChapter}
        style={{
          display: 'flex', alignItems: 'center', gap: 6, background: 'none', border: 'none', padding: '8px 0 0',
          cursor: 'pointer', fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--accent-600)', fontFamily: 'var(--font-body)',
        }}
      >
        <Icon name="plus" size={13} /> Agregar capítulo {nextNumber}
      </button>
    </div>
  );
}

// Los datos del libro, en modo edición — mismos campos de siempre
// (título, autor, portada), ahora como parte del propio modo edición del
// camino en vez de un modal aparte: un solo lápiz que abre TODO
// (libro + capítulos + volúmenes), tal como se pidió.
export function BookInfoEditForm({ book, onDone }) {
  const [title, setTitle] = useState(book.title ?? '');
  const [author, setAuthor] = useState(book.author ?? '');
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);

  function save(changes) {
    const newTitle = (changes.title ?? title).trim();
    const newAuthor = (changes.author ?? author).trim();
    if (!newTitle || !newAuthor) return;
    const formData = new FormData();
    formData.set('bookId', book.id);
    formData.set('title', newTitle);
    formData.set('author', newAuthor);
    setError(null);
    startTransition(async () => {
      const result = await updateClubBookDetails(null, formData);
      if (result?.error) setError(result.error);
    });
  }

  return (
    <div style={{ margin: '10px 18px 4px', padding: 12, background: 'var(--surface-card-alt)', borderRadius: 'var(--radius-md)', display: 'flex', flexDirection: 'column', gap: 10 }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
        <div style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '.04em' }}>
          Editando el libro
        </div>
        <button
          type="button"
          onClick={onDone}
          style={{
            display: 'flex', alignItems: 'center', gap: 4, background: 'var(--accent-500)', color: 'var(--text-on-accent)',
            border: 'none', borderRadius: 'var(--radius-pill)', padding: '5px 12px', fontSize: 11, fontWeight: 700,
            cursor: 'pointer', fontFamily: 'var(--font-body)',
          }}
        >
          <Icon name="check" size={12} color="var(--text-on-accent)" /> Listo
        </button>
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            width: 34, height: 48, borderRadius: 4, flexShrink: 0,
            background: book.cover_url ? `center/cover no-repeat url(${book.cover_url})` : 'var(--accent-500)',
          }}
        />
        <CoverUploader bookId={book.id} hasCover={Boolean(book.cover_url)} tone="light" />
      </div>
      <input
        value={title}
        disabled={pending}
        onChange={(e) => setTitle(e.target.value)}
        onBlur={() => { if (title.trim() && title !== book.title) save({ title }); }}
        placeholder="Título"
        style={{ padding: '9px 11px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-default)', fontSize: 'var(--fs-sm)', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', background: 'var(--surface-card)' }}
      />
      <input
        value={author}
        disabled={pending}
        onChange={(e) => setAuthor(e.target.value)}
        onBlur={() => { if (author.trim() && author !== book.author) save({ author }); }}
        placeholder="Autor"
        style={{ padding: '9px 11px', borderRadius: 'var(--radius-md)', border: '1px solid var(--border-default)', fontSize: 'var(--fs-sm)', color: 'var(--text-primary)', fontFamily: 'var(--font-body)', background: 'var(--surface-card)' }}
      />
      {error && <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-2xs)' }}>{error}</div>}
    </div>
  );
}
