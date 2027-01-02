'use client';

import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { AddPersonalBookForm } from '@/components/AddPersonalBookForm';
import { EditPersonalBookForm } from '@/components/EditPersonalBookForm';
import { EditClubBookDatesForm } from '@/components/EditClubBookDatesForm';
import { BookCover, Shelf } from '@/components/LibraryShelf';
import { Lamp, Ornament } from '@/components/libraryOrnaments';
import { deletePersonalBook } from '@/app/actions/library';
import { formatDateRange, groupBooks } from '@/lib/bookDates';
import '@/components/profileColors.css';
import '@/components/libraryPage.css';

const FILTERS = [
  { id: 'all', label: 'Todos' },
  { id: 'club', label: 'De mis clubes' },
  { id: 'personal', label: 'Agregados por mí' },
];

const BOOKS_PER_ROW = 3;
const toRows = (books) => Array.from({ length: Math.ceil(books.length / BOOKS_PER_ROW) }, (_, i) => books.slice(i * BOOKS_PER_ROW, (i + 1) * BOOKS_PER_ROW));

// En la propia biblioteca, tocar un libro abre el editor de fechas
// (migración 047/048) — de título/autor también si es un agregado a mano;
// si es de un club, solo las fechas. Quitar solo existe para lo agregado a
// mano — una reseña de club se administra desde el club.
function Book({ book, isOwn, onDelete, onEdit }) {
  const dateLabel = formatDateRange(book.started_at, book.finished_at);

  return (
    <div className="lb-book">
      {isOwn && <button type="button" className="lb-edit" aria-label={`Editar "${book.title}"`} onClick={onEdit} />}
      <div className="lb-stand">
        <div className="lb-cover">
          <BookCover book={book} />
          {isOwn && book.source === 'personal' && (
            <button type="button" className="lb-remove" aria-label={`Quitar "${book.title}" de mi biblioteca`} onClick={onDelete}>
              <span><Icon name="x" size={14} color="#fff" /></span>
            </button>
          )}
        </div>
      </div>
      <div className="lb-info">
        <span className="lb-name">{book.title}</span>
        {book.author && <span>{book.author}</span>}
        {dateLabel && <span className="lb-date">{dateLabel}</span>}
      </div>
    </div>
  );
}

// "Mi biblioteca" (o la de otra persona, sin el botón de agregar) — se
// llega tocando la foto, los libros o el número "Libros" del Perfil. Junta
// los libros de reseña final de un club con los agregados a mano
// (profile_books_read, migración 046, campo "source") en un librero con el
// color del Perfil de su dueño; de ahí se pasa al Recuento del año. Los
// huecos de la última repisa de cada año se llenan con adornos.
export function BibliotecaScreen({ profile, isOwn, booksRead }) {
  const router = useRouter();
  const [filter, setFilter] = useState('all');
  const [editingBook, setEditingBook] = useState(null);
  const [, startTransition] = useTransition();

  const visible = filter === 'all' ? booksRead : booksRead.filter((b) => b.source === filter);
  const recuentoHref = isOwn ? '/perfil/biblioteca/recuento' : `/perfil/${profile.id}/biblioteca/recuento`;

  function handleDelete(book) {
    if (!window.confirm(`¿Quitar "${book.title}" de tu biblioteca?`)) return;
    startTransition(async () => {
      await deletePersonalBook(book.book_id);
      router.refresh();
    });
  }

  const groups = groupBooks(visible);
  // El primer adorno aparece una sola vez, en la primera repisa con lugar
  // para los dos; el segundo, en todas las que tengan espacio. Si alguien los
  // eligió y no caben juntos en ninguna, se suma una repisa al final.
  const { paper, shelf, ornaments: [first, second], choseOrnaments, canDecorate } = profile.decor;
  const firstLabel = groups.find(([, books]) => books.length % BOOKS_PER_ROW === 1)?.[0];
  const both = <Shelf><div className="lb-decor is-alone"><Ornament id={first} /><Ornament id={second} /></div></Shelf>;

  return (
    <div className="lb" data-pf={profile.color} data-paper={paper} data-shelf={shelf}>
      <div className="lb-wall" />
      <div className="lb-top">
        <Lamp />
        <div className="lb-back">
          <IconButton aria-label="Volver" onClick={() => router.back()}>
            <Icon name="arrow-left" size={20} />
          </IconButton>
          {isOwn && canDecorate && <Link href="/perfil/biblioteca/decorar" className="lb-pill">Decorar</Link>}
        </div>
        <h1 className={`lb-title${isOwn ? '' : ' is-long'}`}>{isOwn ? 'Mi biblioteca' : `Biblioteca de ${profile.display_name}`}</h1>
        <p className="lb-count">{booksRead.length} {booksRead.length === 1 ? 'libro' : 'libros'}</p>

        {isOwn && <div className="lb-add"><AddPersonalBookForm /></div>}

        {booksRead.length > 0 && (
          <>
            <div className="lb-filters no-scrollbar" role="group" aria-label="Filtrar libros">
              {FILTERS.map((f) => (
                <button key={f.id} type="button" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
              ))}
            </div>
            <Link href={recuentoHref} className="lb-recap">
              Recuento del año
              <Icon name="chevron-right" size={18} />
            </Link>
          </>
        )}
      </div>

      {groups.length === 0 && (
        <div className="lb-group">
          {both}
          <p className="lb-empty">{isOwn ? 'Todavía no tienes libros acá.' : 'Todavía no tiene libros acá.'}</p>
        </div>
      )}
      {groups.map(([label, books]) => (
        <section key={label} className="lb-group">
          {toRows(books).map((row, i) => (
            <Shelf key={row[0].book_id} label={i === 0 && label}>
              {row.map((book) => (
                <Book key={book.book_id} book={book} isOwn={isOwn} onDelete={() => handleDelete(book)} onEdit={() => setEditingBook(book)} />
              ))}
              {row.length < BOOKS_PER_ROW && (
                <div className="lb-decor" style={{ gridColumn: `${row.length + 1} / -1` }}>
                  {row.length === 1 && label === firstLabel && <Ornament id={first} />}
                  <Ornament id={second} />
                </div>
              )}
            </Shelf>
          ))}
        </section>
      ))}

      {groups.length > 0 && choseOrnaments && !firstLabel && <div className="lb-group">{both}</div>}

      {editingBook && editingBook.source === 'personal' && (
        <EditPersonalBookForm book={editingBook} onClose={() => setEditingBook(null)} />
      )}
      {editingBook && editingBook.source === 'club' && (
        <EditClubBookDatesForm book={editingBook} onClose={() => setEditingBook(null)} />
      )}
    </div>
  );
}
