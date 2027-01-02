// La lámpara y los adornos del librero. Son dibujos sueltos que toman los
// colores de la biblioteca. Para sumar uno: dibujarlo acá, apoyado en el
// borde de abajo de su SVG, y agregarlo a ORNAMENTS (src/lib/libraryDecor.js).
const plain = { 'aria-hidden': true, focusable: false };
// El ancho del dibujo, en proporción al de un libro (--col).
const size = (width) => ({ className: 'lb-ornament', style: { '--w': Math.min(width / 110, 0.98) } });

export function Lamp() {
  return (
    <svg {...plain} className="lb-lamp" viewBox="0 0 92 112">
      <path d="M46 0v58" stroke="var(--pf-accent)" strokeWidth="3" />
      <path d="M46 52C20 52 2 72 0 96h92c-2-24-20-44-46-44z" fill="var(--pf-accent)" />
      <circle cx="46" cy="98" r="12" fill="var(--cream)" />
    </svg>
  );
}

function Cat() {
  return (
    <svg {...plain} {...size(106)} viewBox="0 0 106 120">
      <path d="M84 112c22-10 18-44 4-50" fill="none" stroke="var(--cream)" strokeWidth="11" strokeLinecap="round" />
      <path d="M20 120c-4-40 8-62 30-62s38 24 36 62z" fill="var(--cream)" />
      <path d="M20 20 28 2l16 12h14L74 2l6 20c4 26-8 42-30 42S14 46 20 20z" fill="var(--cream)" />
      <g fill="var(--pf-ink)"><ellipse cx="37" cy="36" rx="6" ry="7" /><ellipse cx="63" cy="36" rx="6" ry="7" /></g>
      <path d="M37 31v10M63 31v10" stroke="var(--cream)" strokeWidth="2.5" />
      <path d="m46 47 4 4 4-4z" fill="#FF7A8C" />
    </svg>
  );
}

function Plant() {
  const sides = 'M46 92C18 84 6 60 10 34c22 6 36 28 36 58zM46 92c28-8 40-32 36-58-22 6-36 28-36 58z';
  const middle = 'M46 94C30 66 32 28 46 4c14 24 16 62 0 90z';
  return (
    <svg {...plain} {...size(92)} viewBox="0 0 92 128">
      <path d={sides} fill="var(--pf-line)" /><path d={sides} fill="var(--cream)" opacity=".4" />
      <path d={middle} fill="var(--pf-line)" /><path d={middle} fill="var(--cream)" opacity=".66" />
      <path d="M46 92V20" stroke="var(--pf-bg)" strokeWidth="2" />
      <path d="M20 88h52l-7 40H27z" fill="var(--cream)" />
      <path d="M17 84h58v12H17z" fill="var(--pf-accent)" />
    </svg>
  );
}

function Cactus() {
  return (
    <svg {...plain} {...size(88)} viewBox="0 0 88 128">
      <path d="M44 92V26" stroke="var(--leaf)" strokeWidth="26" strokeLinecap="round"/>
      <path d="M44 66H18V46M44 56h27V34" fill="none" stroke="var(--leaf)" strokeWidth="13" strokeLinecap="round" strokeLinejoin="round"/>
      <path d="M38 84V24M50 84V24" stroke="var(--pf-bg)" strokeWidth="2" strokeDasharray="3 6"/>
      <path d="M44 15C36 14 33 8 35 1l5 4 4-5 4 5 5-4c2 7-1 13-9 14z" fill="var(--pf-accent)"/>
      <g transform="translate(14 0)">
      <path d="M4 88h52l-7 40H11z" fill="var(--cream)"/>
      <path d="M1 84h58v12H1z" fill="var(--pf-accent)"/></g>
    </svg>
  );
}

function Monstera() {
  return (
    <svg {...plain} {...size(108)} viewBox="0 0 108 130">
      <path d="M54 92C50 70 36 60 30 52M54 92c2-26 2-40 2-46M54 92c6-20 18-26 26-32" fill="none" stroke="var(--leaf)" strokeWidth="4"/>
      <g transform="translate(31 58) rotate(-38) scale(0.72)">
      <path d="M0 0C-26 0-32-26-22-40-14-52-4-52 0-58 4-52 14-52 22-40 32-26 26 0 0 0z" fill="var(--leaf)"/>
      <path d="M0 2v-50M-2-12l-26-4M2-12l26-4M-2-26l-24-10M2-26l24-10" stroke="var(--pf-bg)" strokeWidth="4" fill="none"/></g>
      <g transform="translate(79 64) rotate(42) scale(0.68)">
      <path d="M0 0C-26 0-32-26-22-40-14-52-4-52 0-58 4-52 14-52 22-40 32-26 26 0 0 0z" fill="var(--leaf)"/>
      <path d="M0 2v-50M-2-12l-26-4M2-12l26-4M-2-26l-24-10M2-26l24-10" stroke="var(--pf-bg)" strokeWidth="4" fill="none"/></g>
      <g transform="translate(56 54) rotate(4) scale(0.9)">
      <path d="M0 0C-26 0-32-26-22-40-14-52-4-52 0-58 4-52 14-52 22-40 32-26 26 0 0 0z" fill="var(--leaf-light)"/>
      <path d="M0 2v-50M-2-12l-26-4M2-12l26-4M-2-26l-24-10M2-26l24-10" stroke="var(--pf-bg)" strokeWidth="4" fill="none"/></g>
      <g transform="translate(0 2)">
      <g transform="translate(24 0)">
      <path d="M4 88h52l-7 40H11z" fill="var(--cream)"/>
      <path d="M1 84h58v12H1z" fill="var(--pf-accent)"/></g></g>
    </svg>
  );
}

function Bust() {
  return (
    <svg {...plain} {...size(92)} viewBox="0 0 92 130">
      <path d="M20 112h52v18H20z" fill="var(--pf-accent)"/>
      <path d="M14 106h64v8H14z" fill="var(--pf-accent)"/>
      <path d="M8 106c0-18 12-24 28-28V64h20v14c16 4 28 10 28 28z" fill="var(--cream)"/>
      <path d="M36 70c6 6 14 6 20 0v9c-6 6-14 6-20 0zM18 106c2-10 10-14 20-16M74 106c-2-12-14-16-30-8" fill="none" stroke="var(--pf-ink)" strokeOpacity=".3" strokeWidth="2.5"/>
      <path d="M26 32C26 14 34 8 46 8s20 6 20 24c0 22-8 38-20 38S26 54 26 32z" fill="var(--cream)"/>
      <g fill="var(--leaf-light)">
      <circle cx="30" cy="20" r="9"/>
      <circle cx="41" cy="11" r="10"/>
      <circle cx="54" cy="11" r="10"/>
      <circle cx="63" cy="21" r="9"/>
      <circle cx="25" cy="32" r="7"/>
      <circle cx="67" cy="33" r="7"/>
      <circle cx="47" cy="19" r="8"/></g>
      <path d="M33 38c3-2 7-2 9 0M50 38c3-2 7-2 9 0M46 39l-3 13h6M40 59c4 3 8 3 12 0" fill="none" stroke="var(--pf-ink)" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function Typewriter() {
  return (
    <svg {...plain} {...size(118)} viewBox="0 0 118 104">
      <path d="M34 2h50v44H34z" fill="var(--cream)"/>
      <path d="M42 12h34M42 20h34M42 28h22" stroke="var(--pf-ink)" strokeWidth="2.5"/>
      <path d="M8 38h102v12H8z" fill="var(--pf-ink)"/>
      <path d="M2 36h8v16H2zM108 36h8v16h-8z" fill="var(--leaf-light)"/>
      <path d="M18 46h82l6 24 10 34H2l10-34z" fill="var(--pf-accent)"/>
      <path d="M32 52h54v9H32z" fill="var(--pf-ink)" opacity=".85"/>
      <g fill="var(--cream)"><circle cx="29" cy="72" r="4.2"/><circle cx="41" cy="72" r="4.2"/><circle cx="53" cy="72" r="4.2"/><circle cx="65" cy="72" r="4.2"/><circle cx="77" cy="72" r="4.2"/><circle cx="89" cy="72" r="4.2"/><circle cx="23" cy="83" r="4.2"/><circle cx="35" cy="83" r="4.2"/><circle cx="47" cy="83" r="4.2"/><circle cx="59" cy="83" r="4.2"/><circle cx="71" cy="83" r="4.2"/><circle cx="83" cy="83" r="4.2"/><circle cx="95" cy="83" r="4.2"/><circle cx="29" cy="94" r="4.2"/><circle cx="41" cy="94" r="4.2"/><circle cx="53" cy="94" r="4.2"/><circle cx="65" cy="94" r="4.2"/><circle cx="77" cy="94" r="4.2"/><circle cx="89" cy="94" r="4.2"/></g>
    </svg>
  );
}

const DRAWINGS = { gato: Cat, planta: Plant, cactus: Cactus, monstera: Monstera, busto: Bust, maquina: Typewriter };

export function Ornament({ id }) {
  const Drawing = DRAWINGS[id];
  return Drawing ? <Drawing /> : null;
}
