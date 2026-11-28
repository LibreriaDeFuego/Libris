// Las emociones de capítulo (migración 067, ampliadas en la 068) — una
// por persona por capítulo, nunca más de una; tocar la que ya tenías
// puesta la saca. El mismo peso visual para todas a propósito: "lo dejé
// aquí" no avisa nada grave, es solo una marca más entre las demás.
//
// "verb" arma la burbuja en tercera persona para quien NO la puso —
// "A Camila le {verb}", "A Camila y a Javier les {verb}", "Te {verb} a
// ti y a Camila" si vos también la pusiste. "lo_deje" no entra en ese
// molde (el sujeto hace la acción, no "le pasa algo a alguien") —
// tiene su propio armado en sentenceFor, más abajo.
export const CHAPTER_BADGE_TYPES = [
  { kind: 'engancho', emoji: '🪝', label: 'Me enganchó', bg: '#FFD2C4', text: '#9A3F12', verb: 'enganchó' },
  { kind: 'corazon_roto', emoji: '💔', label: 'Me rompió el corazón', bg: '#F6D7DC', text: '#8A3B49', verb: 'rompió el corazón' },
  { kind: 'risa', emoji: '😂', label: 'Me hizo reír', bg: '#FFE9A8', text: '#7A5300', verb: 'hizo reír' },
  { kind: 'sorpresa', emoji: '😱', label: 'No lo vi venir', bg: '#DCD6F2', text: '#4B3D82', verb: 'sorprendió' },
  { kind: 'fome', emoji: '😴', label: 'Fome', bg: '#E4E3DE', text: '#5A5952', verb: 'pareció fome' },
  { kind: 'lo_deje', emoji: '🏳️', label: 'Lo dejé aquí', bg: '#D7E3EE', text: '#3E5570', verb: null },
  { kind: 'llanto', emoji: '😢', label: 'Me hizo llorar', bg: '#DCEAF5', text: '#2F5A78', verb: 'hizo llorar' },
  { kind: 'conmovio', emoji: '🥹', label: 'Me emocionó', bg: '#FBE2D8', text: '#8C4A36', verb: 'emocionó' },
  { kind: 'rabia', emoji: '😡', label: 'Me dio rabia', bg: '#FFD6CC', text: '#9A2E12', verb: 'dio rabia' },
  { kind: 'miedo', emoji: '😨', label: 'Me dio miedo', bg: '#E0DCEE', text: '#4A3B6B', verb: 'dio miedo' },
  { kind: 'giro', emoji: '🤯', label: 'Me explotó la cabeza', bg: '#FFE3B0', text: '#8A5200', verb: 'explotó la cabeza' },
  { kind: 'enamoro', emoji: '😍', label: 'Me enamoré', bg: '#FFD9E6', text: '#9A2F55', verb: 'enamoró' },
  { kind: 'verguenza_ajena', emoji: '🫣', label: 'Vergüenza ajena', bg: '#F4E3D3', text: '#7A5230', verb: 'dio vergüenza ajena' },
  { kind: 'reflexivo', emoji: '🤔', label: 'Me hizo pensar', bg: '#DCE8DC', text: '#3C5A3C', verb: 'hizo pensar' },
  { kind: 'encanto', emoji: '👏', label: 'Me encantó', bg: '#FFF0C2', text: '#7A5B00', verb: 'encantó' },
];

export function badgeTypeOf(kind) {
  return CHAPTER_BADGE_TYPES.find((b) => b.kind === kind) ?? null;
}

// "Camila" / "Camila y Javier" / "Camila, Javier y Ana".
function joinNames(names) {
  if (names.length <= 1) return names[0] ?? '';
  if (names.length === 2) return `${names[0]} y ${names[1]}`;
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`;
}

// La burbuja de un capítulo para UNA emoción — `names` son los demás
// (nunca incluye a quien mira, la propia ya se ve en el broche del
// nodo), `includesMe` dice si quien mira también la puso.
export function badgeSentence(kind, names, includesMe) {
  const type = badgeTypeOf(kind);
  if (!type) return '';

  if (kind === 'lo_deje') {
    if (includesMe && names.length > 0) return `Tú y ${joinNames(names)} lo dejaron aquí`;
    if (includesMe) return 'Tú lo dejaste aquí';
    if (names.length === 1) return `${names[0]} lo dejó aquí`;
    return `${joinNames(names)} lo dejaron aquí`;
  }

  if (includesMe && names.length > 0) return `Te ${type.verb} a ti y a ${joinNames(names)}`;
  if (includesMe) return `Te ${type.verb}`;
  if (names.length === 1) return `A ${names[0]} le ${type.verb}`;
  return `A ${joinNames(names)} les ${type.verb}`;
}
