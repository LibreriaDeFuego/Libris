'use client';

import { useRouter, useSearchParams } from 'next/navigation';
import { useRef, useState, useSyncExternalStore } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { AddClubSheet } from '@/components/AddClubSheet';
import { BannerEditor } from '@/components/BannerEditor';
import { BannerRow, ClubBanner } from '@/components/ClubBanner';
import { ClubMenu } from '@/components/ClubMenu';
import { ClubCarousel } from '@/components/ClubCarousel';

const HINT_KEY = 'libris_aviso_decorar';

// `canChooseBanner`: sin la migración 077 no hay dónde guardar lo elegido
// (`canChooseMedal`, la 079; `canChooseMount`, la 080).
export function MisClubesScreen({ clubs, currentUserId, canChooseBanner, canChooseMedal, canChooseMount }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const [active, setActive] = useState(0);
  const router = useRouter();

  // Decorar va en la dirección (?decorar=<id>) para que "volver" del teléfono
  // regrese a la lista en vez de salir de ella.
  const openedHere = useRef(false);
  const decorating = useSearchParams().get('decorar');
  const canDecorate = (club) => canChooseBanner && club.role === 'admin';
  const current = clubs[active] ?? clubs[0]; // por si se salió del último
  const editing = clubs.find((club) => club.id === decorating && canDecorate(club));

  // El gesto no se ve: se explica hasta que lo usen, abran el menú (que
  // ofrece lo mismo: nunca los dos a la vez) o cierren el aviso.
  const neverHeld = useSyncExternalStore(() => () => {}, () => !localStorage.getItem(HINT_KEY), () => false);
  const [hintClosed, setHintClosed] = useState(false);
  const showHint = neverHeld && !hintClosed && clubs.some(canDecorate);

  function closeHint() {
    localStorage.setItem(HINT_KEY, '1');
    setHintClosed(true);
  }

  function openEditor(club) {
    closeHint();
    openedHere.current = true;
    window.history.pushState(null, '', `?decorar=${club.id}`);
  }

  function closeEditor() {
    if (openedHere.current) router.back();
    else window.history.replaceState(null, '', '/');
  }

  if (editing) return <BannerEditor key={editing.id} club={editing} canChooseMedal={canChooseMedal} canChooseMount={canChooseMount} currentUserId={currentUserId} onClose={closeEditor} />;

  return (
    <div className="cw">
      <header className="cw-head">
        {/* eslint-disable-next-line @next/next/no-img-element -- logo estático de /public, no una foto de contenido */}
        <img src="/logo-libris-cream.png" alt="Libris" />
        {/* Mismo lugar donde ya se agrega un club — buscar uno es la acción
            "hermana" de crear/unirse. Lleva a /descubrir (ver README). */}
        <IconButton aria-label="Buscar clubes o personas" onClick={() => router.push('/descubrir')}>
          <Icon name="search" size={20} />
        </IconButton>
        <IconButton aria-label="Sumar un club" onClick={() => setSheetOpen(true)}>
          <Icon name="plus" size={20} />
        </IconButton>
        {clubs.some(canDecorate) && <ClubMenu club={current} onOpen={closeHint} onDecorate={canDecorate(current) ? () => openEditor(current) : undefined} />}
      </header>

      <h1 className="cw-title">Mis clubes de lectura</h1>

      {clubs.length === 0 && <p className="cw-none">Todavía no estás en ningún club.</p>}
      {clubs.length === 1 && (
        <div className="cc is-one">
          <BannerRow>
            <ClubBanner club={clubs[0]} size="big" currentUserId={currentUserId} onHold={canDecorate(clubs[0]) ? () => openEditor(clubs[0]) : undefined} />
          </BannerRow>
        </div>
      )}
      {clubs.length > 1 && <ClubCarousel clubs={clubs} active={active} onActiveChange={setActive} currentUserId={currentUserId} canDecorate={canDecorate} onDecorate={openEditor} />}

      {/* Con clubes, lo mismo está en el "+": acá no cabría sin bajar. */}
      {clubs.length === 0 && (
        <button type="button" className="cw-more" onClick={() => setSheetOpen(true)}>
          ¿No encontraste tu club? <b>Crear uno o unirme con un link</b>
        </button>
      )}

      {showHint && (
        <div className="cw-hint" role="status">
          <Icon name="paintbrush" size={22} />
          <p><b>Decora tu banderín</b>Mantenlo apretado para cambiar su modelo y color.</p>
          <button type="button" onClick={closeHint} aria-label="Cerrar el aviso"><Icon name="x" size={20} /></button>
        </div>
      )}

      {sheetOpen && <AddClubSheet onClose={() => setSheetOpen(false)} />}
    </div>
  );
}
