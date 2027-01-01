// Los temas de "Tu camino" (migración 073). Un tema cambia SOLO el aspecto:
// los capítulos, los botones y lo que hace cada uno son los mismos en todos
// (ChapterPath.jsx). Para sumar uno: una entrada acá, su bloque en
// chapterThemes.css, su miniatura en public/temas/ y, si el nodo lleva un
// dibujo propio, su caso en ChapterPathArt.jsx.
//
// `rail`: solo los temas donde el camino es una línea dibujada que une los
// nodos. `w` es el ancho reservado a la izquierda y `xs` dónde cae cada
// nodo (px), en ciclo si el libro tiene más capítulos que posiciones.
export const PATH_THEMES = [
  { id: 'indice', name: 'El índice', hint: 'Para cualquier libro', font: 'Libre+Caslon+Display&family=Libre+Caslon+Text:ital@0;1&family=Libre+Franklin:wght@400..800' },
  { id: 'curva', name: 'La curva', hint: 'El trazo de Libris', font: 'Caprasimo&family=Outfit:wght@400..800', rail: { w: 140, xs: [44, 104] } },
  { id: 'portada', name: 'La portada', hint: 'El arte del libro, en grande', font: 'Alegreya:ital,wght@0,400..700;1,400..700&family=Alegreya+Sans:wght@400;500;700;800' },
  { id: 'lomos', name: 'La pila de lomos', hint: 'Un estante de colores', font: 'Archivo:wdth,wght@62..125,400..900' },
  { id: 'mapa', name: 'El mapa', hint: 'Viajes y crónicas', font: 'Public+Sans:wght@400..800&family=Rokkitt:wght@500..800', rail: { w: 138, xs: [58, 96, 48, 82, 62, 104, 70, 40, 90] } },
  { id: 'linea', name: 'La línea', hint: 'Historias de ciudad', font: 'Overpass:wght@400..900' },
  { id: 'lunas', name: 'Las lunas', hint: 'Para leer de noche', font: 'Gloock&family=Figtree:wght@400..800' },
  { id: 'ficha', name: 'La ficha', hint: 'Clásicos de biblioteca', font: 'Courier+Prime:wght@400;700' },
  { id: 'juntos', name: 'Juntos', hint: 'El club en primer plano', font: 'Bricolage+Grotesque:wght@400..800' },
  { id: 'acordeon', name: 'El acordeón', hint: 'Cuentos y novelas cortas', font: 'Big+Shoulders+Display:wght@700..900&family=Instrument+Sans:wght@400..700' },
  { id: 'ventanas', name: 'Las ventanas', hint: 'Terror', font: 'Grenze+Gotisch:wght@500..800&family=Grenze:wght@400;600;700' },
  { id: 'pista', name: 'La pista', hint: 'Policial', font: 'Special+Elite&family=Work+Sans:wght@400..800', rail: { w: 112, xs: [34, 66, 30, 70, 46, 72, 32, 64, 36], straight: true } },
  { id: 'jardin', name: 'El jardín', hint: 'Romance', font: 'Bodoni+Moda:ital,opsz,wght@1,6..96,500..700&family=Mulish:wght@400..800', rail: { w: 138, xs: [52, 92, 50, 94, 62, 96, 54, 90] } },
  { id: 'panel', name: 'El panel', hint: 'Ciencia ficción', font: 'Chakra+Petch:wght@400;600;700&family=Share+Tech+Mono' },
  { id: 'profundidad', name: 'La profundidad', hint: 'Aventura', font: 'Yeseva+One&family=Jost:wght@400..700' },
  { id: 'baraja', name: 'La baraja', hint: 'Fantasía', font: 'Abril+Fatface&family=Poppins:wght@400;500;600;700' },
  { id: 'cuaderno', name: 'El cuaderno', hint: 'Ensayo', font: 'Gochi+Hand&family=Nunito+Sans:wght@400..800' },
];

export const DEFAULT_PATH_THEME = 'indice';

export function isPathTheme(id) {
  return PATH_THEMES.some((t) => t.id === id);
}

export function pathThemeOf(id) {
  return PATH_THEMES.find((t) => t.id === id) ?? PATH_THEMES.find((t) => t.id === DEFAULT_PATH_THEME);
}

export function pathThemeFontUrl(theme) {
  return `https://fonts.googleapis.com/css2?family=${theme.font}&display=swap`;
}
