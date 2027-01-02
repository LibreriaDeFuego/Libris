'use client';

import { useEffect, useRef, useState } from 'react';

// Una repisa del librero, con su letrero. Lo que va encima son columnas de
// una grilla de tres.
export function Shelf({ label, children }) {
  const bracket = <svg viewBox="0 0 30 32" aria-hidden="true"><path d="M3 31V3h26M3 25C17 24 25 16 25 3" fill="none" stroke="var(--pf-accent)" strokeWidth="5" strokeLinecap="round" /></svg>;
  return (
    <div className="lb-row">
      <div className="lb-board">
        <div className="lb-brackets">{bracket}{bracket}</div>
        {label && <h2 className="lb-label">{label}</h2>}
      </div>
      {children}
    </div>
  );
}

// La portada, o el título sobre el color del perfil si no hay (o no carga).
export function BookCover({ book }) {
  const [failed, setFailed] = useState(false);
  const ref = useRef(null);
  // Si la imagen falló antes de que React estuviera listo, onError se
  // perdió: se vuelve a pedir para que avise.
  useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) img.src = book.cover_url;
  }, [book.cover_url]);

  if (!book.cover_url || failed) return <div className="lb-nocover" aria-hidden="true"><span>{book.title}</span></div>;
  // eslint-disable-next-line @next/next/no-img-element -- portada subida por la gente, sin un tamaño conocido de antemano.
  return <img ref={ref} src={book.cover_url} alt="" loading="lazy" onError={() => setFailed(true)} />;
}
