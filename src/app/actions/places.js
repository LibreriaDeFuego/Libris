'use server';

import { headers } from 'next/headers';
import { toSuggestions } from '@/lib/placeSearch';

// Autocompletado de direcciones para "Próxima reunión" (PreferenciasScreen),
// vía la búsqueda pública de Nominatim (OpenStreetMap) — sin API key, mismo
// espíritu que googleMapsUrl() en meetingFormat.js: no hacía falta meterse
// con la API de Google (billing, cuota) solo para sugerir direcciones
// mientras se escribe. Nominatim pide un User-Agent propio y como máximo
// ~1 solicitud por segundo; el cliente debouncea antes de llamar a esto,
// así que en el uso normal de la app queda lejos de ese límite.
//
// Busca solo en el país de quien escribe (el que informa Vercel con cada
// visita; Chile si no viene) y descarta lo que no se parece a lo escrito.
export async function searchPlaces(query) {
  const q = query?.toString().trim();
  if (!q || q.length < 3) return [];

  const country = ((await headers()).get('x-vercel-ip-country') ?? 'CL').toLowerCase();
  const params = new URLSearchParams({ format: 'json', addressdetails: '1', limit: '10', countrycodes: country, 'accept-language': 'es', q });
  const url = `https://nominatim.openstreetmap.org/search?${params}`;

  try {
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Libris-app/1.0 (club de lectura; sin contacto público)' },
    });
    if (!res.ok) return [];
    return toSuggestions(q, await res.json());
  } catch {
    // Sin conexión, Nominatim caído, etc. — quien escribe puede seguir
    // tipeando la dirección a mano, el campo no depende de esto.
    return [];
  }
}
