'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BookCover, Shelf } from '@/components/LibraryShelf';
import { Ornament } from '@/components/libraryOrnaments';
import { saveLibraryDecor } from '@/app/actions/library';
import { groupBooks } from '@/lib/bookDates';
import { ORNAMENTS, PAPERS, SHELVES } from '@/lib/libraryDecor';
import { PROFILE_COLORS } from '@/lib/profileColors';
import '@/components/profileColors.css';
import '@/components/libraryPage.css';
import '@/components/decorarPage.css';

// Una opción: el input de verdad va escondido y la muestra hace de botón.
function Option({ type = 'radio', group, item, checked, onChange, hideName, children }) {
  return (
    <label className="ld-option">
      <input type={type} name={group} value={item.id} checked={checked} onChange={onChange} aria-label={item.name} />
      {children}
      {!hideName && <span className="ld-name">{item.name}</span>}
    </label>
  );
}

// "Decorar mi biblioteca" (migración 076): el papel, la repisa y los dos
// adornos de la propia biblioteca, con la vista previa siempre a la vista.
// El color es el del Perfil: cambiarlo acá lo cambia allá.
export function DecorarScreen({ profile, booksRead }) {
  const router = useRouter();
  const [color, setColor] = useState(profile.color);
  const [paper, setPaper] = useState(profile.decor.paper);
  const [shelf, setShelf] = useState(profile.decor.shelf);
  const [ornaments, setOrnaments] = useState(profile.decor.ornaments);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();
  const [label, books] = groupBooks(booksRead)[0] ?? [];

  // Volver recién cuando terminó de actualizarse lo guardado: si se hace
  // dentro de la transición, esta pantalla queda repetida en el historial.
  useEffect(() => {
    if (saved && !pending) router.back();
  }, [saved, pending, router]);

  // Siempre son dos: el nuevo reemplaza al que lleva más tiempo elegido.
  function pickOrnament(id) {
    if (!ornaments.includes(id)) setOrnaments([ornaments[1], id]);
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await saveLibraryDecor({ paper, shelf, ornaments, color: color === profile.color ? null : color });
      if (result?.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <div className="ld" data-pf={color}>
      <div className="ld-preview">
        <div className="lb" data-pf={color} data-paper={paper} data-shelf={shelf}>
          <div className="lb-wall" />
          <div className="ld-head lb-back">
            <IconButton aria-label="Volver" onClick={() => router.back()}>
              <Icon name="arrow-left" size={20} />
            </IconButton>
            <h1>Decorar mi biblioteca</h1>
          </div>
          <div className="lb-group">
            <Shelf label={label}>
              {books && <div className="lb-stand"><div className="lb-cover"><BookCover book={books[0]} /></div></div>}
              <div className={`lb-decor${books ? '' : ' is-alone'}`} style={books && { gridColumn: '2 / -1' }}>
                <Ornament id={ornaments[0]} />
                <Ornament id={ornaments[1]} />
              </div>
            </Shelf>
          </div>
        </div>
      </div>

      <div className="ld-options">
        {profile.canChooseColor && (
          <fieldset>
            <legend>Color <small>El mismo de tu Perfil</small></legend>
            <div className="ld-colors">
              {PROFILE_COLORS.map((item) => (
                <Option key={item.id} group="color" item={item} checked={color === item.id} onChange={() => setColor(item.id)} hideName>
                  <span className="ld-dot" data-pf={item.id} />
                </Option>
              ))}
            </div>
          </fieldset>
        )}

        <fieldset>
          <legend>Papel tapiz</legend>
          <div className="ld-grid">
            {PAPERS.map((item) => (
              <Option key={item.id} group="paper" item={item} checked={paper === item.id} onChange={() => setPaper(item.id)}>
                <span className="lb ld-tile" data-pf={color} data-paper={item.id}><span className="lb-wall" /></span>
              </Option>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Adornos <small>Elige dos</small></legend>
          <div className="ld-grid">
            {ORNAMENTS.map((item) => (
              <Option key={item.id} type="checkbox" group="ornaments" item={item} checked={ornaments.includes(item.id)} onChange={() => pickOrnament(item.id)}>
                <span className="lb ld-tile is-ornament" data-pf={color}><Ornament id={item.id} /></span>
              </Option>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Repisas</legend>
          <div className="ld-grid is-two">
            {SHELVES.map((item) => (
              <Option key={item.id} group="shelf" item={item} checked={shelf === item.id} onChange={() => setShelf(item.id)}>
                <span className="lb ld-tile is-shelf" data-pf={color} data-shelf={item.id}><Shelf /></span>
              </Option>
            ))}
          </div>
        </fieldset>

        {error && <p className="ld-error" role="alert">{error}</p>}
        <div className="ld-actions">
          <button type="button" onClick={() => router.back()} disabled={pending}>Cancelar</button>
          <button type="button" className="is-main" onClick={save} disabled={pending || saved}>{pending || saved ? 'Guardando…' : 'Guardar'}</button>
        </div>
      </div>
    </div>
  );
}
