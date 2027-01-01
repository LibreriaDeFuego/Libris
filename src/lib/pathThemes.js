// Los temas de "Tu camino" (migración 073). Un tema cambia SOLO el aspecto:
// los capítulos, los botones y lo que hace cada uno son los mismos en todos
// (ChapterPath.jsx). Para sumar uno: una entrada acá, su bloque en
// chapterThemes.css, su miniatura en public/temas/ y, si lleva un dibujo
// propio, su caso en ChapterPathArt.jsx.
//
// Hubo 17; se dejaron estos 4 (rediseñados) y se irán sumando de a poco. Si
// alguien había elegido uno que ya no está, ve el del club o El índice.
export const PATH_THEMES = [
  { id: 'indice', name: 'El índice', hint: 'Para cualquier libro', font: 'Libre+Caslon+Display&family=Libre+Caslon+Text:ital@0;1&family=Libre+Franklin:wght@400..800' },
  { id: 'curva', name: 'La curva', hint: 'El trazo de Libris', font: 'Caprasimo&family=Outfit:wght@400..800' },
  { id: 'lunas', name: 'Las lunas', hint: 'Para leer de noche', font: 'Gloock&family=Figtree:wght@400..800' },
  { id: 'ficha', name: 'La ficha', hint: 'Clásicos de biblioteca', font: 'Courier+Prime:wght@400;700&family=Nothing+You+Could+Do' },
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
