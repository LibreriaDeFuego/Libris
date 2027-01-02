'use client';

import { useEffect, useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { CoverCropModal } from '@/components/CoverCropModal';

// Lo que comparten los formularios escritos sobre un banderín: "Crear club"
// (NewClubForm.jsx) y "Empezar un libro nuevo" (NewBookScreen.jsx). Los
// estilos están en newClub.css.

const MAX_CHAPTERS = 300;
export const chapterCount = (text) => Math.min(Math.max(parseInt(text, 10) || 1, 1), MAX_CHAPTERS);

// Un campo de una sola idea que baja de línea en vez de esconder lo escrito.
export function Field({ label, value, onChange, placeholder }) {
  return (
    <label className="nc-field">
      <span>{label}</span>
      <span className="nc-grow" data-value={value || placeholder}>
        <textarea
          rows={1}
          value={value}
          placeholder={placeholder}
          required
          enterKeyHint="next"
          onKeyDown={(event) => { if (event.key === 'Enter') event.preventDefault(); }}
          onChange={(event) => onChange(event.target.value.replace(/\s*\n\s*/g, ' '))}
        />
      </span>
    </label>
  );
}

// La foto de la portada, opcional: se recorta acá y viaja con el formulario.
export function CoverPicker({ cover: { url, pick, remove } }) {
  return (
    <div className="nc-cover">
      <label className={url ? 'bn-cover' : 'nc-nocover'}>
        {url
          // eslint-disable-next-line @next/next/no-img-element -- vista previa de un archivo del teléfono.
          ? <><img src={url} alt="Portada elegida" /><span className="nc-camera" aria-hidden="true"><Icon name="camera" size={20} /></span></>
          : <><Icon name="image-plus" size={26} /><span>Foto de la portada</span><small>Opcional</small></>}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={url ? 'Cambiar la foto de la portada' : 'Subir la foto de la portada'}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) pick(file);
          }}
        />
      </label>
      {url && <button type="button" onClick={remove}>Quitar foto</button>}
    </div>
  );
}

// La foto elegida ya recortada (`blob` y `url`) y la ventana para recortarla
// (`cropper`), que va fuera del banderín para que sus gestos no la tomen.
export function useCover() {
  const [picked, setPicked] = useState(null);
  const [cover, setCover] = useState(null);

  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.url); }, [cover]);

  return {
    blob: cover?.blob,
    url: cover?.url,
    pick: setPicked,
    remove: () => setCover(null),
    cropper: picked && (
      <CoverCropModal
        file={picked}
        onConfirm={(blob) => { setCover({ blob, url: URL.createObjectURL(blob) }); setPicked(null); }}
        onCancel={() => setPicked(null)}
      />
    ),
  };
}

export function ChapterCount({ value, onChange }) {
  const count = chapterCount(value);
  return (
    <div className="nc-chapters">
      <label htmlFor="nc-chapters">Capítulos<small>Después puedes agregar más</small></label>
      <button type="button" aria-label="Un capítulo menos" disabled={count <= 1} onClick={() => onChange(String(count - 1))}><Icon name="minus" size={20} /></button>
      <input id="nc-chapters" type="number" inputMode="numeric" min={1} max={MAX_CHAPTERS} required value={value} onChange={(event) => onChange(event.target.value)} />
      <button type="button" aria-label="Un capítulo más" disabled={count >= MAX_CHAPTERS} onClick={() => onChange(String(count + 1))}><Icon name="plus" size={20} /></button>
    </div>
  );
}
