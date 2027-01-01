'use client';

import { useEffect, useRef, useState } from 'react';

// Carrusel horizontal entre secciones — "Libros anteriores" (si el club ya
// tuvo alguno, migración 058), "Tu camino" y "Actividad del club", debajo
// del encabezado de un club puntual. Scroll nativo con snap (funciona con
// el gesto de deslizar de toda la vida, sin librería), más los puntitos de
// abajo por si alguien no descubre que se puede deslizar — se pueden tocar
// para saltar directo a esa sección.
//
// `initialIndex` — con "Libros anteriores" de primera, "Tu camino" ya no
// es la sección 0: sin esto, la pantalla arrancaría mostrando la lista de
// libros anteriores en vez del camino de siempre. Se posiciona de una sola
// vez al montar, sin animación (un scroll "smooth" acá se vería como que
// la pantalla se desliza sola apenas entrás).
//
// Cada sección es `{ key, render(dots) }`: recibe los puntitos y los pone
// donde le calcen. Tu camino los lleva debajo de su encabezado, pintados
// con su tema (--t-dot-on/--t-dot-off, chapterThemes.css).
export function SwipeableSections({ sections, initialIndex = 0 }) {
  const containerRef = useRef(null);
  const [activeIndex, setActiveIndex] = useState(initialIndex);
  const programmatic = useRef(false);
  const releaseTimer = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || initialIndex === 0) return;
    programmatic.current = true;
    el.scrollLeft = initialIndex * el.clientWidth;
    const t = setTimeout(() => { programmatic.current = false; }, 50);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleScroll() {
    if (programmatic.current) return;
    const el = containerRef.current;
    if (!el || el.clientWidth === 0) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    setActiveIndex((prev) => (prev === index ? prev : index));
  }

  function goTo(index) {
    const el = containerRef.current;
    if (!el) return;
    programmatic.current = true;
    el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
    setActiveIndex(index);
    clearTimeout(releaseTimer.current);
    releaseTimer.current = setTimeout(() => { programmatic.current = false; }, 500);
  }

  if (!sections || sections.length === 0) return null;

  const dots = sections.length > 1 && (
    <div style={{ display: 'flex', justifyContent: 'center', gap: 6, padding: '12px 0 6px' }}>
      {sections.map((section, i) => (
        <button
          key={section.key}
          type="button"
          onClick={() => goTo(i)}
          aria-label={section.key}
          aria-current={i === activeIndex}
          style={{
            width: i === activeIndex ? 18 : 6, height: 6, borderRadius: 999, padding: 0, border: 'none', cursor: 'pointer',
            background: i === activeIndex ? 'var(--t-dot-on, var(--accent-500))' : 'var(--t-dot-off, var(--neutral-200))', transition: 'width .18s',
          }}
        />
      ))}
    </div>
  );

  return (
    <div
      ref={containerRef}
      onScroll={handleScroll}
      className="no-scrollbar"
      style={{ display: 'flex', overflowX: 'auto', scrollSnapType: 'x mandatory', WebkitOverflowScrolling: 'touch', alignItems: 'stretch' }}
    >
      {sections.map((section) => (
        // Los colores de los puntitos se sueltan acá para que fuera de Tu
        // camino (fondo neutro) sigan siendo los de siempre.
        <div key={section.key} style={{ flex: '0 0 100%', minWidth: 0, scrollSnapAlign: 'start', background: 'var(--surface-page)', '--t-dot-on': 'initial', '--t-dot-off': 'initial' }}>
          {section.render(dots)}
        </div>
      ))}
    </div>
  );
}
