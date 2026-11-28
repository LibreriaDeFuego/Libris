// Las emociones de capítulo (migración 067, ampliadas en la 068, la
// 069 y la 070) — una por persona por capítulo, nunca más de una;
// tocar la que ya tenías puesta la saca. El mismo peso visual para
// todas a propósito: "lo dejé aquí" no avisa nada grave, es solo una
// marca más entre las demás.
//
// "verb" arma la burbuja en tercera persona para quien NO la puso —
// "A Camila le {verb}", "A Camila y a Javier les {verb}", "Te {verb} a
// ti y a Camila" si vos también la pusiste. "lo_deje" no entra en ese
// molde (el sujeto hace la acción, no "le pasa algo a alguien") —
// tiene su propio armado en sentenceFor, más abajo.
// Agrupadas por familia — antes quedaban en el orden en que se fueron
// sumando de a tandas, sin ningún criterio; así, las parecidas caen
// cerca en el selector en vez de salteadas por toda la grilla.
export const CHAPTER_BADGE_TYPES = [
  // Atrapante
  { kind: 'engancho', emoji: '🪝', label: 'Me enganchó', bg: '#FFD2C4', text: '#9A3F12', verb: 'enganchó' },
  { kind: 'encanto', emoji: '👏', label: 'Me encantó', bg: '#FFF0C2', text: '#7A5B00', verb: 'encantó' },
  { kind: 'cinematico', emoji: '🍿', label: 'Muy cinematográfico', bg: '#FFE8C2', text: '#7A5000', verb: 'pareció muy cinematográfico' },
  { kind: 'adrenalina', emoji: '🔥', label: 'Me subió la adrenalina', bg: '#FFDCD2', text: '#9A3012', verb: 'subió la adrenalina' },
  { kind: 'magia', emoji: '✨', label: 'Me pareció mágico', bg: '#F0E6FA', text: '#5A3C82', verb: 'pareció mágico' },
  { kind: 'admiracion', emoji: '🤩', label: 'Me deslumbró', bg: '#FFF4B8', text: '#7A6400', verb: 'deslumbró' },
  { kind: 'ingenio', emoji: '😏', label: 'Qué ingenioso', bg: '#E6EFFA', text: '#2F5080', verb: 'pareció ingenioso' },
  { kind: 'personaje', emoji: '🎭', label: 'Qué personaje', bg: '#F5E0EA', text: '#7A3058', verb: 'pareció un gran personaje' },
  { kind: 'intriga', emoji: '🧐', label: 'Me dejó con la duda', bg: '#E0ECE0', text: '#3C5E3C', verb: 'dejó con la duda' },
  // Humor
  { kind: 'risa', emoji: '😂', label: 'Me hizo reír', bg: '#FFE9A8', text: '#7A5300', verb: 'hizo reír' },
  { kind: 'sonrisa', emoji: '🤭', label: 'Me hizo sonreír', bg: '#FFF2D6', text: '#8A6A1E', verb: 'hizo sonreír' },
  // Amor y conexión
  { kind: 'enamoro', emoji: '😍', label: 'Me enamoré', bg: '#FFD9E6', text: '#9A2F55', verb: 'enamoró' },
  { kind: 'ternura', emoji: '🥰', label: 'Me dio ternura', bg: '#FFE0EC', text: '#9A3F6B', verb: 'dio ternura' },
  { kind: 'alma', emoji: '🫶', label: 'Me llegó al alma', bg: '#FFE0E0', text: '#8A3030', verb: 'llegó al alma' },
  { kind: 'complicidad', emoji: '🤝', label: 'Me hizo sentir cómplice', bg: '#E0F0EA', text: '#2E6B52', verb: 'hizo sentir cómplice' },
  { kind: 'identificacion', emoji: '🪞', label: 'Me identifiqué', bg: '#EDE6F5', text: '#5A3C8A', verb: 'identificó' },
  // Emoción positiva y calma
  { kind: 'conmovio', emoji: '🥹', label: 'Me emocionó', bg: '#FBE2D8', text: '#8C4A36', verb: 'emocionó' },
  { kind: 'orgullo', emoji: '🫡', label: 'Me hizo sentir orgullo', bg: '#FFF0D0', text: '#7A5A1E', verb: 'hizo sentir orgullo' },
  { kind: 'inspiro', emoji: '💪', label: 'Me inspiró', bg: '#FFE6B0', text: '#7A5200', verb: 'inspiró' },
  { kind: 'alivio', emoji: '😅', label: 'Qué alivio', bg: '#DCF0E4', text: '#2E6B46', verb: 'dio alivio' },
  { kind: 'calma', emoji: '😌', label: 'Me relajó', bg: '#D6EEE8', text: '#2E6B5C', verb: 'relajó' },
  // Tristeza
  { kind: 'tristeza', emoji: '😔', label: 'Me dejó triste', bg: '#DCE4F0', text: '#3C5280', verb: 'dejó triste' },
  { kind: 'llanto', emoji: '😢', label: 'Me hizo llorar', bg: '#DCEAF5', text: '#2F5A78', verb: 'hizo llorar' },
  { kind: 'corazon_roto', emoji: '💔', label: 'Me rompió el corazón', bg: '#F6D7DC', text: '#8A3B49', verb: 'rompió el corazón' },
  { kind: 'nostalgia', emoji: '🥺', label: 'Me dio nostalgia', bg: '#F0DCE6', text: '#7A3C56', verb: 'dio nostalgia' },
  // Miedo, tensión y shock
  { kind: 'sorpresa', emoji: '😱', label: 'No lo vi venir', bg: '#DCD6F2', text: '#4B3D82', verb: 'sorprendió' },
  { kind: 'giro', emoji: '🤯', label: 'Me explotó la cabeza', bg: '#FFE3B0', text: '#8A5200', verb: 'explotó la cabeza' },
  { kind: 'shock', emoji: '🫨', label: 'Me dejó en shock', bg: '#E8D8F0', text: '#5A3080', verb: 'dejó en shock' },
  { kind: 'sin_palabras', emoji: '😶', label: 'Me dejó sin palabras', bg: '#E8E6E0', text: '#5A574E', verb: 'dejó sin palabras' },
  { kind: 'miedo', emoji: '😨', label: 'Me dio miedo', bg: '#E0DCEE', text: '#4A3B6B', verb: 'dio miedo' },
  { kind: 'escalofrios', emoji: '🥶', label: 'Me dio escalofríos', bg: '#D4E8F0', text: '#2C5E78', verb: 'dio escalofríos' },
  { kind: 'tension', emoji: '😬', label: 'Me tuvo en tensión', bg: '#FFE0D0', text: '#9A4A1E', verb: 'tuvo en tensión' },
  { kind: 'angustia', emoji: '😰', label: 'Me angustió', bg: '#DCE0F0', text: '#3C4A80', verb: 'angustió' },
  // Enojo y rechazo
  { kind: 'rabia', emoji: '😡', label: 'Me dio rabia', bg: '#FFD6CC', text: '#9A2E12', verb: 'dio rabia' },
  { kind: 'indignacion', emoji: '💢', label: 'Me indignó', bg: '#FFD8D8', text: '#8A2020', verb: 'indignó' },
  { kind: 'frustracion', emoji: '😤', label: 'Me frustró', bg: '#FFDCC2', text: '#8A4A12', verb: 'frustró' },
  { kind: 'asco', emoji: '🤢', label: 'Qué asco', bg: '#DCE8D0', text: '#4A5E2E', verb: 'dio asco' },
  { kind: 'verguenza_ajena', emoji: '🫣', label: 'Vergüenza ajena', bg: '#F4E3D3', text: '#7A5230', verb: 'dio vergüenza ajena' },
  { kind: 'incomodidad', emoji: '😖', label: 'Me incomodó', bg: '#E8E0D8', text: '#6B5230', verb: 'incomodó' },
  // Pensamiento y confusión
  { kind: 'reflexivo', emoji: '🤔', label: 'Me hizo pensar', bg: '#DCE8DC', text: '#3C5A3C', verb: 'hizo pensar' },
  { kind: 'confusion', emoji: '😵', label: 'No entendí nada', bg: '#E4DCF0', text: '#5A3C7A', verb: 'confundió' },
  // Negativas leves
  { kind: 'fome', emoji: '😴', label: 'Fome', bg: '#E4E3DE', text: '#5A5952', verb: 'pareció fome' },
  { kind: 'decepcion', emoji: '😕', label: 'Me decepcionó', bg: '#E8DCD0', text: '#6B4A2E', verb: 'decepcionó' },
  { kind: 'indiferencia', emoji: '🫥', label: 'Me dejó indiferente', bg: '#E8E8E4', text: '#6B6B64', verb: 'dejó indiferente' },
  // Especial — sin consecuencias, solo una marca
  { kind: 'lo_deje', emoji: '🏳️', label: 'Lo dejé aquí', bg: '#D7E3EE', text: '#3E5570', verb: null },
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
