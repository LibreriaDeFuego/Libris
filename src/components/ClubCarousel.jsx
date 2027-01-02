'use client';

import { useLayoutEffect, useRef, useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BannerRow, ClubBanner, DecorateButton } from '@/components/ClubBanner';

const LAST_KEY = 'libris_ultimo_club';
// Con más clubes, los puntitos no caben entre las flechas: se dice cuál va.
const MAX_DOTS = 8;

// Varios clubes, un banderín a la vez: cuelgan del mismo palo y se pasa de uno
// a otro deslizando hacia los lados (desplazamiento nativo, con imán). Los
// bordes de los vecinos asoman. Las flechas sirven a quien no desliza, sobre
// todo con mouse.
// `canDecorate` dice qué clubes ofrecen cambiar su banderín.
export function ClubCarousel({ clubs, currentUserId, canDecorate, onDecorate }) {
  const scrollRef = useRef(null);
  const [active, setActive] = useState(0);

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
    setActive(index);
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
    <>
      {/* Arriba de los banderines: abajo quedaría fuera de la pantalla en
          casi cualquier teléfono. */}
      <div className="cc-nav" role="group" aria-label="Cambiar de club">
        <span className="cc-steps">
          <button type="button" aria-label="Club anterior" disabled={active === 0} onClick={() => goTo(active - 1)}><Icon name="chevron-left" size={22} /></button>
          {clubs.length <= MAX_DOTS
            ? <span className="cc-dots" role="img" aria-label={`Club ${active + 1} de ${clubs.length}`}>{clubs.map((club, i) => <i key={club.id} className={i === active ? 'is-on' : undefined} />)}</span>
            : <span>{active + 1} de {clubs.length}</span>}
          <button type="button" aria-label="Club siguiente" disabled={active === clubs.length - 1} onClick={() => goTo(active + 1)}><Icon name="chevron-right" size={22} /></button>
        </span>
        {/* Escondido y no quitado: las flechas no se corren al pasar por un
            club que no se administra. */}
        {clubs.some(canDecorate) && <DecorateButton hidden={!canDecorate(clubs[active])} onClick={() => onDecorate(clubs[active])} />}
      </div>
      <div className="cc no-scrollbar" ref={scrollRef} onScroll={handleScroll} onClickCapture={centerNeighbor}>
        <BannerRow>
          {clubs.map((club) => <ClubBanner key={club.id} club={club} size="big" currentUserId={currentUserId} />)}
        </BannerRow>
      </div>
    </>
  );
}
