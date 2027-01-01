import { Icon } from '@/design-system/components/core/Icon.jsx';

// Los dibujos de cada tema de "Tu camino": el nodo de cada capítulo, la
// línea que los une y el cierre del libro. Nada de acá toca datos ni
// acciones; recibe en qué estado está el capítulo y dibuja. Los colores y
// tamaños viven en chapterThemes.css.

const SUITS = [
  { d: 'M0 18C-26-2-16-20-5-17-1-16 0-11 0-9 0-11 1-16 5-17 16-20 26-2 0 18Z', color: '#D11F3A' },
  { d: 'M0-19C24 0 18 12 9 12 5 12 2 9 1 7L5 19H-5L-1 7C-2 9-5 12-9 12-18 12-24 0 0-19Z', color: '#16161D' },
  { d: 'M0-20 15 0 0 20-15 0Z', color: '#D11F3A' },
  { d: 'M0-19a8 8 0 0 1 7 12 8 8 0 1 1-5 14L5 19H-5L-2 7a8 8 0 1 1-5-14 8 8 0 0 1 7-12Z', color: '#16161D' },
];
const PETALS = ['#FF6A4D', '#D8345F', '#FFC93F', '#7B4FC9'];
// De la superficie al fondo. Los cuatro primeros llevan texto oscuro y el
// resto claro: se salta de uno a otro, sin mezclar, para que el texto se
// lea siempre.
const DEPTHS = ['#8AD4E2', '#70C8D9', '#58B8CD', '#48A9C1', '#1E6F91', '#155576', '#0E3D5C', '#082842', '#041729'];
const LINE_COLORS = ['#0057B8', '#D63A1E', '#0F7A4B', '#7B3FA0', '#A34F00', '#0B6E83'];

function Flower({ petals, center }) {
  return (
    <>
      {Array.from({ length: 8 }, (_, k) => (
        <ellipse key={k} cx="0" cy="-13" rx="6.6" ry="10" fill={petals} transform={`rotate(${45 * k})`} />
      ))}
      <circle r="9" fill={center} />
    </>
  );
}

// La luna crece a medida que avanza el libro: un hilo en el primer
// capítulo, llena en el último.
function moonPath(i, total) {
  const k = Math.cos((Math.PI * (i + 1)) / total);
  return `M0,-20 A20,20 0 0 1 0,20 A${(Math.abs(k) * 20).toFixed(2)},20 0 0 ${k > 0 ? 0 : 1} 0,-20Z`;
}

// Las variables de CSS que dependen de QUÉ capítulo es, no de su estado.
export function rowVars(theme, i, total, volumeIndex) {
  if (theme.rail) return { '--x': `${theme.rail.xs[i % theme.rail.xs.length]}px` };
  if (theme.id === 'linea') return { '--line': LINE_COLORS[Math.max(0, volumeIndex) % LINE_COLORS.length] };
  if (theme.id === 'profundidad') {
    const step = Math.round((total > 1 ? i / (total - 1) : 0) * (DEPTHS.length - 1));
    const deep = step > 3;
    return {
      '--depth': DEPTHS[step], '--ink': deep ? '#FFFFFF' : '#0B2940', '--rope': deep ? '#FFF4DC' : '#0B2940',
      '--on-rope': deep ? '#0B2940' : '#FFFFFF', '--pill': deep ? 'rgba(2,11,22,.45)' : 'rgba(255,255,255,.5)',
    };
  }
  return undefined;
}

// Lo que va dentro del nodo. Por default, el número, o un visto si ya lo
// leíste (qué se ve de los dos lo decide el CSS de cada tema).
export function NodeArt({ theme, i, total, number, isDone, isCurrent }) {
  const label = (
    <>
      <span className="tc-n">{number}</span>
      <span className="tc-check"><Icon name="check" size={20} strokeWidth={3.4} /></span>
    </>
  );

  if (theme.id === 'lunas') {
    return (
      <svg className="tc-art" viewBox="-22 -22 44 44" aria-hidden="true">
        <circle r="20" fill="#232B66" stroke={isDone || isCurrent ? '#232B66' : '#7C87D0'} />
        <path d={moonPath(i, total)} fill={isDone || isCurrent ? '#F6EFCB' : '#4A55A0'} />
      </svg>
    );
  }
  if (theme.id === 'ventanas') {
    if (isCurrent) {
      return (
        <svg className="tc-art" viewBox="0 0 66 86" aria-hidden="true">
          <path d="M3 84V33a30 30 0 0 1 60 0v51Z" fill="#FFE08A" stroke="#120D22" strokeWidth="5" />
          <path d="M6 82V34C8 18 16 8 27 6 24 34 20 60 10 82ZM60 82V34C58 18 50 8 39 6c3 28 7 54 17 76Z" fill="#C92A2A" />
          <path d="M24 84c0-16 3-20 6-21a8 8 0 1 1 6 0c3 1 6 5 6 21Z" fill="#120D22" />
        </svg>
      );
    }
    return (
      <svg className="tc-art" viewBox="0 0 66 82" aria-hidden="true">
        <path d="M3 82V33a30 30 0 0 1 60 0v49Z" fill={isDone ? '#FFC24A' : '#17122B'} stroke={isDone ? '#120D22' : '#4B3F73'} strokeWidth={isDone ? 6 : 4} />
        <path d="M33 4v76M4 46h58" stroke={isDone ? '#120D22' : '#4B3F73'} strokeWidth={isDone ? 5 : 3} />
      </svg>
    );
  }
  if (theme.id === 'jardin') {
    return (
      <>
        {isDone || isCurrent ? (
          <svg className="tc-art tc-art-back" viewBox="-24 -24 48 48" aria-hidden="true">
            <Flower petals={isCurrent ? '#D8345F' : PETALS[i % PETALS.length]} center={isCurrent ? '#FFC93F' : '#FFFFFF'} />
          </svg>
        ) : (
          <svg className="tc-art tc-art-back" viewBox="-22 -22 44 44" aria-hidden="true">
            <path d="M0-20C14-8 14 8 0 18-14 8-14-8 0-20Z" fill="#fff" stroke="#1E6B45" strokeWidth="2.5" />
          </svg>
        )}
        {label}
      </>
    );
  }
  if (theme.id === 'baraja') {
    const suit = SUITS[i % SUITS.length];
    return (
      <>
        <span className="tc-n" style={isDone || isCurrent ? { color: suit.color } : undefined}>{number}</span>
        {(isDone || isCurrent) && (
          <svg className="tc-suit" viewBox="-24 -22 48 44" aria-hidden="true"><path d={suit.d} fill={suit.color} /></svg>
        )}
      </>
    );
  }
  if (theme.id === 'panel') {
    return <span className="tc-knob">{isDone && <Icon name="check" size={19} strokeWidth={3.4} />}</span>;
  }
  if (theme.id === 'profundidad' && isCurrent) {
    return (
      <>
        <svg className="tc-art" viewBox="0 0 100 76" aria-hidden="true">
          <path d="M44 18V6h14v4H50v8M34 18h28v12H34ZM8 46 0 34v24Z" fill="#D9402A" />
          <ellipse cx="50" cy="46" rx="42" ry="22" fill="#D9402A" />
          <circle cx="52" cy="46" r="17" fill="#FFF4DC" />
        </svg>
        <span className="tc-n">{number}</span>
      </>
    );
  }
  return label;
}

// El tramo entre este nodo y el siguiente, en los temas con línea
// dibujada. Ocupa el alto real de la fila (que depende de cuánto mida el
// título, las emociones, etc.): el dibujo se estira a lo alto y el grosor
// del trazo no, por `non-scaling-stroke`.
export function Segment({ theme, i, total, colored }) {
  if (!theme.rail) return null;
  const { w, xs, straight } = theme.rail;
  const from = xs[i % xs.length];
  const to = i === total - 1 ? finX(theme) : xs[(i + 1) % xs.length];
  const d = straight ? `M${from} 0L${to} 100` : `M${from} 0C${from} 50 ${to} 50 ${to} 100`;
  return (
    <svg className={`tc-seg${colored ? ' is-on' : ''}`} style={{ width: w }} viewBox={`0 0 ${w} 100`} preserveAspectRatio="none" aria-hidden="true">
      <path className="l1" d={d} /><path className="l2" d={d} /><path className="l3" d={d} />
    </svg>
  );
}

function finX(theme) {
  return { curva: 44, mapa: 64, pista: 60, jardin: 78 }[theme.id] ?? theme.rail.xs[0];
}

// El número grande o el dibujo que acompaña al "Fin" de cada tema.
export function FinArt({ theme, isOn }) {
  if (theme.id === 'curva') {
    const d = 'M44 0V60A60 60 0 0 0 164 60A52 52 0 0 0 140 14';
    return (
      <svg className={`tc-fin-art tc-seg${isOn ? ' is-on' : ''}`} viewBox="0 0 190 150" aria-hidden="true">
        <path className="l1" d={d} /><path className="l2" d={d} /><path className="l3" d={d} />
      </svg>
    );
  }
  if (theme.id === 'mapa') {
    return (
      <svg className="tc-fin-art" viewBox="0 0 52 52" stroke={isOn ? '#D9381E' : '#14342B'} strokeWidth="11" strokeLinecap="square" aria-hidden="true">
        <path d="M10 10 42 42M42 10 10 42" />
      </svg>
    );
  }
  if (theme.id === 'jardin') {
    return <svg className="tc-fin-art" viewBox="-24 -24 48 48" aria-hidden="true"><Flower petals={isOn ? '#D8345F' : '#C9B8E4'} center="#FFC93F" /></svg>;
  }
  if (theme.id === 'ventanas') {
    return (
      <svg className="tc-fin-art" viewBox="0 0 150 176" aria-hidden="true">
        <path d="M4 176V78a71 71 0 0 1 142 0v98Z" fill={isOn ? '#FFC24A' : '#17122B'} stroke="#120D22" strokeWidth="7" />
      </svg>
    );
  }
  if (theme.id === 'profundidad') {
    return (
      <svg className="tc-fin-art" viewBox="0 0 390 90" preserveAspectRatio="none" aria-hidden="true">
        <path d="M0 50C60 20 110 30 160 48s110 26 230-14v56H0Z" fill={isOn ? '#FFD98A' : '#4A4436'} />
        <path d="M300 42c-6-20 6-24 2-40M312 40c0-16 12-18 10-32M40 40c4-14-6-20 0-34" stroke="#2F7D76" strokeWidth="6" fill="none" strokeLinecap="round" />
      </svg>
    );
  }
  if (theme.id === 'juntos' || theme.id === 'lomos') {
    return <span className="tc-fin-art"><Icon name="book" size={28} /></span>;
  }
  return null;
}

const FIN_TEXT = {
  curva: 'Cierra el camino',
  lunas: 'Cuando amanece, termina el libro',
  pista: 'Aquí se cierra el caso',
  profundidad: 'En el fondo termina el libro',
};
export function finText(theme) {
  return FIN_TEXT[theme.id] ?? 'Aquí termina el libro';
}
