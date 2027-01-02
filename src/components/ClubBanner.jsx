'use client';

import Link from 'next/link';
import { useState } from 'react';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { BookCover } from '@/components/LibraryShelf';
import { ClubMembersModal } from '@/components/ClubMembersModal';
import { MeetingInfoModal } from '@/components/MeetingInfoModal';
import '@/components/profileColors.css';
import '@/components/clubBanner.css';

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

// El borde de abajo de la tela, dibujado sobre un ancho de referencia `w`:
// `h` es el alto del remate, `edge` el contorno de derecha a izquierda y
// `drop` cuánto sube el centro de la medalla desde el punto más bajo. `k`
// achica el remate en los banderines angostos.
function hem(model, w, k) {
  const q = (h, side, control, middle) => ({ h: n(h), edge: `${w} ${n(side)}Q${n(w * 0.73)} ${n(control)} ${w / 2} ${n(middle)}Q${n(w * 0.27)} ${n(control)} 0 ${n(side)}` });
  if (model === 'punta') return { ...q(50 * k, 0, 33 * k, 50 * k), drop: 22 * k };
  if (model === 'flecos') return { h: 8 * k, edge: `${w} ${5 * k}Q${w / 2} ${n(10 * k)} 0 ${5 * k}`, drop: 8 * k };
  if (model === 'ondas') {
    const count = w > 200 ? 6 : 4;
    const step = w / count;
    const r = n(24 * k);
    return { h: r, edge: `${w} 0${`a${step / 2} ${r} 0 0 1 -${step} 0`.repeat(count)}`, drop: 18 * k };
  }
  if (model === 'escudo') {
    const h = n(78 * k);
    return { h, edge: `${w} 0C${w} ${n(h * 0.68)} ${n(w * 0.68)} ${n(h - 10 * k)} ${w / 2} ${h}C${n(w * 0.32)} ${n(h - 10 * k)} 0 ${n(h * 0.68)} 0 0`, drop: 20 * k };
  }
  return { ...q(42 * k, 42 * k, 24 * k, 0), drop: 42 * k };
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

const reference = (narrow) => (narrow ? [173, 0.72] : [358, 1]);

// Lo que la hoja de estilos necesita saber del modelo, en cqw para que se
// mida contra el propio banderín.
export function hemStyle(model, narrow) {
  const [w, k] = reference(narrow);
  const { h, drop } = hem(model, w, k);
  return { '--hem': `${n((h / w) * 100)}cqw`, '--drop': `${n((drop / w) * 100)}cqw` };
}

// La tela: el color, los pliegues, la trama y los cordones (clubBanner.css),
// recortados con la forma del modelo. Crece con lo que lleve encima.
export function Cloth({ model, narrow }) {
  const [w, k] = reference(narrow);
  const { h, edge } = hem(model, w, k);
  const mask = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none"><path d="M0-9H${w}L${edge}z"/></svg>`;
  const box = { viewBox: `0 0 ${w} ${h}`, preserveAspectRatio: 'none' };
  const gap = 3.4 * k;
  const fringe = model === 'flecos' && Array.from({ length: Math.floor((w - 3) / gap) + 1 }, (_, i) =>
    `M${n(2 + i * gap)} ${n(5 * k)}q${i % 2 ? -1 : 1} ${n(15 * k)} ${(i % 3) - 1} ${n(26 * k + ((i * 7) % 4))}`).join('');
  const braid = `M${edge}`;
  return (
    <span className="bn-cloth" aria-hidden="true">
      <span className="bn-tabs">{Array.from({ length: narrow ? 3 : 5 }, (_, i) => <i key={i} />)}</span>
      {(fringe || model === 'punta') && (
        <svg className="bn-hem is-loose" {...box} fill="none">
          {fringe && <path d={fringe} stroke="var(--pf-ink)" strokeOpacity=".8" strokeWidth={3 * k} />}
          {fringe && <path d={fringe} stroke="var(--pf-accent)" strokeWidth={2.1 * k} strokeLinecap="round" />}
          {!fringe && <><Tassel x={5 * k} y={0} k={0.9 * k} /><Tassel x={w - 5 * k} y={0} k={0.9 * k} /></>}
        </svg>
      )}
      <span className="bn-fabric" style={{ '--shape': `url("data:image/svg+xml,${encodeURIComponent(mask)}")` }}>
        <svg className="bn-hem" {...box} fill="none" stroke="var(--pf-accent)">
          <path d={braid} stroke="#000" strokeOpacity=".3" strokeWidth={14 * k} />
          <path d={braid} strokeWidth={11 * k} />
          <path d={braid} stroke="var(--pf-ink)" strokeOpacity=".42" strokeWidth={11 * k} strokeDasharray={`${1.3 * k} ${3.2 * k}`} />
          <path d={braid} stroke="#fff" strokeOpacity=".35" strokeWidth={2.4 * k} />
        </svg>
      </span>
    </span>
  );
}

// La medalla con el avance propio en el libro. Sin `club`, lisa.
function Medal({ club }) {
  const ring = { cx: 50, cy: 50, r: 46, fill: 'none', strokeLinecap: 'round', pathLength: 100, strokeDasharray: `${club?.percent} 100` };
  return (
    <span className="bn-medal" {...(club ? { role: 'img', 'aria-label': `Tu avance: ${club.percent} %. ${club.progressMeta}` } : { 'aria-hidden': true })}>
      <span className="bn-ribbon" />
      <span className="bn-gold"><span className="bn-rim"><span className="bn-track">
        {club?.percent > 0 && (
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle {...ring} stroke="var(--pf-accent)" strokeWidth="8" />
            <circle {...ring} stroke="#fff" strokeOpacity=".45" strokeWidth="1.6" />
          </svg>
        )}
        <span className="bn-face">
          {club && <b>{club.percent}%</b>}
          {club?.progressShort && <small>{club.progressShort}</small>}
        </span>
      </span></span></span>
    </span>
  );
}

// El banderín solo, sin nada del club encima: para elegir el modelo.
export function MiniBanner({ model, color }) {
  return (
    <span className="bn is-mini" data-pf={color} data-model={model} style={hemStyle(model, true)} aria-hidden="true">
      <Cloth model={model} narrow />
      {model === 'bordado' && <span className="bn-name"><span className="bn-band" /></span>}
      <Medal />
    </span>
  );
}

// El palo del que cuelgan uno o dos banderines.
export function BannerRow({ children }) {
  return <div className="bn-row"><span className="bn-pole" aria-hidden="true" />{children}</div>;
}

// Un club de "Mis clubes de lectura". `size`: 'big' (el único club), 'narrow'
// (dos en el mismo palo) o 'wide' (el que queda solo en su fila). Todo el
// banderín lleva al club —el link del nombre se estira por encima— menos los
// integrantes y la reunión, que abren su ventana.
export function ClubBanner({ club, size, currentUserId }) {
  const [membersOpen, setMembersOpen] = useState(false);
  const [meetingInfoOpen, setMeetingInfoOpen] = useState(false);
  const { book, members, banner } = club;
  const extra = members.length - STACK_LIMIT;
  const [month, day] = club.meeting_at ? [Number(club.meeting_at.slice(5, 7)) - 1, Number(club.meeting_at.slice(8, 10))] : [];

  return (
    <>
      <section
        className={`bn is-${size}${book ? '' : ' is-empty'}${club.meeting_at ? ' has-date' : ''}`}
        data-pf={banner.color}
        data-model={banner.model}
        style={hemStyle(banner.model, size === 'narrow')}
      >
        <Cloth model={banner.model} narrow={size === 'narrow'} />
        <div className="bn-in">
          <h2 className="bn-name"><Link href={`/club/${club.id}`}><span>{club.name}</span></Link>{banner.model === 'bordado' && <span className="bn-band" />}</h2>

          <div className="bn-book">
            {book ? <div className="bn-cover"><BookCover book={book} /></div> : <p>Este club no eligió un libro todavía.</p>}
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
      </section>

      {membersOpen && (
        <ClubMembersModal clubName={club.name} members={members} currentUserId={currentUserId} onClose={() => setMembersOpen(false)} />
      )}
      {meetingInfoOpen && <MeetingInfoModal club={club} onClose={() => setMeetingInfoOpen(false)} />}
    </>
  );
}
