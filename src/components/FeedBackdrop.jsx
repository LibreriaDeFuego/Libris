// El dibujo de fondo de las páginas de Inicio que no llevan foto. Los
// colores salen de las variables --p1/--p2/--p3 de cada página
// (feedPages.css). "slice" recorta el dibujo sin deformarlo en cualquier
// alto de pantalla.
const TEXT_SCENES = [
  // Una lámpara encendida
  <g key="lampara">
    <path d="M195 0v56" stroke="var(--p3)" strokeWidth="5" />
    <path className="fd-light" d="M130 150c0-60 26-94 65-94s65 34 65 94z" fill="#FFC93F" />
    <path d="M130 150h130l170 624H-40z" fill="var(--p2)" />
  </g>,
  // El mar
  <g key="mar">
    <path d="M0 190q49-34 98 0t98 0 98 0 98 0v584H0z" fill="var(--p2)" />
    <path d="M0 540q49-34 98 0t98 0 98 0 98 0v240H0z" fill="var(--p3)" />
  </g>,
  // Una ventana de noche
  <g key="ventana">
    <path d="M44 774V300a151 151 0 0 1 302 0v474z" fill="var(--p2)" />
    <circle className="fd-light" cx="284" cy="238" r="30" fill="#FFD98A" />
    <path d="M0 640c110-52 260-40 390-4v138H0z" fill="var(--p3)" />
  </g>,
];

export const TEXT_SCENE_COUNT = TEXT_SCENES.length;

export function FeedBackdrop({ type, scene = 0 }) {
  return (
    <svg className="fd-backdrop" aria-hidden viewBox="0 0 390 774" preserveAspectRatio="xMidYMin slice">
      {type === 'quote' && (
        <>
          <circle className="fd-light" cx="300" cy="146" r="62" fill="var(--p4)" />
          <path d="M0 470c90-74 160-80 240-40s110 20 150-6v350H0z" fill="var(--p2)" />
          <path d="M0 560c110-60 250-40 390-6v220H0z" fill="var(--p3)" />
        </>
      )}
      {type === 'voice' && (
        <g fill="none" stroke="var(--p2)" strokeWidth="44">
          <circle cx="195" cy="330" r="150" />
          <circle cx="195" cy="330" r="238" opacity=".6" />
          <circle cx="195" cy="330" r="326" opacity=".35" />
        </g>
      )}
      {type === 'text' && TEXT_SCENES[scene % TEXT_SCENES.length]}
    </svg>
  );
}
