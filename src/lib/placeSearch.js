// Cómo se leen los resultados de Nominatim (src/app/actions/places.js).

const MINOR = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 'av', 'avda', 'avenida', 'calle', 'pje', 'pasaje', 'psje']);

const wordsOf = (text) => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').match(/[a-z0-9]+/g) ?? [];

const keyWords = (text) => wordsOf(text).filter((word) => !MINOR.has(word) && !/^\d/.test(word));

// Un resultado sirve si tiene TODAS las palabras que se escribieron (la
// última puede ir a medias). Nominatim completa con parecidos: sin esto,
// "Librería de Fuego" traía "Tierra de Fuego, Madrid". Lo que va después de
// una coma (la comuna) no cuenta, porque el mapa a veces le pone otra, ni
// los números, porque muchas calles están sin los suyos.
function matches(query, item) {
  const found = wordsOf(item.display_name);
  return keyWords(query.split(',')[0])
    .every((word) => found.some((f) => f.startsWith(word)));
}

// "Nombre, calle y número, barrio, ciudad" en vez de la dirección completa
// con región, código postal y país. Si la calle está sin número, se
// conserva el que se escribió. El local que hay en esa dirección no se
// nombra si no era lo que se buscaba.
function shortLabel(query, { name, display_name: full, address = {} }) {
  const typed = query.match(/\s(\d{1,5}[a-z]?)(?=\s|,|$)/i)?.[1];
  const number = address.house_number ?? typed;
  const street = address.road && (number ? `${address.road} ${number}` : address.road);
  const city = address.city ?? address.town ?? address.village ?? address.municipality;
  const asked = name !== address.road && (!street || keyWords(query).some((word) => wordsOf(name ?? '').some((f) => f.startsWith(word))));
  const parts = [asked && name, street, address.suburb ?? address.neighbourhood, city].filter(Boolean);
  return parts.length > 1 ? [...new Set(parts)].join(', ') : full;
}

export function toSuggestions(query, results) {
  const labels = results.filter((item) => matches(query, item)).map((item) => shortLabel(query, item));
  return [...new Set(labels)].slice(0, 4).map((label) => ({ id: label, label }));
}
