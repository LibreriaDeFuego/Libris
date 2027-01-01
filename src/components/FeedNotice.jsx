'use client';

import { useEffect, useRef, useState } from 'react';
import { coverTone } from '@/lib/coverTone';

// Un aviso de lectura en Inicio: alguien empezó o terminó un libro. La
// portada va a todo el ancho con una faja debajo, cerrada por un sello.
// Crema y "Recién empezado" al empezar; amarilla y con los días al terminar.
// Sin portada, o con una chica o apaisada que a ese tamaño se vería mal,
// el libro va más chico delante de un sol.

const SEAL = Array.from({ length: 48 }, (_, i) => {
  const r = i % 2 ? 54 : 49;
  const a = (Math.PI * i) / 24;
  return `${(r * Math.cos(a)).toFixed(1)},${(r * Math.sin(a)).toFixed(1)}`;
}).join(' ');

const MIN_COVER_WIDTH = 300;

function Seal({ finished, days }) {
  const [top, bottom] = !finished ? ['Recién', 'empezado'] : days ? [days, days === 1 ? 'día' : 'días'] : ['Libro', 'terminado'];
  const number = finished && Boolean(days);
  return (
    <svg className="nt-seal" viewBox="-60 -60 120 120" aria-hidden>
      <polygon points={SEAL} opacity=".28" transform="translate(2 6)" />
      <polygon points={SEAL} fill="var(--seal)" />
      <circle r="42" fill="none" stroke="#FFF8EC" strokeWidth="2" />
      <text y="4" className="is-big" fontSize={number ? (days > 999 ? 28 : 37) : 22}>{top}</text>
      <text y={number ? 23 : 19} fontSize={number ? 14 : 12.5} fontWeight="600">{bottom}</text>
    </svg>
  );
}

export function FeedNotice({ activity, eager, onTone }) {
  const { book_cover_url: cover, book_title: title, book_author: author, display_name: name, days } = activity;
  const finished = activity.notice === 'finished';
  const ref = useRef(null);
  const [broken, setBroken] = useState(!cover);
  const [narrow, setNarrow] = useState(false);
  const small = broken || narrow;

  function read(img) {
    if (!img.naturalWidth) { setBroken(true); return; }
    if (img.naturalWidth < MIN_COVER_WIDTH || img.naturalWidth > img.naturalHeight * 0.9) setNarrow(true);
    coverTone(cover).then((tone) => tone && onTone(tone));
  }
  // Si la portada ya estaba cargada antes de hidratar, onLoad ni onError se disparan.
  useEffect(() => {
    if (ref.current?.complete) read(ref.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al montar; después se encarga onLoad.
  }, [cover]);

  const heading = `${name} ${finished ? 'terminó' : 'empezó'}`;
  const size = heading.length <= 18 ? 'l' : heading.length <= 30 ? 'm' : 's';

  return (
    <div className={`nt ${finished ? 'is-finished' : ''} ${small ? 'is-small' : ''}`}>
      <div className="nt-cover">
        {small && <span aria-hidden className="nt-sun" />}
        {!broken
          // eslint-disable-next-line @next/next/no-img-element -- portada de Storage, con proporción propia que solo se conoce en el navegador.
          ? <img ref={ref} src={cover} alt={`Portada de ${title}`} loading={eager ? 'eager' : 'lazy'} onLoad={(e) => read(e.currentTarget)} onError={() => setBroken(true)} />
          : <span aria-hidden className="nt-blank">{title}</span>}
      </div>
      <div className="nt-band">
        <Seal finished={finished} days={days} />
        <h2 className={`is-${size}`}>{heading}</h2>
        <p><b>{title}</b>{author && `, de ${author}`}</p>
        {finished && days > 0 && <span className="nt-sr">Lo leyó en {days} {days === 1 ? 'día' : 'días'}.</span>}
      </div>
    </div>
  );
}
