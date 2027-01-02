'use client';

import { useLayoutEffect, useRef } from 'react';
import { BannerRow, ClubBanner } from '@/components/ClubBanner';

const LAST_KEY = 'libris_ultimo_club';

// Varios clubes, un banderín a la vez: cuelgan del mismo palo y se pasa de uno
// a otro deslizando hacia los lados (desplazamiento nativo, con imán). Los
// bordes de los vecinos asoman: es lo que dice que hay más, y con mouse se
// tocan para traerlos al centro.
// `active` es el que está al centro (lo guarda la pantalla, que también lo usa
// en su menú) y `canDecorate` dice qué clubes ofrecen cambiar su banderín.
export function ClubCarousel({ clubs, active, onActiveChange, currentUserId, canDecorate, onDecorate }) {
  const scrollRef = useRef(null);

  const banners = () => [...scrollRef.current.querySelectorAll('.bn')];
  const leftFor = (banner) => banner.offsetLeft + banner.offsetWidth / 2 - scrollRef.current.clientWidth / 2;

  // Al volver de un club (o de otra pestaña) se retoma en el que se miraba.
  useLayoutEffect(() => {
    const index = clubs.findIndex((club) => club.id === sessionStorage.getItem(LAST_KEY));
    if (index > 0) scrollRef.current.scrollLeft = leftFor(banners()[index]);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al entrar
  }, []);

  function handleScroll() {
    const { scrollLeft } = scrollRef.current;
    const distances = banners().map((banner) => Math.abs(leftFor(banner) - scrollLeft));
    const index = distances.indexOf(Math.min(...distances));
    if (index === active) return;
    onActiveChange(index);
    sessionStorage.setItem(LAST_KEY, clubs[index].id);
  }

  function goTo(index) {
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    scrollRef.current.scrollTo({ left: leftFor(banners()[index]), behavior: calm ? 'auto' : 'smooth' });
  }

  // Tocar el borde de un vecino lo trae al centro, en vez de entrar a un club
  // que apenas se ve. Con teclado (detail 0) ya está a la vista: entra.
  function centerNeighbor(event) {
    const index = banners().findIndex((banner) => banner.contains(event.target));
    if (index < 0 || index === active || event.detail === 0) return;
    event.preventDefault();
    event.stopPropagation();
    goTo(index);
  }

  return (
    <div className="cc no-scrollbar" role="group" aria-label="Tus clubes" ref={scrollRef} onScroll={handleScroll} onClickCapture={centerNeighbor}>
      <BannerRow>
        {clubs.map((club, i) => (
          <ClubBanner key={club.id} club={club} size="big" currentUserId={currentUserId} onHold={i === active && canDecorate(club) ? () => onDecorate(club) : undefined} />
        ))}
      </BannerRow>
    </div>
  );
}
