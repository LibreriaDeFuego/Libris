'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { joinClub } from '@/app/actions/clubs';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, Cloth, hemStyle } from '@/components/ClubBanner';
import { NewClubForm } from '@/components/NewClubForm';
import '@/components/profileColors.css';
import '@/components/clubBanner.css';
import '@/components/newClub.css';

const MODES = ['Crear club', 'Unirme a un club'];

function JoinForm() {
  const [state, action, pending] = useActionState(joinClub, { error: null });
  const [link, setLink] = useState('');
  return (
    <form className="nc-form" action={action}>
      <BannerRow>
        <div className="bn is-big" data-pf="verde" data-model="clasico" style={hemStyle('clasico', false)}>
          <Cloth model="clasico" />
          <div className="nc-in nc-join">
            <label htmlFor="nc-link">Link de invitación</label>
            <input id="nc-link" name="clubId" value={link} onChange={(event) => setLink(event.target.value)} placeholder="Pega el link" autoComplete="off" autoCapitalize="none" required />
            <p>Te lo comparte alguien que ya esté en el club.</p>
          </div>
        </div>
      </BannerRow>
      {state?.error && <p className="nc-error" role="alert">{state.error}</p>}
      <button type="submit" className="nc-submit" disabled={pending}>{pending ? 'Uniéndote…' : 'Unirme'}</button>
    </form>
  );
}

export function OnboardingScreen({ showBack = false, initialMode = 'Crear club' }) {
  const [mode, setMode] = useState(initialMode);
  const router = useRouter();

  return (
    <div className="nc">
      <header className="nc-head">
        {showBack && <button type="button" aria-label="Volver" onClick={() => router.push('/')}><Icon name="arrow-left" size={20} /></button>}
        <div>
          <h1>{showBack ? 'Nuevo club' : 'Todavía no estás en ningún club'}</h1>
          {!showBack && <p>Crea uno nuevo o únete con el link que te compartieron.</p>}
        </div>
      </header>

      <div className="nc-tabs" role="tablist">
        {MODES.map((item) => <button key={item} type="button" role="tab" aria-selected={mode === item} onClick={() => setMode(item)}>{item}</button>)}
      </div>

      {/* Quedan las dos montadas: cambiar de pestaña no borra lo escrito. */}
      <div hidden={mode !== MODES[0]}><NewClubForm /></div>
      <div hidden={mode !== MODES[1]}><JoinForm /></div>
    </div>
  );
}
