'use server';

import { revalidatePath } from 'next/cache';
import { RedirectType, redirect } from 'next/navigation';
import { createClient } from '@/lib/supabase/server';
import { requireUser } from '@/lib/requireUser';
import { isClubBanner, isMedal, isMount } from '@/lib/clubBanners';
import { friendlyDbError } from '@/lib/friendlyError';
import { storeBookCover } from '@/lib/bookCoverUpload';
import { orderChapters } from '@/lib/orderChapters';
import { isClubBookAdmin, logModerationDelete } from '@/lib/clubAdmin';
import { getChapterCommentCounts } from '@/lib/clubDetail';

const UUID_RE = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;
const MAX_CHAPTERS = 300;

// El formulario manda "publico", "solicitud" o "privado".
const VISIBILITY_TO_JOIN_MODE = { publico: 'open', solicitud: 'request', privado: 'invite' };

// Busca un libro por título y autor sin distinguir mayúsculas ni espacios de
// más; si no existe, lo crea. Devuelve { id } o { error }.
async function findOrCreateBook(supabase, title, author, coverUrl = null) {
  const { data: existing } = await supabase
    .from('books')
    .select('id')
    .ilike('title', title)
    .ilike('author', author)
    .limit(1)
    .maybeSingle();
  if (existing) return { id: existing.id };

  const { data: created, error } = await supabase
    .from('books')
    .insert(coverUrl ? { title, author, cover_url: coverUrl } : { title, author })
    .select('id')
    .single();
  if (error) return { error: friendlyDbError(error) };
  return { id: created.id, isNew: true };
}

// La foto de la portada que viene con "Crear club" y "Empezar un libro
// nuevo", si eligieron una.
async function uploadNewCover(supabase, formData) {
  const file = formData.get('cover');
  return file ? storeBookCover(supabase, 'libros-nuevos', file) : { url: null };
}

// Un libro que ya existía cambia de portada igual que desde Capítulos, y solo
// cuando el club ya lo tiene: el permiso exige administrar un club que lo lea.
// Si falla, lo demás ya está listo y la portada se puede subir después.
async function applyNewCover(supabase, book, url) {
  if (!url || book.isNew) return;
  const { error } = await supabase.from('books').update({ cover_url: url }).eq('id', book.id);
  if (error) console.error('applyNewCover:', error.message);
}

function chapterRows(clubBookId, from, count) {
  return Array.from({ length: count }, (_, i) => ({
    club_book_id: clubBookId,
    number: from + i,
    label: `Cap. ${from + i}`,
  }));
}

// Crea un club nuevo con su primer libro y sus capítulos, y hace administrador
// al que lo crea. No es atómico (son varios inserts) — aceptable para un MVP;
// si un paso falla, el club queda a medio armar y el usuario puede reintentar
// desde el onboarding (todavía no tiene libro activo => vuelve a ver el form).
export async function createClub(prevState, formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubName = formData.get('clubName')?.toString().trim();
  const bookTitle = formData.get('bookTitle')?.toString().trim();
  const bookAuthor = formData.get('bookAuthor')?.toString().trim();
  if (!clubName || !bookTitle || !bookAuthor) {
    return { error: 'Completa el nombre del club, el título y el autor.' };
  }

  const parsedChapters = parseInt(formData.get('chapterCount')?.toString() ?? '', 10);
  const chapterCount = Number.isFinite(parsedChapters)
    ? Math.min(Math.max(parsedChapters, 1), MAX_CHAPTERS)
    : 1;

  // Sin elección explícita, el club queda privado — más seguro que exponerlo
  // por accidente.
  const visibility = formData.get('visibility')?.toString();
  const joinMode = VISIBILITY_TO_JOIN_MODE[visibility] ?? 'invite';

  // El banderín se elige ahí mismo. Si no viene uno válido, el club parte con
  // el automático, como los que se crearon antes.
  const banner = { model: formData.get('bannerModel')?.toString(), color: formData.get('bannerColor')?.toString() };
  const bannerColumns = isClubBanner(banner) ? { banner_model: banner.model, banner_color: banner.color } : {};

  // La portada es opcional y se sube antes de crear nada: si falla, se puede
  // reintentar sin que quede un club a medio armar.
  const cover = await uploadNewCover(supabase, formData);
  if (cover.error) return { error: cover.error };

  const { data: club, error: clubError } = await supabase
    .from('clubs')
    .insert({ name: clubName, created_by: user.id, join_mode: joinMode, is_private: joinMode !== 'open', ...bannerColumns })
    .select('id')
    .single();
  if (clubError) return { error: friendlyDbError(clubError) };

  // Quien crea el club es su primer administrador — puede nombrar hasta 2 más.
  const { error: memberError } = await supabase
    .from('club_members')
    .insert({ club_id: club.id, profile_id: user.id, role: 'admin' });
  if (memberError) return { error: friendlyDbError(memberError) };

  // Reutilizamos el libro si ya existe con el mismo título y autor. Sin esto,
  // dos clubes leyendo "Rayuela" quedarían apuntando a dos filas distintas y
  // el descubrimiento social ("otros clubes leyendo lo mismo") nunca cruzaría.
  const book = await findOrCreateBook(supabase, bookTitle, bookAuthor, cover.url);
  if (book.error) return { error: book.error };

  const { data: clubBook, error: clubBookError } = await supabase
    .from('club_books')
    .insert({ club_id: club.id, book_id: book.id, is_active: true })
    .select('id')
    .single();
  if (clubBookError) return { error: friendlyDbError(clubBookError) };

  await applyNewCover(supabase, book, cover.url);

  const { error: chapterError } = await supabase
    .from('chapters')
    .insert(chapterRows(clubBook.id, 1, chapterCount));
  if (chapterError) return { error: friendlyDbError(chapterError) };

  revalidatePath('/', 'layout');
  redirect('/');
}

// Arranca un libro nuevo para el club — mismos tres campos que "Crear
// club" (título, autor, cantidad de capítulos). SIEMPRE pasa a ser el
// PRINCIPAL del club (el que se destaca en "Mis clubes de lectura" y el
// que abre "Tu camino" por default): desde la migración 062, el
// principal no es un flag que haya que mover — es, siempre, el libro
// ACTIVO con la fecha de ingreso más reciente (ver getPrincipalClubBook,
// activeClub.js), así que alcanza con insertar el club_book nuevo; ya
// nace siendo el principal, sin un paso aparte que pueda fallar o
// desincronizarse.
//
// A diferencia de como funcionaba antes de la migración 060 ("Empezar un
// libro nuevo" archivaba el que se dejaba), ACÁ NINGÚN LIBRO SE CIERRA:
// is_active del libro anterior ni se toca — sigue pudiendo comentarse y
// marcando progreso igual que siempre (aunque pasen años), solo que deja
// de ser el destacado y se ve desde "Otros libros del club".
//
// A diferencia de `addChapter` (que confía del todo en RLS), acá SÍ se
// chequea admin del lado del servidor — crear un libro nuevo para el
// club es bastante más grande que sumar un capítulo.
export async function startNewClubBook(prevState, formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const bookTitle = formData.get('bookTitle')?.toString().trim();
  const bookAuthor = formData.get('bookAuthor')?.toString().trim();
  if (!clubId || !bookTitle || !bookAuthor) {
    return { error: 'Completa el título y el autor del libro nuevo.' };
  }

  const { data: membership } = await supabase
    .from('club_members')
    .select('role')
    .eq('club_id', clubId)
    .eq('profile_id', user.id)
    .maybeSingle();
  if (membership?.role !== 'admin') {
    return { error: 'Solo un administrador puede empezar un libro nuevo.' };
  }

  const parsedChapters = parseInt(formData.get('chapterCount')?.toString() ?? '', 10);
  const chapterCount = Number.isFinite(parsedChapters)
    ? Math.min(Math.max(parsedChapters, 1), MAX_CHAPTERS)
    : 1;

  // Antes que lo demás: si la foto falla, se reintenta sin dejar nada a medias.
  const cover = await uploadNewCover(supabase, formData);
  if (cover.error) return { error: cover.error };

  const book = await findOrCreateBook(supabase, bookTitle, bookAuthor, cover.url);
  if (book.error) return { error: book.error };

  const { data: clubBook, error: clubBookError } = await supabase
    .from('club_books')
    .insert({ club_id: clubId, book_id: book.id, is_active: true })
    .select('id')
    .single();
  if (clubBookError) return { error: friendlyDbError(clubBookError) };

  await applyNewCover(supabase, book, cover.url);

  const { error: chapterError } = await supabase
    .from('chapters')
    .insert(chapterRows(clubBook.id, 1, chapterCount));
  if (chapterError) return { error: friendlyDbError(chapterError) };

  revalidatePath('/', 'layout');
  // "Volver" no regresa al formulario ya enviado.
  redirect(`/club/${clubId}`, RedirectType.replace);
}

// Elimina un libro del club por completo — a diferencia de "archivarlo"
// (que nunca se usa más, migración 063), esto borra de verdad la fila de
// club_books y, en cascada, todo lo que cuelga de ella: capítulos,
// volúmenes, progreso de lectura, comentarios y preguntas de capítulo
// (migración 065). Pensado para sacar un libro agregado por error — un
// título mal escrito, un duplicado — no para "cerrar" uno ya leído, que
// sigue siendo "Otros libros del club" para siempre. El libro principal
// se recalcula solo (es el activo con started_at más reciente, migración
// 062): si se borra el principal, el que sigue pasa a serlo sin que haga
// falta ningún paso aparte.
export async function deleteClubBook(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const clubBookId = formData.get('clubBookId')?.toString();
  if (!clubId || !clubBookId) return { error: 'Falta el libro.' };

  const { data: membership } = await supabase
    .from('club_members')
    .select('role')
    .eq('club_id', clubId)
    .eq('profile_id', user.id)
    .maybeSingle();
  if (membership?.role !== 'admin') {
    return { error: 'Solo un administrador puede eliminar un libro.' };
  }

  const { error } = await supabase.from('club_books').delete().eq('id', clubBookId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  redirect(`/club/${clubId}`);
}

// Agrega un capítulo al libro activo. Solo administradores (lo impone RLS).
// Sin volumen ni número explícitos (el chip "+ Nuevo" del modal de progreso),
// sigue la numeración simple de siempre. Con volumen y/o número (la pantalla
// de Gestionar capítulos), permite armar capítulos agrupados con numeración
// propia — por ejemplo, un segundo libro que arranca de nuevo en el 1.
export async function addChapter(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const clubBookId = formData.get('clubBookId')?.toString();
  if (!clubBookId) return { error: 'Falta el libro del club.' };

  const volumeId = formData.get('volumeId')?.toString() || null;
  const title = formData.get('title')?.toString().trim() || null;
  const explicitNumber = formData.get('number')?.toString().trim();

  let number;
  if (explicitNumber) {
    number = parseInt(explicitNumber, 10);
    if (!Number.isFinite(number) || number < 1) return { error: 'El número de capítulo no es válido.' };
  } else {
    const { data: last } = await supabase
      .from('chapters')
      .select('number')
      .eq('club_book_id', clubBookId)
      .order('number', { ascending: false })
      .limit(1)
      .maybeSingle();
    number = (last?.number ?? 0) + 1;
  }
  if (number > MAX_CHAPTERS) return { error: `El máximo es ${MAX_CHAPTERS} capítulos.` };

  const { data: chapter, error } = await supabase
    .from('chapters')
    .insert({ club_book_id: clubBookId, number, title, volume_id: volumeId, label: `Cap. ${number}` })
    .select('id, number, title, label, volume_id')
    .single();
  if (error) {
    if (error.code === '23505') return { error: `Ya existe el capítulo ${number} ${volumeId ? 'en ese volumen' : 'sin volumen asignado'}.` };
    return { error: friendlyDbError(error) };
  }

  revalidatePath('/', 'layout');
  return { error: null, chapter };
}

// Cambia el nombre, el número y/o el volumen de un capítulo ya creado.
// Solo administradores.
export async function renameChapter(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const chapterId = formData.get('chapterId')?.toString();
  if (!chapterId) return { error: 'Falta el capítulo.' };

  const title = formData.get('title')?.toString().trim() || null;
  const volumeId = formData.get('volumeId')?.toString() || null;
  const numberRaw = formData.get('number')?.toString().trim();

  const changes = { title, volume_id: volumeId };
  if (numberRaw) {
    const number = parseInt(numberRaw, 10);
    if (!Number.isFinite(number) || number < 1) return { error: 'El número de capítulo no es válido.' };
    changes.number = number;
  }

  const { error } = await supabase.from('chapters').update(changes).eq('id', chapterId);
  if (error) {
    if (error.code === '23505') return { error: `Ya existe otro capítulo con ese número ${volumeId ? 'en ese volumen' : 'sin volumen asignado'}.` };
    return { error: friendlyDbError(error) };
  }

  revalidatePath('/', 'layout');
  return { error: null };
}

// Borra un capítulo del todo — desde el modo edición de Tu camino. Solo
// administradores (lo impone RLS, migración 072). Sus comentarios se
// borran con él; el progreso de cada miembro solo deja de apuntar a ese
// capítulo (no se borra su fila entera, ver la misma migración).
export async function deleteChapter(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const chapterId = formData.get('chapterId')?.toString();
  if (!chapterId) return { error: 'Falta el capítulo.' };

  const { error } = await supabase.from('chapters').delete().eq('id', chapterId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Crea un volumen nuevo (p. ej. "Libro 2" o "2027") al final de la lista.
// Solo administradores.
export async function createVolume(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const clubBookId = formData.get('clubBookId')?.toString();
  const name = formData.get('name')?.toString().trim();
  if (!clubBookId || !name) return { error: 'Ponle un nombre al volumen.' };

  const { data: last } = await supabase
    .from('volumes')
    .select('position')
    .eq('club_book_id', clubBookId)
    .order('position', { ascending: false })
    .limit(1)
    .maybeSingle();
  const position = (last?.position ?? 0) + 1;

  const { data: volume, error } = await supabase
    .from('volumes')
    .insert({ club_book_id: clubBookId, name, position })
    .select('id, name, position')
    .single();
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null, volume };
}

// Cambia el nombre de un volumen. Solo administradores.
export async function renameVolume(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const volumeId = formData.get('volumeId')?.toString();
  const name = formData.get('name')?.toString().trim();
  if (!volumeId || !name) return { error: 'Ponle un nombre al volumen.' };

  const { error } = await supabase.from('volumes').update({ name }).eq('id', volumeId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Nombra administrador a otro miembro del club (máximo 3 en total, lo impone
// un trigger en la base). Solo administradores pueden hacerlo.
export async function promoteAdmin(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const profileId = formData.get('profileId')?.toString();
  if (!clubId || !profileId) return { error: 'Faltan datos.' };

  const { error } = await supabase
    .from('club_members')
    .update({ role: 'admin' })
    .eq('club_id', clubId)
    .eq('profile_id', profileId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Le saca el rol de administrador a alguien (no puede dejar al club sin
// ninguno, lo impone un trigger en la base). Solo administradores.
export async function demoteAdmin(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const profileId = formData.get('profileId')?.toString();
  if (!clubId || !profileId) return { error: 'Faltan datos.' };

  const { error } = await supabase
    .from('club_members')
    .update({ role: 'member' })
    .eq('club_id', clubId)
    .eq('profile_id', profileId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Unirse pegando un link de invitación o el ID del club (acepta las dos cosas).
export async function joinClub(prevState, formData) {
  const raw = formData.get('clubId')?.toString() ?? '';
  const clubId = raw.match(UUID_RE)?.[0];
  if (!clubId) return { error: 'Pega el link de invitación o el ID del club.' };
  return joinClubId(clubId);
}

// Unirse desde la pantalla de invitación, donde el club ya viene identificado.
export async function joinClubFromInvite(prevState, formData) {
  const clubId = formData.get('clubId')?.toString();
  if (!clubId) return { error: 'Invitación inválida.' };
  return joinClubId(clubId);
}

// Salir de un club.
export async function leaveClub(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  if (!clubId) return { error: 'Falta el club.' };

  // Sin el permiso (migración 078) Supabase no devuelve error sino cero
  // filas: por eso el `.select()`, para no dar por hecho que salió.
  const { data, error } = await supabase
    .from('club_members')
    .delete()
    .eq('club_id', clubId)
    .eq('profile_id', user.id)
    .select('club_id');
  if (error) return { error: friendlyDbError(error) };
  if (!data || data.length === 0) return { error: 'No pudimos sacarte del club. Intenta de nuevo en un momento.' };

  revalidatePath('/', 'layout');
  redirect('/');
}

async function joinClubId(clubId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const { data: existing } = await supabase
    .from('club_members')
    .select('club_id')
    .eq('club_id', clubId)
    .eq('profile_id', user.id)
    .maybeSingle();

  if (!existing) {
    const { error } = await supabase
      .from('club_members')
      .insert({ club_id: clubId, profile_id: user.id, role: 'member' });
    if (error) return { error: 'No pudimos unirte — revisa que el link o el ID sean correctos.' };
  }

  revalidatePath('/', 'layout');
  redirect('/');
}

// Postularse a un club "con solicitud" (privado, pero listado en
// Descubrir). Si ya te habían rechazado, volver a postular reactiva la
// solicitud como pendiente — lo impone la política de RLS.
export async function requestToJoin(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const message = formData.get('message')?.toString().trim() || null;
  if (!clubId) return { error: 'Falta el club.' };

  const { error } = await supabase
    .from('club_join_requests')
    .upsert(
      { club_id: clubId, profile_id: user.id, message, status: 'pending', responded_at: null },
      { onConflict: 'club_id,profile_id' }
    );
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/descubrir');
  return { error: null };
}

// El administrador aprueba o rechaza una solicitud. Aprobar suma a la
// persona al club en un segundo paso — la política de club_members solo
// deja sumar a alguien con una solicitud ya aprobada.
export async function respondToJoinRequest(formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const requestId = formData.get('requestId')?.toString();
  const decision = formData.get('decision')?.toString();
  if (!requestId) return { error: 'Falta la solicitud.' };
  if (decision !== 'approve' && decision !== 'reject') return { error: 'Decisión inválida.' };

  const status = decision === 'approve' ? 'approved' : 'rejected';
  const { data: request, error: updateError } = await supabase
    .from('club_join_requests')
    .update({ status, responded_at: new Date().toISOString() })
    .eq('id', requestId)
    .select('club_id, profile_id')
    .single();
  if (updateError) return { error: friendlyDbError(updateError) };

  if (decision === 'approve') {
    const { error: memberError } = await supabase
      .from('club_members')
      .insert({ club_id: request.club_id, profile_id: request.profile_id, role: 'member' });
    if (memberError) return { error: friendlyDbError(memberError) };
  }

  revalidatePath('/', 'layout');
  return { error: null };
}

// Preferencias del club: nombre, visibilidad y datos del libro en curso.
// Solo los administradores pueden guardar (lo impone la política de RLS).
export async function updateClubPreferences(prevState, formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const clubId = formData.get('clubId')?.toString();
  const bookId = formData.get('bookId')?.toString();
  const clubName = formData.get('clubName')?.toString().trim();
  const bookTitle = formData.get('bookTitle')?.toString().trim();
  const bookAuthor = formData.get('bookAuthor')?.toString().trim();
  // Ausente = sin cambios de visibilidad.
  const visibility = formData.get('visibility')?.toString();
  // La reunión es opcional: sin fecha, se guarda todo en null (sin
  // reunión programada), sea cual sea lo que haya en link/lugar.
  const meetingAt = formData.get('meetingAt')?.toString().trim();
  const meetingMode = formData.get('meetingMode')?.toString();
  const meetingLink = formData.get('meetingLink')?.toString().trim();
  const meetingPlace = formData.get('meetingPlace')?.toString().trim();

  if (!clubId) return { error: 'Falta el club.' };
  if (!clubName) return { error: 'El club necesita un nombre.' };

  const clubChanges = { name: clubName };
  if (VISIBILITY_TO_JOIN_MODE[visibility]) {
    clubChanges.join_mode = VISIBILITY_TO_JOIN_MODE[visibility];
    clubChanges.is_private = visibility !== 'publico';
  }

  if (!meetingAt) {
    clubChanges.meeting_at = null;
    clubChanges.meeting_mode = null;
    clubChanges.meeting_link = null;
    clubChanges.meeting_place = null;
  } else {
    if (meetingMode === 'lugar' && !meetingPlace) return { error: 'Pon la dirección o el nombre del lugar de la reunión.' };
    if (meetingMode !== 'lugar' && !meetingLink) return { error: 'Pon el link de la reunión.' };
    clubChanges.meeting_at = meetingAt;
    clubChanges.meeting_mode = meetingMode === 'lugar' ? 'lugar' : 'link';
    clubChanges.meeting_link = meetingMode === 'lugar' ? null : meetingLink;
    clubChanges.meeting_place = meetingMode === 'lugar' ? meetingPlace : null;
  }

  const { error: clubError } = await supabase.from('clubs').update(clubChanges).eq('id', clubId);
  if (clubError) return { error: friendlyDbError(clubError) };

  if (bookId && bookTitle && bookAuthor) {
    const { error: bookError } = await supabase
      .from('books')
      .update({ title: bookTitle, author: bookAuthor })
      .eq('id', bookId);
    if (bookError) return { error: friendlyDbError(bookError) };
  }

  revalidatePath('/', 'layout');
  return { error: null, saved: true };
}

// El banderín del club (migración 077): modelo y color, para todos los
// integrantes. `medal` (migración 079) y `mount` (080) vienen solo si se
// pueden elegir; null es lo que trae el modelo. Solo administradores: lo decide la política de UPDATE de
// clubs. Cuando no deja pasar, Supabase no devuelve error sino cero filas,
// por eso el `.select()`.
export async function saveClubBanner({ clubId, model, color, medal, mount }) {
  const supabase = await createClient();
  await requireUser(supabase);
  if (!clubId || !isClubBanner({ model, color })) return { error: 'Elige un modelo y un color.' };
  if (medal != null && !isMedal(medal)) return { error: 'Elige una medalla.' };
  if (mount != null && !isMount(mount)) return { error: 'Elige cómo va el libro.' };

  const { data, error } = await supabase.from('clubs').update({ banner_model: model, banner_color: color, ...(medal !== undefined && { banner_medal: medal }), ...(mount !== undefined && { banner_mount: mount }) }).eq('id', clubId).select('id');
  if (error) return { error: friendlyDbError(error) };
  if (!data || data.length === 0) return { error: 'Solo un administrador puede cambiar el banderín del club.' };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Título y autor de UN libro del club puntual — a diferencia de
// updateClubPreferences (que solo toca el libro PRINCIPAL, el único que
// tiene sección en Preferencias), esto lo usa "Gestionar capítulos"
// (siempre con un club_book_id concreto, principal o en paralelo —
// migración 060) para poder editar también los libros que no son el
// destacado. La política de RLS de "books" ya alcanza para los dos casos
// (cualquier administrador del club dueño de ese club_book puede
// actualizarlo, ver migración 013) — no hace falta volver a chequear acá.
export async function updateClubBookDetails(prevState, formData) {
  const supabase = await createClient();
  await requireUser(supabase);

  const bookId = formData.get('bookId')?.toString();
  const title = formData.get('title')?.toString().trim();
  const author = formData.get('author')?.toString().trim();
  if (!bookId || !title || !author) return { error: 'Completa el título y el autor.' };

  const { error } = await supabase.from('books').update({ title, author }).eq('id', bookId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null, saved: true };
}

// "Hoy" y "ayer" en UTC, como 'YYYY-MM-DD' — mismo criterio que la columna
// date de last_activity_date. Simplificación consciente: alguien que lee
// pasada la medianoche en su huso horario puede ver la racha contarse un
// día distinto al que espera; no vale la pena la complejidad de guardar el
// huso de cada persona solo para esto.
function utcDateString(date) {
  return date.toISOString().slice(0, 10);
}
function utcYesterday(todayStr) {
  const d = new Date(`${todayStr}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - 1);
  return utcDateString(d);
}

// Racha de días seguidos leyendo ESTE libro de ESTE club (no es una racha
// global de la cuenta) — migración 035. Un mismo día puede actualizarse
// progreso varias veces sin que la racha suba de más.
function nextStreak(existing, today) {
  const lastDate = existing?.last_activity_date;
  if (lastDate === today) return existing.streak_count ?? 1;
  if (lastDate === utcYesterday(today)) return (existing?.streak_count ?? 0) + 1;
  return 1;
}

// Actualiza el progreso del usuario en el libro activo de un club. Tres
// formas de registrarlo, porque cada quien puede tener una edición distinta
// del mismo libro:
//   - "chapter": elige un capítulo de la lista. El % de la barra sale de en
//     qué lugar de la lista está ese capítulo (los capítulos son iguales
//     para todos, aunque cambie la paginación de cada edición).
//   - "page": página actual y total de páginas de SU edición. El % sale de
//     esa proporción, propia de cada persona.
//   - "finished": declara el libro terminado — 100%, y guarda "finished_at"
//     (dispara, del lado del cliente, el formulario de la reseña final).
//     Para no romper el "hay que haber un capítulo o una página" que ya
//     exige la base, se ancla al último capítulo si el libro tiene, o a la
//     página total ya registrada si no.
export async function updateProgress(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubBookId = formData.get('clubBookId')?.toString();
  const mode = formData.get('mode')?.toString();
  const reaction = formData.get('reaction') || null;
  if (!clubBookId) return { error: 'Falta el libro del club.' };

  const { data: existing } = await supabase
    .from('reading_progress')
    .select('total_pages, streak_count, last_activity_date')
    .eq('club_book_id', clubBookId)
    .eq('profile_id', user.id)
    .maybeSingle();

  let chapterId = null;
  let currentPage = null;
  let totalPages = null;
  let percent;
  let finishedAt = null;

  if (mode === 'page') {
    currentPage = parseInt(formData.get('currentPage')?.toString() ?? '', 10);
    totalPages = parseInt(formData.get('totalPages')?.toString() ?? '', 10);
    if (!Number.isFinite(totalPages) || totalPages < 1) return { error: 'Indica el total de páginas de tu edición.' };
    if (!Number.isFinite(currentPage) || currentPage < 0) return { error: 'Indica en qué página vas.' };
    if (currentPage > totalPages) return { error: 'La página no puede ser mayor que el total.' };
    percent = Math.round((currentPage / totalPages) * 100);

    // Opcional: en qué capítulo vas, para que el nodo actual de Tu camino
    // también quede bien ubicado — el % sigue saliendo de la página, esto
    // no lo recalcula.
    const optionalChapterId = formData.get('chapterId')?.toString();
    if (optionalChapterId) {
      const { data: chapter } = await supabase
        .from('chapters')
        .select('id')
        .eq('id', optionalChapterId)
        .eq('club_book_id', clubBookId)
        .maybeSingle();
      if (chapter) chapterId = chapter.id;
    }
  } else if (mode === 'finished') {
    const [{ data: chapters }, { data: volumes }] = await Promise.all([
      supabase.from('chapters').select('id, number, volume_id').eq('club_book_id', clubBookId),
      supabase.from('volumes').select('id, name, position').eq('club_book_id', clubBookId),
    ]);
    const ordered = orderChapters(chapters ?? [], volumes ?? []);
    if (ordered.length > 0) {
      chapterId = ordered[ordered.length - 1].id;
    } else if (existing?.total_pages) {
      currentPage = existing.total_pages;
      totalPages = existing.total_pages;
    } else {
      return { error: 'Registra en qué página vas antes de marcarlo como terminado.' };
    }
    percent = 100;
    finishedAt = new Date().toISOString();
  } else {
    chapterId = formData.get('chapterId')?.toString();
    if (!chapterId) return { error: 'Elige un capítulo.' };

    const [{ data: chapters }, { data: volumes }] = await Promise.all([
      supabase.from('chapters').select('id, number, volume_id').eq('club_book_id', clubBookId),
      supabase.from('volumes').select('id, name, position').eq('club_book_id', clubBookId),
    ]);
    const ordered = orderChapters(chapters ?? [], volumes ?? []);
    const index = ordered.findIndex((c) => c.id === chapterId);
    if (index === -1 || ordered.length === 0) return { error: 'Ese capítulo no existe.' };
    percent = Math.round(((index + 1) / ordered.length) * 100);
  }

  const today = utcDateString(new Date());
  const payload = {
    club_book_id: clubBookId, profile_id: user.id, chapter_id: chapterId, current_page: currentPage, total_pages: totalPages, percent, reaction,
    streak_count: nextStreak(existing, today), last_activity_date: today,
  };
  if (finishedAt) payload.finished_at = finishedAt;

  const { error } = await supabase
    .from('reading_progress')
    .upsert(payload, { onConflict: 'club_book_id,profile_id' });
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null, finished: mode === 'finished' };
}

// "Quiénes están leyendo" — se había sacado del todo (ver README): quedaba
// redundante frente a los integrantes del club que ya se ven en "Mis clubes
// de lectura". Vuelve, pero solo en Tu camino y como algo que se elige ver o
// no (ChapterPath llama a esto solo cuando alguien toca "Ver compañeros", no
// en cada carga de la pantalla). Se apoya solo en las policies de siempre —
// cualquier miembro del club ya puede leer club_members/reading_progress/
// profiles de su propio club — así que no hace falta ninguna función
// security definer nueva. Solo devuelve a quienes ya registraron progreso en
// ESTE libro (sin fila en reading_progress, no hay dónde ubicarlos en el
// camino) y nunca incluye al propio usuario (su posición ya se ve en el
// camino sin necesidad de un avatar aparte).
export async function getClubMembersProgress(clubBookId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!clubBookId) return { members: [] };

  const { data: clubBook } = await supabase
    .from('club_books')
    .select('club_id')
    .eq('id', clubBookId)
    .maybeSingle();
  if (!clubBook) return { members: [] };

  const [{ data: members }, { data: progress }] = await Promise.all([
    supabase
      .from('club_members')
      .select('profile_id, profiles(display_name, avatar_url)')
      .eq('club_id', clubBook.club_id)
      .neq('profile_id', user.id),
    supabase
      .from('reading_progress')
      .select('profile_id, chapter_id')
      .eq('club_book_id', clubBookId),
  ]);

  const chapterByProfile = new Map((progress ?? []).map((p) => [p.profile_id, p.chapter_id]));

  const result = (members ?? [])
    .map((m) => ({
      profileId: m.profile_id,
      displayName: m.profiles?.display_name ?? 'Alguien',
      avatarUrl: m.profiles?.avatar_url ?? null,
      chapterId: chapterByProfile.get(m.profile_id) ?? null,
    }))
    .filter((m) => m.chapterId);

  return { members: result };
}

// Todo lo que necesita PastChapterPath ("Libros anteriores", migración
// 058) para el camino de solo lectura de un libro puntual que el club ya
// dejó — se pide bajo demanda (recién al tocar el libro en la lista), no
// junto con el resto de "Tu camino", porque puede haber varios y no hace
// falta traerlos todos de entrada. Mismo criterio de RLS que
// getClubMembersProgress: no hay chequeo de membresía a mano porque las
// tablas mismas ya restringen la lectura a quien pertenece a ese club.
export async function getPastClubBookDetail(clubBookId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!clubBookId) return { error: 'Libro no encontrado.' };

  const { data: clubBook } = await supabase
    .from('club_books')
    .select('id, club_id, books(title, author, cover_url)')
    .eq('id', clubBookId)
    .maybeSingle();
  if (!clubBook) return { error: 'Libro no encontrado.' };

  const [{ data: chapters }, { data: volumes }, { data: myProgress }, commentCounts] = await Promise.all([
    supabase.from('chapters').select('id, number, title, label, volume_id').eq('club_book_id', clubBookId).order('number'),
    supabase.from('volumes').select('id, name, position').eq('club_book_id', clubBookId).order('position'),
    supabase.from('reading_progress').select('chapter_id').eq('club_book_id', clubBookId).eq('profile_id', user.id).maybeSingle(),
    getChapterCommentCounts(supabase, clubBookId),
  ]);

  return {
    clubId: clubBook.club_id,
    book: clubBook.books,
    chapters: chapters ?? [],
    volumes: volumes ?? [],
    myProgress: myProgress ?? null,
    commentCounts,
  };
}

// Estética propia de la cita ADENTRO de la app (migración 050) — deben
// coincidir con los CHECK de comments.card_style/card_color y con
// CARD_STYLES/CARD_COLORS en src/lib/quoteFeedCard.js. El selector de
// "estilo de la tarjeta" para compartir en Instagram (quote_style/
// quote_image_url, comments.quote_style, migración 019/021) se sacó —
// una cita vieja que ya tenía uno guardado lo conserva (quoteCard.js,
// DownloadQuoteImageButton siguen mostrándolo donde ya estaba), pero no
// hay forma de elegirlo de nuevo ni de generarlo para una cita nueva.
const VALID_CARD_STYLES = ['comilla', 'franja', 'centrado', 'papel'];
const VALID_CARD_COLORS = ['blanco', 'crema', 'coral', 'dorado', 'noche'];
// Fotos adjuntas a un comentario de capítulo (migración 041, carrusel en
// la 042) — jpeg/png/webp como las fotos de Perfil, más gif (mismo
// criterio que PostComposer: no pasa por ningún recorte, un GIF no
// sobrevive a un <canvas>). Hasta 6, como un carrusel razonable.
const MAX_COMMENT_IMAGE_BYTES = 8 * 1024 * 1024;
const MAX_COMMENT_IMAGES = 6;
const COMMENT_IMAGE_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' };

function isFile(value) {
  return value && typeof value !== 'string' && typeof value.size === 'number';
}

// Publica un comentario (texto o cita destacada) en el libro activo de un
// club, o en un capítulo puntual si se manda chapterId. Si es una cita, se
// guarda el estilo visual elegido y —si el navegador pudo armarla— la
// imagen ya dibujada en ese estilo (bucket "quote-cards"), para que el feed
// muestre la tarjeta real en vez de recrearla con el tratamiento genérico.
//
// Un comentario de texto puede llevar, opcionalmente, hasta
// MAX_COMMENT_IMAGES fotos o GIF propios — un carrusel (migración 042; la
// 041 lo agregó como una sola foto). A diferencia de "quote-cards"
// (público, la imagen se arma para compartir en Instagram), esto va al
// bucket PRIVADO "comment-photos": es una conversación de adentro de un
// club, mismo criterio que ya usan las notas de voz. Cada fila de
// "comment_photos" guarda el PATH del archivo (no una URL) y su posición
// en el carrusel — se firman recién al leerlas (ver
// src/lib/commentPhotos.js), en Comentarios del club y en Inicio/Perfil si
// ese comentario se compartió al feed.
export async function postComment(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubBookId = formData.get('clubBookId');
  const chapterId = formData.get('chapterId')?.toString() || null;
  const kind = formData.get('kind') || 'text';
  const body = formData.get('body')?.toString().trim();
  const isSpoiler = formData.get('isSpoiler') === 'on';
  const cardStyleRaw = formData.get('cardStyle')?.toString() || null;
  const cardColorRaw = formData.get('cardColor')?.toString() || null;
  const cardStyle = kind === 'quote' && VALID_CARD_STYLES.includes(cardStyleRaw) ? cardStyleRaw : null;
  const cardColor = kind === 'quote' && VALID_CARD_COLORS.includes(cardColorRaw) ? cardColorRaw : null;
  if (!body) return { error: 'Escribe algo antes de publicar.' };

  // quote_style/quote_image_url (la tarjeta-imagen para Instagram) ya no
  // se piden acá — se sacó ese selector (ver README); una cita nueva
  // queda sin ninguno de los dos, así que el feed la muestra siempre con
  // el estilo propio (card_style/card_color) o, si tampoco eligió uno,
  // con el tratamiento genérico de toda la vida.
  const { data: inserted, error } = await supabase.from('comments').insert({
    club_book_id: clubBookId,
    chapter_id: chapterId,
    profile_id: user.id,
    kind,
    body,
    is_spoiler: isSpoiler,
    card_style: cardStyle,
    card_color: cardColor,
  }).select('id').single();
  if (error) return { error: friendlyDbError(error) };

  // Mismo "mejor esfuerzo" que la imagen de la cita — solo para
  // comentarios de texto (una cita ya tiene la suya, arriba). Necesita el
  // id del comentario recién creado, así que va después del insert. Antes
  // esto tragaba cualquier error en silencio (ni un log): si fallaba la
  // subida o el insert en comment_photos, el comentario quedaba publicado
  // igual pero sin ninguna pista de qué pasó. Ahora se registra con
  // console.error (queda en los logs del servidor) y, si se perdió alguna
  // foto, se avisa en la respuesta — el comentario se publica igual, pero
  // el formulario puede mostrar el aviso en vez de quedarse callado.
  let photosSkipped = 0;
  if (kind === 'text') {
    const images = formData.getAll('images').filter((f) => isFile(f) && f.size > 0).slice(0, MAX_COMMENT_IMAGES);
    const photoRows = [];
    for (let i = 0; i < images.length; i++) {
      const image = images[i];
      if (image.size > MAX_COMMENT_IMAGE_BYTES) {
        console.error(`postComment: foto ${i} descartada, pesa ${image.size} bytes (máximo ${MAX_COMMENT_IMAGE_BYTES}).`);
        photosSkipped++;
        continue;
      }
      const extension = COMMENT_IMAGE_EXTENSIONS[image.type];
      if (!extension) {
        console.error(`postComment: foto ${i} descartada, tipo "${image.type}" no soportado.`);
        photosSkipped++;
        continue;
      }
      const path = `${clubBookId}/${user.id}/${crypto.randomUUID()}.${extension}`;
      const { error: uploadError } = await supabase.storage
        .from('comment-photos')
        .upload(path, image, { contentType: image.type });
      if (uploadError) {
        console.error(`postComment: falló la subida de la foto ${i} a comment-photos:`, uploadError);
        photosSkipped++;
        continue;
      }
      photoRows.push({ comment_id: inserted.id, path, position: i });
    }
    if (photoRows.length > 0) {
      const { error: photosError } = await supabase.from('comment_photos').insert(photoRows);
      if (photosError) {
        console.error('postComment: falló el insert en comment_photos:', photosError);
        photosSkipped += photoRows.length;
      }
    }
  }

  revalidatePath('/', 'layout');
  return { error: null, photosSkipped };
}

// Edita el texto (y opcionalmente el estilo) de tu propia cita — migración
// 027. Si tenía una imagen guardada, el navegador vuelve a dibujar la
// tarjeta con el texto nuevo (mismo renderQuoteCard que al publicar) y acá
// se reemplaza el archivo viejo en Storage, para que no queden dos
// versiones (una con el texto de antes) dando vueltas.
export async function updateQuote(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const commentId = formData.get('commentId')?.toString();
  const body = formData.get('body')?.toString().trim();
  const isSpoiler = formData.get('isSpoiler') === 'on';
  const cardStyleRaw = formData.get('cardStyle')?.toString() || null;
  const cardColorRaw = formData.get('cardColor')?.toString() || null;
  const cardStyle = VALID_CARD_STYLES.includes(cardStyleRaw) ? cardStyleRaw : null;
  const cardColor = VALID_CARD_COLORS.includes(cardColorRaw) ? cardColorRaw : null;
  if (!commentId) return { error: 'Falta la cita.' };
  if (!body) return { error: 'Escribe algo antes de guardar.' };

  // quote_style/quote_image_url (la tarjeta-imagen para Instagram) ya no
  // se tocan desde acá — se sacó ese selector (ver README). Una cita
  // vieja que ya tenía una imagen guardada la conserva tal cual, editar
  // el texto o el estilo del feed no la borra ni la regenera.
  const { error } = await supabase
    .from('comments')
    .update({ body, is_spoiler: isSpoiler, card_style: cardStyle, card_color: cardColor })
    .eq('id', commentId)
    .eq('profile_id', user.id)
    .eq('kind', 'quote');
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Borra una cita — la fila y, si tenía imagen guardada, también el archivo
// en Storage (mismo criterio que las fotos: acá la cita es dueña de un
// único archivo propio, no compartido con nada más). Quien la escribió
// siempre puede borrar la propia; un administrador del club también puede
// borrar la de otra persona (moderación — RLS ya lo permite, migración
// 055), y en ese caso deja un registro (`logModerationDelete`) para que
// notifications_feed le avise a quien la había publicado.
export async function deleteQuote(commentId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!commentId) return { error: 'Falta la cita.' };

  const { data: existing } = await supabase
    .from('comments')
    .select('profile_id, club_book_id, chapter_id, body, quote_image_url')
    .eq('id', commentId)
    .eq('kind', 'quote')
    .maybeSingle();
  if (!existing) return { error: 'Esta cita ya no existe.' };

  const isOwn = existing.profile_id === user.id;
  if (!isOwn && !(await isClubBookAdmin(supabase, existing.club_book_id, user.id))) {
    return { error: 'No tienes permiso para borrar esta cita.' };
  }

  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .eq('kind', 'quote');
  if (error) return { error: friendlyDbError(error) };

  const path = existing.quote_image_url?.split('/quote-cards/')[1];
  if (path) {
    await supabase.storage.from('quote-cards').remove([path]);
  }

  if (!isOwn) {
    await logModerationDelete(supabase, {
      clubBookId: existing.club_book_id, chapterId: existing.chapter_id, kind: 'quote',
      preview: existing.body, targetProfileId: existing.profile_id, actorProfileId: user.id,
    });
  }

  revalidatePath('/', 'layout');
  return { error: null };
}

// Edita el texto de tu propio comentario de capítulo (kind = 'text') —
// migración 028. Sin archivo propio, no hay nada que limpiar en Storage.
export async function updateComment(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const commentId = formData.get('commentId')?.toString();
  const body = formData.get('body')?.toString().trim();
  const isSpoiler = formData.get('isSpoiler') === 'on';
  if (!commentId) return { error: 'Falta el comentario.' };
  if (!body) return { error: 'Escribe algo antes de guardar.' };

  const { error } = await supabase
    .from('comments')
    .update({ body, is_spoiler: isSpoiler })
    .eq('id', commentId)
    .eq('profile_id', user.id)
    .eq('kind', 'text');
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Borra un comentario de capítulo — la fila y, si tenía fotos adjuntas
// (carrusel, migración 042), también los archivos en "comment-photos",
// para no dejarlos huérfanos (mismo criterio que deletePost con
// "post-photos"). Las filas de "comment_photos" se van solas (on delete
// cascade), pero eso no borra el archivo real en Storage — eso hay que
// pedirlo aparte, y antes de borrar la fila (después ya no hay forma de
// saber qué paths tenía). Quien lo escribió siempre puede borrar el propio;
// un administrador del club también puede borrar el de otra persona
// (moderación — RLS ya lo permite, migración 055), y en ese caso deja un
// registro (`logModerationDelete`) para que notifications_feed le avise a
// quien lo había publicado.
export async function deleteComment(commentId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!commentId) return { error: 'Falta el comentario.' };

  const { data: existing } = await supabase
    .from('comments')
    .select('profile_id, club_book_id, chapter_id, body')
    .eq('id', commentId)
    .eq('kind', 'text')
    .maybeSingle();
  if (!existing) return { error: 'Este comentario ya no existe.' };

  const isOwn = existing.profile_id === user.id;
  if (!isOwn && !(await isClubBookAdmin(supabase, existing.club_book_id, user.id))) {
    return { error: 'No tienes permiso para borrar este comentario.' };
  }

  const { data: photos } = await supabase
    .from('comment_photos')
    .select('path')
    .eq('comment_id', commentId);

  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', commentId)
    .eq('kind', 'text');
  if (error) return { error: friendlyDbError(error) };

  if (photos?.length) {
    await supabase.storage.from('comment-photos').remove(photos.map((p) => p.path));
  }

  if (!isOwn) {
    await logModerationDelete(supabase, {
      clubBookId: existing.club_book_id, chapterId: existing.chapter_id, kind: 'text',
      preview: existing.body || 'una foto o GIF', targetProfileId: existing.profile_id, actorProfileId: user.id,
    });
  }

  revalidatePath('/', 'layout');
  return { error: null };
}

// Publica (o actualiza, si ya existía una) la reseña final de un libro —
// título + texto, siempre del libro entero (chapter_id null). Es un
// comentario más (kind = 'review'), lo dispara declarar el libro como
// terminado en Actualizar progreso. Si "reviewId" llega, es una edición de
// la reseña que esa persona ya había publicado para este libro (una por
// persona por libro, por convención de la propia UI — no hay constraint en
// la base que lo obligue, así que técnicamente se podría duplicar a mano).
export async function postBookReview(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const clubBookId = formData.get('clubBookId')?.toString();
  const reviewId = formData.get('reviewId')?.toString() || null;
  const title = formData.get('title')?.toString().trim();
  const body = formData.get('body')?.toString().trim() || null;
  const isSpoiler = formData.get('isSpoiler') === 'on';
  if (!clubBookId) return { error: 'Falta el libro del club.' };
  if (!title) return { error: 'Ponle un título a tu reseña.' };

  const row = { club_book_id: clubBookId, chapter_id: null, profile_id: user.id, kind: 'review', title, body, is_spoiler: isSpoiler };

  const { error } = reviewId
    ? await supabase.from('comments').update(row).eq('id', reviewId).eq('profile_id', user.id)
    : await supabase.from('comments').insert(row);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Borra tu propia reseña final. "eq('profile_id', user.id)" es cinturón y
// tirantes — la política de RLS (migración 024) ya lo exige, esto solo
// evita una consulta que de entrada no puede tocar nada.
export async function deleteBookReview(reviewId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!reviewId) return { error: 'Falta la reseña.' };

  const { error } = await supabase
    .from('comments')
    .delete()
    .eq('id', reviewId)
    .eq('profile_id', user.id)
    .eq('kind', 'review');
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// "Me gusta" en una reseña, cita, comentario o nota de voz — migración 029.
// Toggle simple: si ya existe tu like, lo saca; si no, lo pone. La política
// de RLS de comment_likes exige ser miembro del club del comentario, igual
// que para verlo o comentarlo — acá no hace falta repetir esa comprobación
// a mano, alcanza con dejar que la propia inserción falle si no corresponde.
export async function toggleCommentLike(commentId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!commentId) return { error: 'Falta el comentario.' };

  const { data: existing } = await supabase
    .from('comment_likes')
    .select('id')
    .eq('comment_id', commentId)
    .eq('profile_id', user.id)
    .maybeSingle();

  const { error } = existing
    ? await supabase.from('comment_likes').delete().eq('id', existing.id)
    : await supabase.from('comment_likes').insert({ comment_id: commentId, profile_id: user.id });
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Insignia de capítulo (migración 067) — una sola por persona por
// capítulo. Tocar la misma que ya tenías puesta la saca (delete);
// tocar otra distinta la cambia (update); no tener ninguna todavía la
// pone (insert). El propio "kind" ya viene validado por el check
// constraint de la tabla — acá no hace falta repetirlo a mano.
export async function toggleChapterBadge(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  const chapterId = formData.get('chapterId');
  const clubBookId = formData.get('clubBookId');
  const kind = formData.get('kind');
  if (!chapterId || !clubBookId || !kind) return { error: 'Falta información.' };

  const { data: existing } = await supabase
    .from('chapter_badges')
    .select('id, kind')
    .eq('chapter_id', chapterId)
    .eq('profile_id', user.id)
    .maybeSingle();

  let error;
  if (existing?.kind === kind) {
    ({ error } = await supabase.from('chapter_badges').delete().eq('id', existing.id));
  } else if (existing) {
    ({ error } = await supabase.from('chapter_badges').update({ kind }).eq('id', existing.id));
  } else {
    ({ error } = await supabase.from('chapter_badges').insert({ chapter_id: chapterId, club_book_id: clubBookId, profile_id: user.id, kind }));
  }
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Responde a una reseña, cita, comentario o nota de voz — migración 030.
// La respuesta es un comentario más (kind = 'text'), con parent_comment_id
// apuntando SIEMPRE al original (nunca a otra respuesta — un solo nivel
// de anidamiento); hereda su club_book_id y chapter_id (no se confía en lo
// que mande el navegador para eso, se lee del original, vía
// get_comment_context — un lookup security definer, no el select directo
// de antes: sujeto al RLS de "comments", que exige ser miembro del club,
// bloqueaba responder al repost de una cita de un club público sin serlo).
// "replyToId" (opcional, migración 034) es distinto: si vino de tocar
// "Responder" en una respuesta puntual (no en el "Comentar" general),
// guarda a cuál — solo para que la pantalla la agrupe debajo suyo, nunca
// arma un hilo más profundo.
//
// "repostId" (opcional, migración 040): si la respuesta se escribió desde
// un repost (no desde el contenido orgánico), queda scopeada a ESE repost
// puntual — no aparece en la publicación original ni en ningún otro
// repost del mismo contenido. La política de insert (repost_id is not
// null → can_comment_on_repost) es la que de verdad exige que ese repost
// exista y sea visible; acá no hace falta repetir esa validación.
export async function postReply(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const parentCommentId = formData.get('parentCommentId')?.toString();
  const replyToId = formData.get('replyToId')?.toString() || null;
  const repostId = formData.get('repostId')?.toString() || null;
  const body = formData.get('body')?.toString().trim();
  if (!parentCommentId) return { error: 'Falta el comentario original.' };
  if (!body) return { error: 'Escribe algo antes de responder.' };

  const { data: parent } = await supabase
    .rpc('get_comment_context', { target_comment_id: parentCommentId })
    .maybeSingle();
  if (!parent) return { error: 'No encontramos el comentario original.' };

  const { error } = await supabase.from('comments').insert({
    club_book_id: parent.club_book_id,
    chapter_id: parent.chapter_id,
    profile_id: user.id,
    kind: 'text',
    body,
    parent_comment_id: parentCommentId,
    reply_to_id: replyToId,
    repost_id: repostId,
  });
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// Preguntas de capítulo (migración 053; varias por capítulo desde la
// 054) — encuesta, pregunta abierta o trivia que arma un administrador,
// atada a un capítulo puntual. Un mismo capítulo puede tener más de una
// (una encuesta Y una trivia, por ejemplo) — cada una es su propia fila,
// sin ningún límite salvo el de la UI (ver ChapterQuestionsManager).
// Saltan solas en ChapterPath cuando alguien marca ese capítulo como el
// que está leyendo (una por una, en cola).
const QUESTION_KINDS = ['poll', 'open', 'trivia'];
const MAX_QUESTION_OPTIONS = 6;

// Arma una pregunta nueva (sin questionId) o edita una existente (con
// questionId, la reemplaza entera) — nunca "la" pregunta del capítulo,
// puede haber varias. Cualquier miembro del club puede armar una
// (migración 064); para editar una ya existente hace falta haberla
// armado uno mismo, o ser administrador — lo impone la policy de
// insert/update de la tabla, acá no hace falta chequearlo aparte.
export async function saveChapterQuestion(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const questionId = formData.get('questionId')?.toString() || null;
  const chapterId = formData.get('chapterId')?.toString();
  const clubBookId = formData.get('clubBookId')?.toString();
  const kind = formData.get('kind')?.toString();
  const prompt = formData.get('prompt')?.toString().trim();
  if (!chapterId || !clubBookId) return { error: 'Falta el capítulo.' };
  if (!QUESTION_KINDS.includes(kind)) return { error: 'Tipo de pregunta inválido.' };
  if (!prompt) return { error: 'Escribe la pregunta.' };

  let options = null;
  let correctOptionIndex = null;
  if (kind !== 'open') {
    // Sin filtrar vacías acá: si el admin dejó una opción a medio llenar
    // en el medio de la lista, filtrarla desalinearía el índice de la
    // opción correcta (correctOptionIndex) con la lista real que ve el
    // formulario — mejor pedir que las complete o las saque con la ×.
    options = formData.getAll('options').map((o) => o.toString().trim());
    if (options.some((o) => !o)) return { error: 'Completa todas las opciones (o quítalas con la ×).' };
    if (options.length < 2) return { error: 'Agrega al menos 2 opciones.' };
    if (options.length > MAX_QUESTION_OPTIONS) return { error: `El máximo es ${MAX_QUESTION_OPTIONS} opciones.` };

    if (kind === 'trivia') {
      correctOptionIndex = parseInt(formData.get('correctOptionIndex')?.toString() ?? '', 10);
      if (!Number.isFinite(correctOptionIndex) || correctOptionIndex < 0 || correctOptionIndex >= options.length) {
        return { error: 'Marca cuál opción es la correcta.' };
      }
    }
  }

  const payload = { chapter_id: chapterId, club_book_id: clubBookId, created_by: user.id, kind, prompt, options, correct_option_index: correctOptionIndex };

  // Devuelve el id: quien llama (ChapterQuestionsManager) lo necesita
  // para poder editarla/borrarla más adelante sin haber recargado la
  // pantalla — recién creada, todavía no le llegó ningún id por props.
  const query = questionId
    ? supabase.from('chapter_questions').update(payload).eq('id', questionId)
    : supabase.from('chapter_questions').insert(payload);
  const { data, error } = await query.select('id').single();
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null, id: data.id };
}

// Borra una pregunta puntual — de paso borra todas sus respuestas (on
// delete cascade). Quien la armó, o un administrador — lo impone la
// policy de delete.
export async function deleteChapterQuestion(questionId) {
  const supabase = await createClient();
  await requireUser(supabase);
  if (!questionId) return { error: 'Falta la pregunta.' };

  const { error } = await supabase.from('chapter_questions').delete().eq('id', questionId);
  if (error) return { error: friendlyDbError(error) };

  revalidatePath('/', 'layout');
  return { error: null };
}

// El resultado agregado de una pregunta ya respondida — lo arma tanto
// answerChapterQuestion (recién contestada) como getChapterQuestions (al
// volver a abrirla más tarde, para ver qué contestaron los demás). En
// "open", "answers" nunca incluye la propia — quien pregunta ya tiene esa
// por separado (su propio texto, no hace falta traerlo de vuelta).
async function loadQuestionResults(supabase, question, userId) {
  if (question.kind === 'open') {
    const { data: answers } = await supabase
      .from('chapter_question_answers')
      .select('profile_id, body, created_at, profiles(display_name, avatar_url)')
      .eq('question_id', question.id)
      .neq('profile_id', userId)
      .order('created_at', { ascending: true });

    return {
      answers: (answers ?? []).map((a) => ({
        profileId: a.profile_id,
        displayName: a.profiles?.display_name ?? 'Alguien',
        avatarUrl: a.profiles?.avatar_url ?? null,
        body: a.body,
      })),
    };
  }

  const { data: allAnswers } = await supabase
    .from('chapter_question_answers')
    .select('option_index')
    .eq('question_id', question.id);

  const counts = (question.options ?? []).map(() => 0);
  for (const a of allAnswers ?? []) {
    if (a.option_index != null && counts[a.option_index] != null) counts[a.option_index] += 1;
  }
  return { counts, total: (allAnswers ?? []).length };
}

// Trae TODAS las preguntas de un capítulo (puede haber varias desde la
// migración 054) y, para cada una, si quien pregunta ya la respondió — se
// llama justo después de marcar ese capítulo como el actual (ChapterPath,
// handleTap), para armar la cola de las que todavía faltan responder, PERO
// también al tocar el distintivo del nodo en Tu camino para volver a
// entrar a una que ya tenía respuesta, así se puede ver qué contestaron
// los demás. Por eso una ya respondida no vuelve vacía: trae el resultado
// agregado (`results`) y, para poder marcarla de entrada como "tu voto"
// sin otro viaje al servidor, `myOptionIndex`/`myBody` según el tipo. En
// un capítulo sin ninguna pregunta armada, questions queda en un array
// vacío.
export async function getChapterQuestions(chapterId) {
  const supabase = await createClient();
  const user = await requireUser(supabase);
  if (!chapterId) return { questions: [] };

  const { data: questions } = await supabase
    .from('chapter_questions')
    .select('id, kind, prompt, options, correct_option_index, created_by')
    .eq('chapter_id', chapterId)
    .order('created_at', { ascending: true });
  if (!questions || questions.length === 0) return { questions: [] };

  const { data: myAnswers } = await supabase
    .from('chapter_question_answers')
    .select('question_id, option_index, body')
    .eq('profile_id', user.id)
    .in('question_id', questions.map((q) => q.id));
  const myAnswerByQuestion = new Map((myAnswers ?? []).map((a) => [a.question_id, a]));

  const enriched = await Promise.all(questions.map(async (q) => {
    const mine = myAnswerByQuestion.get(q.id);
    if (!mine) return { ...q, answered: false };

    const results = await loadQuestionResults(supabase, q, user.id);
    return { ...q, answered: true, myOptionIndex: mine.option_index, myBody: mine.body, results };
  }));

  return { questions: enriched };
}

// Responde una pregunta de capítulo (optionIndex para encuesta/trivia,
// body para pregunta abierta) y devuelve el resultado agregado recién
// actualizado — así el panel pasa directo a mostrarlo, sin un segundo
// viaje al servidor. En una pregunta abierta, "results.answers" no
// incluye la propia (el panel ya la tiene, recién escrita).
export async function answerChapterQuestion(formData) {
  const supabase = await createClient();
  const user = await requireUser(supabase);

  const questionId = formData.get('questionId')?.toString();
  if (!questionId) return { error: 'Falta la pregunta.' };

  const { data: question } = await supabase
    .from('chapter_questions')
    .select('kind, options')
    .eq('id', questionId)
    .maybeSingle();
  if (!question) return { error: 'Esta pregunta ya no existe.' };

  const payload = { question_id: questionId, profile_id: user.id, option_index: null, body: null };
  if (question.kind === 'open') {
    const body = formData.get('body')?.toString().trim();
    if (!body) return { error: 'Escribe una respuesta.' };
    payload.body = body;
  } else {
    const optionIndex = parseInt(formData.get('optionIndex')?.toString() ?? '', 10);
    if (!Number.isFinite(optionIndex) || optionIndex < 0 || optionIndex >= (question.options?.length ?? 0)) {
      return { error: 'Elige una opción.' };
    }
    payload.option_index = optionIndex;
  }

  const { error } = await supabase.from('chapter_question_answers').insert(payload);
  if (error) {
    if (error.code === '23505') return { error: 'Ya habías respondido esta pregunta.' };
    return { error: friendlyDbError(error) };
  }

  // Sin esto, getChaptersWithQuestions (clubDetail.js) seguía devolviendo
  // este capítulo como pendiente hasta la próxima navegación — el
  // distintivo del nodo, en Tu camino, no pasaba de "sin responder" a "ya
  // respondida, tocá para ver resultados" hasta recién ahí.
  revalidatePath('/', 'layout');

  const results = await loadQuestionResults(supabase, { id: questionId, kind: question.kind, options: question.options }, user.id);
  return { error: null, results };
}

