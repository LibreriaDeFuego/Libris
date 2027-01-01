import { Icon } from '@/design-system/components/core/Icon.jsx';

// Los dibujos de cada tema de "Tu camino": el nodo de cada capítulo, el
// camino que los une y el cierre del libro. Nada de acá toca datos ni
// acciones; recibe en qué estado está el capítulo y dibuja. Los colores y
// tamaños viven en chapterThemes.css; los dibujos fijos, en public/temas/.

// La luna crece a medida que avanza el libro: un hilo en el primer
// capítulo, llena en el último.
function moonPath(i, total) {
  const k = Math.cos((Math.PI * (i + 1)) / total);
  return `M0,-20 A20,20 0 0 1 0,20 A${(Math.abs(k) * 20).toFixed(2)},20 0 0 ${k > 0 ? 0 : 1} 0,-20Z`;
}

// Las variables de CSS que dependen de QUÉ capítulo es, no de su estado.
export function rowVars(theme, i, total) {
  // Cada curva tapa el comienzo de la siguiente.
  if (theme.id === 'curva') return { '--z': total - i };
  // Las lunas dibujan un arco suave en el cielo.
  if (theme.id === 'lunas') return { '--mx': `${Math.round(Math.sin((Math.PI * (i % 9)) / 8) * 22)}px` };
  return undefined;
}

// Lo que va dentro del nodo. Por default, el número, o un visto si ya lo
// leíste (qué se ve de los dos lo decide el CSS de cada tema).
export function NodeArt({ theme, i, total, number }) {
  if (theme.id === 'lunas') {
    const clip = `tc-luna-${i}`;
    return (
      <svg className="tc-art" viewBox="-21 -21 42 42" aria-hidden="true">
        <clipPath id={clip}><path d={moonPath(i, total)} /></clipPath>
        <circle className="tc-moon-dark" r="20" />
        <g className="tc-moon-lit" clipPath={`url(#${clip})`}>
          <circle r="20" fill="#F3E9B8" />
          <image href="/temas/fondo-luna.svg" x="-20" y="-20" width="40" height="40" />
        </g>
      </svg>
    );
  }
  return (
    <>
      <span className="tc-n" data-len={Math.min(3, String(number).length)}>{number}</span>
      <span className="tc-check"><Icon name="check" size={20} strokeWidth={3.4} /></span>
    </>
  );
}

// El tramo de camino que rodea a este capítulo (solo La curva): tres
// franjas que doblan a un lado y al otro, según `data-side` de la fila.
export function PathBend({ theme, colored }) {
  if (theme.id !== 'curva') return null;
  return <span className={`tc-bend${colored ? ' is-on' : ''}`} aria-hidden="true"><i /><i /><i /></span>;
}

// El dibujo que acompaña al "Fin".
export function FinArt({ theme }) {
  if (theme.id !== 'lunas') return null;
  return (
    <svg className="tc-fin-art" viewBox="0 0 390 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <g className="tc-sun"><circle cx="195" cy="208" r="118" fill="#FFE296" opacity=".22" /><circle cx="195" cy="208" r="104" fill="#FFE296" opacity=".3" /><circle cx="195" cy="208" r="90" fill="#FFDF8C" /></g>
      <path d="M0 190C50 160 96 156 150 182S262 222 390 164V330H0Z" fill="#8C6A94" />
      <path d="M0 234C70 196 130 214 190 234S312 250 390 208V330H0Z" fill="#4B3F78" />
      <path d="M0 268C80 242 170 280 240 270S340 252 390 260V330H0Z" fill="#141B4C" />
      <path d="M318 262l5-52h14l5 52ZM321 211v-13h18v13M318 198l12-11 12 11Z" fill="#141B4C" />
      <rect x="325" y="200" width="10" height="9" fill="#FFE9A8" />
    </svg>
  );
}

const FIN_TEXT = {
  curva: 'Aquí cierra el camino',
  lunas: 'Cuando amanece, termina el libro',
};
export function finText(theme) {
  return FIN_TEXT[theme.id] ?? 'Aquí termina el libro';
}
