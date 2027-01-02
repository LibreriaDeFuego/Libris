// Los adornos del librero (BibliotecaScreen.jsx). Son dibujos sueltos que
// toman los colores de la biblioteca: para sumar una planta o una escultura
// alcanza con otro componente acá, apoyado en el borde de abajo de su SVG.
const plain = { 'aria-hidden': true, focusable: false };

export function Lamp() {
  return (
    <svg {...plain} className="lb-lamp" viewBox="0 0 92 112">
      <path d="M46 0v58" stroke="var(--pf-accent)" strokeWidth="3" />
      <path d="M46 52C20 52 2 72 0 96h92c-2-24-20-44-46-44z" fill="var(--pf-accent)" />
      <circle cx="46" cy="98" r="12" fill="var(--cream)" />
    </svg>
  );
}

export function Cat() {
  return (
    <svg {...plain} className="lb-cat" viewBox="0 0 106 120">
      <path d="M84 112c22-10 18-44 4-50" fill="none" stroke="var(--cream)" strokeWidth="11" strokeLinecap="round" />
      <path d="M20 120c-4-40 8-62 30-62s38 24 36 62z" fill="var(--cream)" />
      <path d="M20 20 28 2l16 12h14L74 2l6 20c4 26-8 42-30 42S14 46 20 20z" fill="var(--cream)" />
      <g fill="var(--pf-ink)"><ellipse cx="37" cy="36" rx="6" ry="7" /><ellipse cx="63" cy="36" rx="6" ry="7" /></g>
      <path d="M37 31v10M63 31v10" stroke="var(--cream)" strokeWidth="2.5" />
      <path d="m46 47 4 4 4-4z" fill="#FF7A8C" />
    </svg>
  );
}

export function Plant() {
  const sides = 'M46 92C18 84 6 60 10 34c22 6 36 28 36 58zM46 92c28-8 40-32 36-58-22 6-36 28-36 58z';
  const middle = 'M46 94C30 66 32 28 46 4c14 24 16 62 0 90z';
  return (
    <svg {...plain} className="lb-plant" viewBox="0 0 92 128">
      <path d={sides} fill="var(--pf-line)" /><path d={sides} fill="var(--cream)" opacity=".4" />
      <path d={middle} fill="var(--pf-line)" /><path d={middle} fill="var(--cream)" opacity=".66" />
      <path d="M46 92V20" stroke="var(--pf-bg)" strokeWidth="2" />
      <path d="M20 88h52l-7 40H27z" fill="var(--cream)" />
      <path d="M17 84h58v12H17z" fill="var(--pf-accent)" />
    </svg>
  );
}
