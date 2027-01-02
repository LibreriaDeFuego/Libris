import { friendlyDbError } from '@/lib/friendlyError';

export const MAX_COVER_BYTES = 5 * 1024 * 1024; // 5 MB
export const COVER_EXTENSIONS = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };

export function isFile(value) {
  return value && typeof value !== 'string' && typeof value.size === 'number';
}

// Sube la foto de una portada al bucket público y devuelve su dirección; quien
// llama la deja apuntada en books.cover_url.
export async function storeBookCover(supabase, folder, file) {
  if (!isFile(file) || file.size === 0) return { error: 'Elige una imagen.' };
  if (file.size > MAX_COVER_BYTES) return { error: 'La imagen no puede pesar más de 5 MB.' };

  const extension = COVER_EXTENSIONS[file.type];
  if (!extension) return { error: 'La portada tiene que ser JPG, PNG o WEBP.' };

  const path = `${folder}/${crypto.randomUUID()}.${extension}`;
  const { error } = await supabase.storage.from('book-covers').upload(path, file, { contentType: file.type });
  if (error) return { error: friendlyDbError(error) };

  return { url: supabase.storage.from('book-covers').getPublicUrl(path).data.publicUrl };
}
