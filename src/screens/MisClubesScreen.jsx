'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { AddClubSheet } from '@/components/AddClubSheet';
import { BannerRow, ClubBanner } from '@/components/ClubBanner';
import { ClubCarousel } from '@/components/ClubCarousel';

export function MisClubesScreen({ clubs, currentUserId }) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const router = useRouter();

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
      </header>

      <h1 className="cw-title">Mis clubes de lectura</h1>

      {clubs.length === 0 && <p className="cw-none">Todavía no estás en ningún club.</p>}
      {clubs.length === 1 && <BannerRow><ClubBanner club={clubs[0]} size="big" currentUserId={currentUserId} /></BannerRow>}
      {clubs.length > 1 && <ClubCarousel clubs={clubs} currentUserId={currentUserId} />}

      <button type="button" className="cw-more" onClick={() => setSheetOpen(true)}>
        ¿No encontraste tu club? <b>Crear uno o unirme con un link</b>
      </button>

      {sheetOpen && <AddClubSheet onClose={() => setSheetOpen(false)} />}
    </div>
  );
}
