'use client';

import { useEffect, useState, useTransition } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, ClubBanner } from '@/components/ClubBanner';
import { useBannerChoice } from '@/components/useBannerChoice';
import { saveClubBanner } from '@/app/actions/clubs';
import '@/components/newClub.css';

// "Decorar", desde "Mis clubes de lectura": quien administra cambia el modelo,
// el color, la medalla y el montaje del libro de su banderín (migraciones 077,
// 079 y 080) con los gestos de "Crear club".
// Nada se guarda hasta tocar el botón; `onClose` vuelve a la lista.
export function BannerEditor({ club, canChooseMedal, canChooseMount, currentUserId, onClose }) {
  // Sin libro no hay ni medalla ni montaje que mostrar.
  const { model, color, medal, mount, swipe, dots, choosers } = useBannerChoice(club.banner, { withMedal: canChooseMedal && Boolean(club.book), withMount: canChooseMount && Boolean(club.book) });
  const [error, setError] = useState(null);
  const [saved, setSaved] = useState(false);
  const [pending, startTransition] = useTransition();

  // Cerrar recién cuando la lista ya trae lo guardado: si no, el banderín
  // anterior alcanza a verse un momento.
  useEffect(() => {
    if (saved && !pending) onClose();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- una sola vez
  }, [saved, pending]);

  function save() {
    setError(null);
    startTransition(async () => {
      const result = await saveClubBanner({ clubId: club.id, model, color, ...(canChooseMedal && { medal }), ...(canChooseMount && { mount }) });
      if (result?.error) setError(result.error);
      else setSaved(true);
    });
  }

  return (
    <div className="nc be">
      <header className="nc-head">
        <button type="button" aria-label="Volver sin guardar" onClick={onClose}><Icon name="arrow-left" size={20} /></button>
        <div>
          <h1>Decorar</h1>
          <p>Lo verán todos.</p>
        </div>
        {/* Arriba, para que se vea sin bajar la pantalla. */}
        <button type="button" className="be-save" onClick={save} disabled={pending || saved}>{pending || saved ? 'Guardando…' : 'Guardar'}</button>
      </header>
      {error && <p className="nc-error" role="alert">{error}</p>}

      <div className="nc-form">
        <BannerRow>
          <div className="nc-banner be-banner" {...swipe}>
            <div inert><ClubBanner club={{ ...club, banner: { model, color, medal, mount } }} size="big" currentUserId={currentUserId} /></div>
            <div className="be-touch" data-swipe-y>{dots}</div>
          </div>
        </BannerRow>

        {choosers}
      </div>
    </div>
  );
}
