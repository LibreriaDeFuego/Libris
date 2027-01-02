'use client';

import { startTransition, useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, Cloth, hemStyle } from '@/components/ClubBanner';
import { BookCover } from '@/components/LibraryShelf';
import { ChapterCount, CoverPicker, Field, chapterCount, useCover } from '@/components/BannerFields';
import { startNewClubBook } from '@/app/actions/clubs';
import '@/components/profileColors.css';
import '@/components/clubBanner.css';
import '@/components/newClub.css';

// "Empezar un libro nuevo": los datos se escriben sobre el banderín del club,
// con el modelo y el color que ya tiene (se cambian con "Decorar" en Mis clubes, no acá).
// El libro nuevo pasa a ser el principal; el de antes sigue abierto en "Otros
// libros del club". Al terminar, la Server Action lleva a Tu camino.
export function NewBookScreen({ club, currentBook }) {
  const router = useRouter();
  const [state, start, pending] = useActionState(startNewClubBook, { error: null });
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [chapters, setChapters] = useState('12');
  const cover = useCover();
  const { model, color } = club.banner;

  // onSubmit y no `action`: ver NewClubForm.
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    Object.entries({ clubId: club.id, bookTitle: title, bookAuthor: author, chapterCount: String(chapterCount(chapters)) })
      .forEach(([key, value]) => data.set(key, value));
    if (cover.blob) data.set('cover', cover.blob, 'portada.jpg');
    startTransition(() => start(data));
  }

  return (
    <div className="nc">
      <header className="nc-head">
        <button type="button" aria-label="Volver" onClick={() => router.back()}><Icon name="arrow-left" size={20} /></button>
        <h1>Empezar un libro nuevo</h1>
      </header>

      <form className="nc-form" onSubmit={submit}>
        <BannerRow>
          <div className="bn is-big" data-pf={color} data-model={model} style={hemStyle(model)}>
            <Cloth model={model} />
            <div className="nc-in is-book">
              <h2 className="bn-name"><span>{club.name}</span>{model === 'bordado' && <span className="bn-band" />}</h2>
              <div className="nc-book">
                <CoverPicker cover={cover} />
                <div>
                  <Field label="Libro nuevo" value={title} onChange={setTitle} placeholder="Rayuela" />
                  <Field label="Autor" value={author} onChange={setAuthor} placeholder="Julio Cortázar" />
                </div>
              </div>
              <ChapterCount value={chapters} onChange={setChapters} />
            </div>
          </div>
        </BannerRow>

        {currentBook && (
          <div className="nc-current">
            <div className="nc-thumb" data-pf={color}><BookCover book={currentBook} /></div>
            <p><b>{currentBook.title}</b>Sigue abierto en “Otros libros del club”.</p>
          </div>
        )}

        {state?.error && <p className="nc-error" role="alert">{state.error}</p>}
        <button type="submit" className="nc-submit" disabled={pending}>{pending ? 'Empezando…' : 'Empezar este libro'}</button>

        {cover.cropper}
      </form>
    </div>
  );
}
