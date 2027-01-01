-- Libris — migración 075: el color del Perfil. Vacío = automático, según
-- la cuenta (src/lib/profileColors.js, que también tiene la lista de
-- colores). La política de siempre ya deja que cada quien edite solo el
-- suyo.
--
-- Se puede volver a correr sin romper nada.

alter table public.profiles add column if not exists profile_color text
  check (profile_color ~ '^[a-z]{1,20}$');
