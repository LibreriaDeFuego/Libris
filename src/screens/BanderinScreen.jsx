'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, ClubBanner, MiniBanner } from '@/components/ClubBanner';
import { saveClubBanner } from '@/app/actions/clubs';
import { BANNER_MODELS } from '@/lib/clubBanners';
import { PROFILE_COLORS } from '@/lib/profileColors';
import '@/components/decorarPage.css';

// "Banderín del club" (migración 077): quien administra elige el modelo y el
// color, con el banderín de verdad como vista previa.
export function BanderinScreen({ club }) {
  const router = useRouter();
  const [model, setModel] = useState(club.banner.model);
  const [color, setColor] = useState(club.banner.color);
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Volver recién cuando terminó de actualizarse lo guardado: si se hace
  // dentro de la transición, esta pantalla queda repetida en el historial.
  useEffect(() => {
    if (saved && !pending) router.back();
  }, [saved, pending, router]);

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await saveClubBanner({ clubId: club.id, model, color });
      if (result?.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <div className="ld bs">
      <div className="bs-head">
        <IconButton aria-label="Volver" onClick={() => router.back()}>
          <Icon name="arrow-left" size={20} />
        </IconButton>
        <div>
          <h1>Banderín del club</h1>
          <p>Lo verán todos los integrantes.</p>
        </div>
      </div>

      <div className="bs-preview" inert>
        <div className="bn-wall">
          <BannerRow><ClubBanner club={{ ...club, banner: { model, color } }} size="big" /></BannerRow>
        </div>
      </div>

      <div className="ld-options">
        <fieldset>
          <legend>Color</legend>
          <div className="ld-colors">
            {PROFILE_COLORS.map((item) => (
              <label key={item.id} className="ld-option">
                <input type="radio" name="color" value={item.id} checked={color === item.id} onChange={() => setColor(item.id)} aria-label={item.name} />
                <span className="ld-dot" data-pf={item.id} />
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset>
          <legend>Modelo</legend>
          <div className="ld-grid">
            {BANNER_MODELS.map((item) => (
              <label key={item.id} className="ld-option">
                <input type="radio" name="model" value={item.id} checked={model === item.id} onChange={() => setModel(item.id)} aria-label={`${item.name}, ${item.detail.toLowerCase()}`} />
                <span className="bs-tile"><MiniBanner model={item.id} color={color} /></span>
                <span className="ld-name">{item.name}</span>
                <span className="bs-detail">{item.detail}</span>
              </label>
            ))}
          </div>
        </fieldset>

        {error && <p className="ld-error" role="alert">{error}</p>}
        <button type="button" className="bs-save" onClick={save} disabled={pending || saved}>{pending || saved ? 'Guardando…' : 'Guardar banderín'}</button>
      </div>
    </div>
  );
}
