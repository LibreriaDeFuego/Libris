'use client';

import { startTransition, useActionState, useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, Cloth, hemStyle } from '@/components/ClubBanner';
import { ChapterCount, CoverPicker, Field, chapterCount, useCover } from '@/components/BannerFields';
import { VISIBILITY_OPTIONS } from '@/components/VisibilityOption';
import { useBannerSwipe } from '@/components/useBannerSwipe';
import { createClub } from '@/app/actions/clubs';
import { BANNER_MODELS } from '@/lib/clubBanners';
import { PROFILE_COLORS } from '@/lib/profileColors';

const after = (list, id, step) => list[(list.findIndex((item) => item.id === id) + step + list.length) % list.length].id;
const nameOf = (list, id) => list.find((item) => item.id === id).name;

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
  const cover = useCover();

  const stepModel = (step) => setModel((current) => after(BANNER_MODELS, current, step));
  const stepColor = (step) => setColor((current) => after(PROFILE_COLORS, current, step));
  const swipe = useBannerSwipe({ onSwipeX: stepModel, onSwipeY: stepColor });

  // Con onSubmit y no con `action`: React vacía el formulario al terminar, y
  // si algo falla no hay que escribir todo de nuevo.
  function submit(event) {
    event.preventDefault();
    if (pending) return;
    const data = new FormData();
    Object.entries({ clubName: name, bookTitle: title, bookAuthor: author, chapterCount: String(chapterCount(chapters)), visibility, bannerModel: model, bannerColor: color })
      .forEach(([key, value]) => data.set(key, value));
    if (cover.blob) data.set('cover', cover.blob, 'portada.jpg');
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
                <CoverPicker cover={cover} />
                <div>
                  <Field label="Primer libro" value={title} onChange={setTitle} placeholder="Rayuela" />
                  <Field label="Autor" value={author} onChange={setAuthor} placeholder="Julio Cortázar" />
                </div>
              </div>
              <span className="nc-dots" aria-hidden="true">{PROFILE_COLORS.map((c) => <i key={c.id} className={c.id === color ? 'is-on' : undefined} />)}</span>
            </div>

            <ChapterCount value={chapters} onChange={setChapters} />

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

      {cover.cropper}
    </form>
  );
}
