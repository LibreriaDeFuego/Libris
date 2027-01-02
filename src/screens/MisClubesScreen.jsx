'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { AddClubSheet } from '@/components/AddClubSheet';
import { BannerRow, ClubBanner } from '@/components/ClubBanner';

// Un club solo, en grande; si son más, de a dos por palo, y el que queda
// sin pareja a lo ancho. El orden es siempre el de ingreso (getMyClubs).
function inRows(clubs) {
  if (clubs.length === 1) return [{ size: 'big', clubs }];
  return Array.from({ length: Math.ceil(clubs.length / 2) }, (_, i) => {
    const pair = clubs.slice(i * 2, i * 2 + 2);
    return { size: pair.length === 2 ? 'narrow' : 'wide', clubs: pair };
  });
}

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
      {inRows(clubs).map((row) => (
        <BannerRow key={row.clubs[0].id}>
          {row.clubs.map((club) => <ClubBanner key={club.id} club={club} size={row.size} currentUserId={currentUserId} />)}
        </BannerRow>
      ))}

      <button type="button" className="cw-more" onClick={() => setSheetOpen(true)}>
        ¿No encontraste tu club? <b>Crear uno o unirme con un link</b>
      </button>

      {sheetOpen && <AddClubSheet onClose={() => setSheetOpen(false)} />}
    </div>
  );
}
