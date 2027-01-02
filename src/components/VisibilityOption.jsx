// Quién ve un club: las tres opciones, con lo que ven los demás en cada una.
// Preferencias usa la descripción completa y "Crear club", la corta (`short`).
export const VISIBILITY_OPTIONS = [
  {
    value: 'publico',
    icon: 'eye',
    title: 'Abierto',
    short: 'Aparece en la búsqueda y cualquiera se une directo.',
    description: 'Los otros clubes ven el nombre del club y cuántos miembros tiene. Cualquiera se puede unir directo, sin pedir permiso. Los comentarios y el progreso siguen siendo privados.',
  },
  {
    value: 'solicitud',
    icon: 'user-check',
    title: 'Con solicitud',
    short: 'Aparece en la búsqueda. Un administrador acepta a cada persona.',
    description: 'Aparece en la búsqueda de clubes con su nombre, como uno abierto, pero para sumarse hay que mandar una solicitud que un administrador aprueba o rechaza. Los comentarios y el progreso siguen siendo privados.',
  },
  {
    value: 'privado',
    icon: 'eye-off',
    title: 'Privado',
    short: 'No aparece en la búsqueda. Se entra solo con el link de invitación.',
    description: 'Los otros clubes ven “Un club también está leyendo este libro”, sin el nombre. No aparece en la búsqueda — solo se entra con el link de invitación.',
  },
];
