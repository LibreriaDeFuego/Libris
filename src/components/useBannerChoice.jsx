import { useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { useBannerSwipe } from '@/components/useBannerSwipe';
import { BANNER_MODELS, MEDALS, MOUNTS, medalOf, mountOf } from '@/lib/clubBanners';
import { PROFILE_COLORS } from '@/lib/profileColors';

const after = (list, id, step) => list[(list.findIndex((item) => item.id === id) + step + list.length) % list.length].id;
const nameOf = (list, id) => list.find((item) => item.id === id).name;

function Chooser({ label, value, icons, onStep }) {
  return (
    <div className="nc-chooser" role="group" aria-label={label === 'Modelo' || label === 'Color' ? `${label} del banderín` : label}>
      <button type="button" onClick={() => onStep(-1)} aria-label={`${label} anterior`}><Icon name={icons[0]} size={20} /></button>
      <span aria-live="polite"><small>{label}</small>{value}</span>
      <button type="button" onClick={() => onStep(1)} aria-label={`${label} siguiente`}><Icon name={icons[1]} size={20} /></button>
    </div>
  );
}

// Elegir el modelo y el color de un banderín, al crear el club y al decorarlo:
// `swipe` va en lo que se desliza (a los lados el modelo; hacia arriba o
// abajo, desde [data-swipe-y], el color), `dots` dice en qué color va y
// `choosers` son la explicación y los botones que hacen lo mismo. Con
// `withMedal` y `withMount` también se eligen la medalla y cómo va puesto el
// libro; mientras nadie los toque son null y van los que trae el modelo.
export function useBannerChoice(initial, { withMedal = false, withMount = false } = {}) {
  const [model, setModel] = useState(initial.model);
  const [color, setColor] = useState(initial.color);
  const [medal, setMedal] = useState(initial.medal ?? null);
  const [mount, setMount] = useState(initial.mount ?? null);
  const shownMedal = medalOf({ model, medal });
  const shownMount = mountOf({ model, mount });
  const stepModel = (step) => setModel((current) => after(BANNER_MODELS, current, step));
  const stepColor = (step) => setColor((current) => after(PROFILE_COLORS, current, step));
  const swipe = useBannerSwipe({ onSwipeX: stepModel, onSwipeY: stepColor });

  return {
    model,
    color,
    medal,
    mount,
    swipe,
    dots: <span className="nc-dots" aria-hidden="true">{PROFILE_COLORS.map((c) => <i key={c.id} className={c.id === color ? 'is-on' : undefined} />)}</span>,
    choosers: (
      <>
        <p className="nc-hint">Desliza el banderín: a los lados cambia el modelo; arriba o abajo, el color.</p>
        <div className={`nc-choosers${withMedal || withMount ? ' is-many' : ''}`}>
          <Chooser label="Modelo" value={nameOf(BANNER_MODELS, model)} icons={['chevron-left', 'chevron-right']} onStep={stepModel} />
          <Chooser label="Color" value={nameOf(PROFILE_COLORS, color)} icons={['chevron-up', 'chevron-down']} onStep={stepColor} />
          {withMedal && <Chooser label="Medalla" value={shownMedal.name} icons={['chevron-left', 'chevron-right']} onStep={(step) => setMedal(after(MEDALS, shownMedal.id, step))} />}
          {withMount && <Chooser label="Libro" value={shownMount.name} icons={['chevron-left', 'chevron-right']} onStep={(step) => setMount(after(MOUNTS, shownMount.id, step))} />}
        </div>
      </>
    ),
  };
}
