'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BookCover } from '@/components/LibraryShelf';
import { BookMount } from '@/components/BookMount';
import { ClubMembersModal } from '@/components/ClubMembersModal';
import { MeetingInfoModal } from '@/components/MeetingInfoModal';
import { FILL, useHold } from '@/components/useHold';
import { medalOf, mountOf } from '@/lib/clubBanners';
import '@/components/profileColors.css';
import '@/components/clubBanner.css';
import '@/components/medallas.css';

const STACK_LIMIT = 3;
export const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];

const firstName = (name) => name.split(' ')[0];

// "Fulano" (1 integrante) o "Fulano y N más" (2+) — mismo patrón de texto
// que ya usa el resto de la app para agrupar personas.
function peopleLabel(members) {
  const first = firstName(members[0].displayName);
  return members.length === 1 ? first : `${first} y ${members.length - 1} más`;
}

const n = (value) => Number(value.toFixed(2));

const w = 358; // el ancho de referencia sobre el que se dibuja

// El borde de abajo de la tela:
// `h` es el alto del remate, `edge` el contorno de derecha a izquierda y
// `drop` cuánto sube el centro de la medalla desde el punto más bajo.
function hem(model) {
  const q = (h, side, control, middle) => ({ h: n(h), edge: `${w} ${n(side)}Q${n(w * 0.73)} ${n(control)} ${w / 2} ${n(middle)}Q${n(w * 0.27)} ${n(control)} 0 ${n(side)}` });
  if (model === 'punta') return { ...q(50, 0, 33, 50), drop: 22 };
  if (model === 'flecos') return { h: 8, edge: `${w} 5Q${w / 2} 10 0 5`, drop: 8 };
  if (model === 'ondas') {
    const step = w / 6;
    return { h: 24, edge: `${w} 0${`a${step / 2} 24 0 0 1 -${step} 0`.repeat(6)}`, drop: 18 };
  }
  if (model === 'escudo') {
    const h = 78;
    return { h, edge: `${w} 0C${w} ${n(h * 0.68)} ${n(w * 0.68)} ${n(h - 10)} ${w / 2} ${h}C${n(w * 0.32)} ${n(h - 10)} 0 ${n(h * 0.68)} 0 0`, drop: 20 };
  }
  return { ...q(42, 42, 24, 0), drop: 42 };
}

function Tassel({ x, y, k }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${k})`}>
      <path d="M-7 13h14l3 26q-10 4-20 0z" fill="var(--pf-accent)" />
      <path d="M-5 18l-2 20M-1.7 18l-.6 22M1.7 18l.6 22M5 18l2 20" stroke="var(--pf-ink)" strokeOpacity=".4" strokeWidth="1.2" />
      <circle cy="6" r="7" fill="var(--pf-accent)" />
      <path d="M-7.5 12h15v4.5h-15z" fill="#8A5A18" />
      <path d="M-7.5 12.5h15v1.5h-15z" fill="#F6DC8E" />
    </g>
  );
}

// Lo que la hoja de estilos necesita saber del modelo, en cqw para que se
// mida contra el propio banderín (--drop-part, la misma medida sin unidad).
export function hemStyle(model) {
  const { h, drop } = hem(model);
  return { '--hem': `${n((h / w) * 100)}cqw`, '--drop': `${n((drop / w) * 100)}cqw`, '--drop-part': n(drop / w) };
}

// La tela: el color, los pliegues, la trama y los cordones (clubBanner.css),
// recortados con la forma del modelo. Crece con lo que lleve encima.
export function Cloth({ model }) {
  const { h, edge } = hem(model);
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M0-9H${w}L${edge}z"/></svg>`;
  const box = { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none' };
  const gap = 3.4;
  const fringe = model === 'flecos' && Array.from({ length: Math.floor((w - 3) / gap) + 1 }, (_, i) =>
    `M${n(2 + i * gap)} 5q${i % 2 ? -1 : 1} 15 ${(i % 3) - 1} ${n(26 + ((i * 7) % 4))}`).join('');
  const braid = `M${edge}`;
  return (
    <span className="bn-cloth" aria-hidden="true">
      <span className="bn-tabs">{Array.from({ length: 5 }, (_, i) => <i key={i} />)}</span>
      {(fringe || model === 'punta') && (
        <svg className="bn-hem is-loose" {...box} fill="none">
          {fringe && <path d={fringe} stroke="var(--pf-ink)" strokeOpacity=".8" strokeWidth={3} />}
          {fringe && <path d={fringe} stroke="var(--pf-accent)" strokeWidth={2.1} strokeLinecap="round" />}
          {!fringe && <><Tassel x={5} y={0} k={0.9} /><Tassel x={w - 5} y={0} k={0.9} /></>}
        </svg>
      )}
      <span className="bn-fabric" style={{ '--shape': `url("data:image/svg+xml,${encodeURIComponent(mask)}")` }}>
        <svg className="bn-hem" {...box} fill="none" stroke="var(--pf-accent)">
          <path d={braid} stroke="#000" strokeOpacity=".3" strokeWidth={14} />
          <path d={braid} strokeWidth={11} />
          <path d={braid} stroke="var(--pf-ink)" strokeOpacity=".42" strokeWidth={11} strokeDasharray="1.3 3.2" />
          <path d={braid} stroke="#fff" strokeOpacity=".35" strokeWidth={2.4} />
        </svg>
      </span>
    </span>
  );
}

// La medalla con el avance propio en el libro. El metal es una imagen
// transparente (medallas.css): deja ver por debajo el avance y los esmaltes,
// que toman el color del club, y les pone la sombra y el brillo.
const SCALE = 50 / 1.03; // la imagen deja un poco de aire alrededor

// La cinta, recogida del broche a la argolla: el borde, el filete y el centro.
// El broche, la argolla y los pliegues son otra imagen, encima.
const RIBBON = [
  ['var(--pf-accent)', '13.6,10.0 16.1,15.3 19.5,20.5 23.5,25.8 27.8,31.0 32.4,36.2 37.2,41.5 62.8,41.5 67.6,36.2 72.2,31.0 76.5,25.8 80.5,20.5 83.9,15.3 86.4,10.0'],
  ['#FFF8EC', '23.4,10.0 25.2,15.3 27.7,20.5 30.6,25.8 33.8,31.0 37.1,36.2 40.6,41.5 59.4,41.5 62.9,36.2 66.2,31.0 69.4,25.8 72.3,20.5 74.8,15.3 76.6,10.0'],
  ['var(--pf-line)', '27.1,10.0 28.6,15.3 30.8,20.5 33.3,25.8 36.0,31.0 38.9,36.2 41.9,41.5 58.1,41.5 61.1,36.2 64.0,31.0 66.7,25.8 69.2,20.5 71.4,15.3 72.9,10.0'],
];

function Medal({ club }) {
  const medal = medalOf(club.banner);
  const [from, to] = medal.track;
  const ring = { cx: 50, cy: 50, r: n((from + to) / 2 * SCALE), strokeWidth: n((to - from + 0.02) * SCALE), fill: 'none' };
  return (
    <span className="bn-medal" data-medal={medal.id} role="img" aria-label={`Tu avance: ${club.percent} %. ${club.progressMeta}`}>
      <span className="bn-hanger" aria-hidden="true">
        <svg viewBox="0 0 100 60">{RIBBON.map(([color, points]) => <polygon key={color} points={points} fill={color} />)}</svg>
      </span>
      <span className="bn-coin">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          <circle {...ring} stroke="var(--pf-ink)" />
          {club.percent > 0 && <circle {...ring} stroke="var(--pf-accent)" pathLength="100" strokeDasharray={`${club.percent} 100`} />}
        </svg>
        {medal.face !== 'metal' && <i className={`is-${medal.face}`} style={{ inset: `${n(50 - (from - 0.045) * SCALE)}%` }} />}
      </span>
      <span className={`bn-face is-${medal.face}`}>
        <b className={club.percent === 100 ? 'is-full' : undefined}>{club.percent}%</b>
        {club.progressShort && <small>{club.progressShort}</small>}
      </span>
    </span>
  );
}

// El palo del que cuelgan los banderines.
export function BannerRow({ children }) {
  return <div className="bn-row"><span className="bn-pole" aria-hidden="true" />{children}</div>;
}

// El anillo que se llena mientras se mantiene apretado el banderín.
function HoldRing() {
  return (
    <span className="bn-hold" aria-hidden="true">
      <svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="45" pathLength="100" style={{ animationDuration: `${FILL}ms` }} /></svg>
      <Icon name="paintbrush" size={34} />
    </span>
  );
}

// Un club de "Mis clubes de lectura". `size`: 'big' (la lista) o
// 'wide' (a lo ancho, arriba de Preferencias). Todo el
// banderín lleva al club —el link del nombre se estira por encima— menos los
// integrantes y la reunión, que abren su ventana. Con `onHold`, mantenerlo
// apretado lo llama; con teclado, un botón que solo se ve al llegar a él.
export function ClubBanner({ club, size, currentUserId, onHold }) {
  const { holding, handlers } = useHold(onHold);
  const [membersOpen, setMembersOpen] = useState(false);
  const [meetingInfoOpen, setMeetingInfoOpen] = useState(false);
  const { book, members, banner } = club;
  const extra = members.length - STACK_LIMIT;
  const [month, day] = club.meeting_at ? [Number(club.meeting_at.slice(5, 7)) - 1, Number(club.meeting_at.slice(8, 10))] : [];

  return (
    <>
      <section
        className={`bn is-${size}${book ? '' : ' is-empty'}${club.meeting_at ? ' has-date' : ''}${onHold ? ' can-hold' : ''}${holding ? ' is-holding' : ''}`}
        {...handlers}
        data-pf={banner.color}
        data-model={banner.model}
        style={hemStyle(banner.model)}
      >
        <Cloth model={banner.model} />
        <div className="bn-in">
          <h2 className={`bn-name${club.name.length > 24 ? ' is-long' : ''}`}><Link href={`/club/${club.id}`}><span>{club.name}</span></Link>{banner.model === 'bordado' && <span className="bn-band" />}</h2>

          <div className="bn-book">
            {book ? <div className="bn-cover" data-mount={mountOf(banner).id}><BookCover book={book} /><BookMount id={mountOf(banner).id} /></div> : <p>Este club no eligió un libro todavía.</p>}
          </div>

          {club.meeting_at && (
            <button type="button" className="bn-date" onClick={() => setMeetingInfoOpen(true)} aria-label={`Próxima reunión: ${day} de ${MONTHS[month]}`}>
              <b>{MONTHS[month].slice(0, 3)}</b>
              <span>{day}{club.meeting_mode !== 'lugar' && <Icon name="video" size={13} />}</span>
            </button>
          )}

          {book && (
            <div className="bn-text">
              <b>{book.title}</b>
              {book.author && <span>{book.author}</span>}
              {!club.progressShort && <span>{club.progressMeta}</span>}
            </div>
          )}

          {members.length > 0 && (
            <button type="button" className="bn-people" onClick={() => setMembersOpen(true)} aria-label={`Integrantes: ${peopleLabel(members)}`}>
              <span className="bn-stack">
                {members.slice(0, STACK_LIMIT).map((m) => <span key={m.profileId}><Avatar name={m.displayName} src={m.avatarUrl} size={34} /></span>)}
                {extra > 0 && <span className="bn-more">+{extra}</span>}
              </span>
              {size === 'big' && <span className="bn-who">{peopleLabel(members)}</span>}
            </button>
          )}
        </div>
        {book && <Medal club={club} />}
        {holding && <HoldRing />}
        {onHold && <button type="button" className="bn-key" onClick={onHold}>Decorar el banderín</button>}
      </section>

      {membersOpen && (
        <ClubMembersModal clubName={club.name} members={members} currentUserId={currentUserId} onClose={() => setMembersOpen(false)} />
      )}
      {meetingInfoOpen && <MeetingInfoModal club={club} onClose={() => setMeetingInfoOpen(false)} />}
    </>
  );
}
