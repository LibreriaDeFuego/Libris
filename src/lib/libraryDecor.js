// Lo que se puede elegir en "Decorar mi biblioteca". Lo primero de cada
// lista es lo que ve quien no ha elegido. Los papeles y las repisas se
// dibujan en libraryPage.css ([data-paper], [data-shelf]) y los adornos en
// libraryOrnaments.jsx.
export const PAPERS = [
  { id: 'liso', name: 'Liso' },
  { id: 'abanicos', name: 'Abanicos' },
  { id: 'botanico', name: 'Botánico' },
  { id: 'lunas', name: 'Noche de lunas' },
  { id: 'copihues', name: 'Copihues' },
];

export const SHELVES = [
  { id: 'clasica', name: 'Clásica' },
  { id: 'madera', name: 'Madera' },
  { id: 'mensulas', name: 'Con ménsulas' },
  { id: 'moldura', name: 'Moldura' },
];

export const ORNAMENTS = [
  { id: 'gato', name: 'Gato' },
  { id: 'planta', name: 'Planta' },
  { id: 'cactus', name: 'Cactus' },
  { id: 'monstera', name: 'Monstera' },
  { id: 'busto', name: 'Busto clásico' },
  { id: 'maquina', name: 'Máquina de escribir' },
];

const isIn = (list, id) => list.some((item) => item.id === id);

// Dos adornos distintos y de la lista.
const areOrnaments = (ids) => Array.isArray(ids) && ids.length === 2 && ids[0] !== ids[1] && ids.every((id) => isIn(ORNAMENTS, id));

export const isLibraryDecor = ({ paper, shelf, ornaments }) => isIn(PAPERS, paper) && isIn(SHELVES, shelf) && areOrnaments(ornaments);

// Aparte del resto del perfil: si la migración 076 todavía no corrió, la
// biblioteca se ve como siempre y no ofrece "Decorar".
export async function getLibraryDecor(supabase, profileId) {
  const { data, error } = await supabase.from('profiles').select('library_paper, library_shelf, library_ornaments').eq('id', profileId).maybeSingle();
  const chosen = areOrnaments(data?.library_ornaments);
  return {
    paper: isIn(PAPERS, data?.library_paper) ? data.library_paper : PAPERS[0].id,
    shelf: isIn(SHELVES, data?.library_shelf) ? data.library_shelf : SHELVES[0].id,
    ornaments: chosen ? data.library_ornaments : [ORNAMENTS[0].id, ORNAMENTS[1].id],
    choseOrnaments: chosen,
    canDecorate: !error,
  };
}
