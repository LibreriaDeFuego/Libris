'use client';

import { startTransition, useActionState, useEffect, useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, Cloth, hemStyle } from '@/components/ClubBanner';
import { CoverCropModal } from '@/components/CoverCropModal';
import { VISIBILITY_OPTIONS } from '@/components/VisibilityOption';
import { useBannerSwipe } from '@/components/useBannerSwipe';
import { createClub } from '@/app/actions/clubs';
import { BANNER_MODELS } from '@/lib/clubBanners';
import { PROFILE_COLORS } from '@/lib/profileColors';

const MAX_CHAPTERS = 300;
const after = (list, id, step) => list[(list.findIndex((item) => item.id === id) + step + list.length) % list.length].id;
const nameOf = (list, id) => list.find((item) => item.id === id).name;

// Un campo de una sola idea que baja de línea en vez de esconder lo escrito.
function Field({ label, value, onChange, placeholder }) {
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
function CoverSlot({ url, onPick, onRemove }) {
  return (
    <div className="nc-cover">
      <label className={url ? 'bn-cover' : 'nc-nocover'}>
        {url
          // eslint-disable-next-line @next/next/no-img-element -- vista previa de un archivo del teléfono.
          ? <img src={url} alt="Portada elegida" />
          : <><Icon name="image-plus" size={26} /><span>Foto de la portada</span><small>Opcional</small></>}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          aria-label={url ? 'Cambiar la foto de la portada' : 'Subir la foto de la portada'}
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = '';
            if (file) onPick(file);
          }}
        />
      </label>
      {url && <button type="button" onClick={onRemove}>Quitar foto</button>}
    </div>
  );
}

function Chooser({ label, value, icons, onStep, children }) {
  return (
    <div className="nc-chooser" role="group" aria-label={`${label} del banderín`}>
      <button type="button" onClick={() => onStep(-1)} aria-label={`${label} anterior`}><Icon name={icons[0]} size={20} /></button>
      <span aria-live="polite"><small>{label}</small>{value}</span>
      <button type="button" onClick={() => onStep(1)} aria-label={`${label} siguiente`}><Icon name={icons[1]} size={20} /></button>
      {children}
    </div>
  );
}

// "Crear club": el formulario es el banderín mismo. Se desliza a los lados
// para cambiar el modelo y, desde la mitad de arriba, hacia arriba o abajo
// para el color; los botones de abajo hacen lo mismo.
export function NewClubForm() {
  const [state, create, pending] = useActionState(createClub, { error: null });
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [chapters, setChapters] = useState('12');
  const [visibility, setVisibility] = useState('publico');
  const [model, setModel] = useState(BANNER_MODELS[0].id);
  const [color, setColor] = useState('verde');
  const [picked, setPicked] = useState(null);
  const [cover, setCover] = useState(null); // { blob, url }

  useEffect(() => () => { if (cover) URL.revokeObjectURL(cover.url); }, [cover]);

  const stepModel = (step) => setModel((current) => after(BANNER_MODELS, current, step));
  const stepColor = (step) => setColor((current) => after(PROFILE_COLORS, current, step));
  const swipe = useBannerSwipe({ onSwipeX: stepModel, onSwipeY: stepColor });

  const count = Math.min(Math.max(parseInt(chapters, 10) || 1, 1), MAX_CHAPTERS);

  // Con onSubmit y no con `action`: React vacía el formulario al terminar, y
  // si algo falla no hay que escribir todo de nuevo.
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    Object.entries({ clubName: name, bookTitle: title, bookAuthor: author, chapterCount: String(count), visibility, bannerModel: model, bannerColor: color })
      .forEach(([key, value]) => data.set(key, value));
    if (cover) data.set('cover', cover.blob, 'portada.jpg');
    startTransition(() => create(data));
  }

  return (
    <form className="nc-form" onSubmit={submit}>
      <BannerRow>
        <div className="bn is-big nc-banner" data-pf={color} data-model={model} style={hemStyle(model, false)} {...swipe}>
          <Cloth model={model} />
          <div className="nc-in">
            <div data-swipe-y>
              <div className="bn-name">
                <Field label="Nombre del club" value={name} onChange={setName} placeholder="Letras en Vela" />
                {model === 'bordado' && <span className="bn-band" />}
              </div>
              <div className="nc-book">
                <CoverSlot url={cover?.url} onPick={setPicked} onRemove={() => setCover(null)} />
                <div>
                  <Field label="Primer libro" value={title} onChange={setTitle} placeholder="Rayuela" />
                  <Field label="Autor" value={author} onChange={setAuthor} placeholder="Julio Cortázar" />
                </div>
              </div>
              <span className="nc-dots" aria-hidden="true">{PROFILE_COLORS.map((c) => <i key={c.id} className={c.id === color ? 'is-on' : undefined} />)}</span>
            </div>

            <div className="nc-chapters">
              <label htmlFor="nc-chapters">Capítulos<small>Después puedes agregar más</small></label>
              <button type="button" aria-label="Un capítulo menos" disabled={count <= 1} onClick={() => setChapters(String(count - 1))}><Icon name="minus" size={20} /></button>
              <input id="nc-chapters" type="number" inputMode="numeric" min={1} max={MAX_CHAPTERS} required value={chapters} onChange={(event) => setChapters(event.target.value)} />
              <button type="button" aria-label="Un capítulo más" disabled={count >= MAX_CHAPTERS} onClick={() => setChapters(String(count + 1))}><Icon name="plus" size={20} /></button>
            </div>

            <fieldset className="nc-doors">
              <legend>Quién ve este club</legend>
              <div>
                {VISIBILITY_OPTIONS.map((option) => (
                  <label key={option.value}>
                    <input type="radio" name="visibility" value={option.value} checked={visibility === option.value} onChange={() => setVisibility(option.value)} />
                    <Icon name={option.icon} size={20} />
                    <span>{option.title}</span>
                  </label>
                ))}
              </div>
              <p>{VISIBILITY_OPTIONS.find((option) => option.value === visibility).short} Los comentarios y el progreso son siempre privados.</p>
            </fieldset>
          </div>
        </div>
      </BannerRow>

      <p className="nc-hint">Desliza el banderín: a los lados cambia el modelo; arriba o abajo, el color.</p>
      <div className="nc-choosers">
        <Chooser label="Modelo" value={nameOf(BANNER_MODELS, model)} icons={['chevron-left', 'chevron-right']} onStep={stepModel} />
        <Chooser label="Color" value={nameOf(PROFILE_COLORS, color)} icons={['chevron-up', 'chevron-down']} onStep={stepColor} />
      </div>

      {state?.error && <p className="nc-error" role="alert">{state.error}</p>}
      <button type="submit" className="nc-submit" disabled={pending}>{pending ? 'Creando…' : 'Crear club'}</button>

      {picked && (
        <CoverCropModal
          file={picked}
          onConfirm={(blob) => { setCover({ blob, url: URL.createObjectURL(blob) }); setPicked(null); }}
          onCancel={() => setPicked(null)}
        />
      )}
    </form>
  );
}
