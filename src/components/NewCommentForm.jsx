'use client';

import { useRef, useState, useTransition } from 'react';
import { Textarea } from '@/design-system/components/forms/Textarea.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { postComment } from '@/app/actions/clubs';
import { compressImage } from '@/lib/imageProcessing';
import { CardStylePicker } from '@/components/CardStylePicker';
import { DEFAULT_CARD_STYLE, DEFAULT_CARD_COLOR_BY_STYLE } from '@/lib/quoteFeedCard';

// Un botón del broche de adjuntar, en la esquina del propio cuadro de
// texto — `variant` "attach" (foto/cita/voz: se suma a este mismo
// comentario) o "chapter" (pregunta/emoción: otra cosa del capítulo,
// con su propio panel y su propio guardado — por eso el borde punteado,
// para que se note la diferencia sin alejarlas del lugar donde ya estás
// tocando algo).
function DockedIconButton({ icon, label, active, disabled, variant = 'attach', onClick }) {
  const isChapter = variant === 'chapter';
  const base = {
    width: 28, height: 28, borderRadius: 'var(--radius-round)', display: 'flex', alignItems: 'center',
    justifyContent: 'center', cursor: disabled ? 'default' : 'pointer', border: '1px solid var(--border-default)',
    background: 'var(--surface-sunken)', color: 'var(--text-secondary)', flexShrink: 0, opacity: disabled ? 0.4 : 1,
  };
  const chapterIdle = { background: 'var(--surface-card)', borderStyle: 'dashed', color: 'var(--text-tertiary)' };
  const chapterActive = { background: 'var(--surface-card-alt)', borderStyle: 'dashed', borderColor: 'var(--text-primary)', color: 'var(--text-primary)' };
  const attachActive = { background: 'var(--accent-500)', borderColor: 'var(--accent-500)', color: '#fff' };

  const style = isChapter
    ? { ...base, ...(active ? chapterActive : chapterIdle) }
    : { ...base, ...(active ? attachActive : {}) };

  return (
    <button type="button" onClick={onClick} disabled={disabled} aria-label={label} title={label} style={style}>
      <Icon name={icon} size={14} color={style.color} />
    </button>
  );
}

// onPosted: opcional — se llama después de publicar (texto o cita) y de
// vaciar el formulario.
//
// El cuadro de texto es único y nunca se desmonta: antes, cada tipo
// (Comentario/Cita/Foto·GIF) vivía en una pestaña aparte que reemplazaba
// todo el formulario al tocarla (`key={activeTab}` en el viejo
// ChapterComposerTabs) — por eso escribir algo y después ir a agregar
// una foto lo borraba. Ahora Foto/GIF y Cita son botones en la esquina
// del propio cuadro (el "broche"): Foto/GIF suma algo a ESTE comentario
// (ya era así en la base — comment_photos vive aparte de comments);
// Cita es un toggle — mismo texto, solo cambia cómo se va a ver (tarjeta
// con estilo/color en vez de texto plano) — nunca lo vacía. Las dos no
// se combinan (una cita no lleva fotos), así que cada una se apaga
// mientras la otra está activa, en vez de borrar lo que ya se eligió.
//
// `attachIcons`/`chapterIcons`/`panelContent` son para cuando alguien de
// afuera (ChapterComposerTabs) agrega más botones al mismo broche — Voz
// (mismo peso visual que Foto/Cita, variant "attach") y Pregunta/Emoción
// (variant "chapter", con el borde punteado) — y el panel propio que
// corresponda (VoiceRecorder/ChapterQuestionsManager/ChapterBadgePicker)
// aparece debajo, en el mismo cuadro, cuando una de esas está activa.
// Sin ninguno (el formulario suelto que todavía usa ComentariosScreen
// cuando no viene de un capítulo puntual) el broche se queda solo con
// Foto/GIF y Cita, nada más.
export function NewCommentForm({ clubBookId, chapterId, book, onPosted, attachIcons = [], chapterIcons = [], panelContent = null }) {
  const [kind, setKind] = useState('text'); // 'text' | 'quote'
  const [body, setBody] = useState('');
  const [cardStyle, setCardStyle] = useState(DEFAULT_CARD_STYLE);
  const [cardColor, setCardColor] = useState(DEFAULT_CARD_COLOR_BY_STYLE[DEFAULT_CARD_STYLE]);
  const [error, setError] = useState(null);
  // Aviso no bloqueante: el comentario se publicó igual, pero alguna(s)
  // foto(s) no se pudieron subir o guardar (ver postComment, clubs.js).
  const [photoWarning, setPhotoWarning] = useState(null);
  const [pending, startTransition] = useTransition();
  const formRef = useRef(null);
  // Carrusel de foto/GIF en un comentario de texto (migración 042 — la 041
  // dejaba una sola). Cada entrada ya es el archivo listo para subir
  // (comprimido, salvo que sea GIF) + su propio object URL de vista previa,
  // liberado al sacarla o al vaciar todo. MAX_COMMENT_IMAGES espeja el tope
  // del servidor (clubs.js) — acá es solo para no dejar elegir de más.
  const MAX_COMMENT_IMAGES = 6;
  const [images, setImages] = useState([]);
  const imageInputRef = useRef(null);
  // Escanear una foto para transcribir una cita (en vez de tipearla a
  // mano) — solo tiene sentido con "Cita" activa, por eso ocupa el
  // mismo lugar del broche que usa Foto/GIF en un comentario de texto.
  // Tesseract.js corre entero en el navegador (nada sube a ningún
  // servidor para esto) — se importa recién al tocar el botón, nunca
  // en el render, porque usa Worker/WASM y rompería el renderizado en
  // el servidor si se cargara de arranque.
  const [ocrStatus, setOcrStatus] = useState('idle'); // 'idle' | 'loading'
  const scanInputRef = useRef(null);

  async function handleScanPhoto(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setOcrStatus('loading');
    setError(null);
    try {
      const resized = await compressImage(file, { maxWidth: 2000, quality: 0.92 });
      const { createWorker } = await import('tesseract.js');
      const worker = await createWorker('spa');
      const { data } = await worker.recognize(resized);
      await worker.terminate();
      const text = data.text.trim().replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n');
      if (!text) {
        setError('No pudimos leer texto en esa foto. Prueba con más luz o acercando más la cámara.');
      } else {
        setBody((prev) => (prev.trim() ? `${prev.trim()}\n${text}` : text));
      }
    } catch {
      setError('No pudimos leer la foto. Prueba de nuevo.');
    } finally {
      setOcrStatus('idle');
    }
  }

  async function handlePickImages(e) {
    const files = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (files.length === 0) return;
    const room = MAX_COMMENT_IMAGES - images.length;
    const prepared = await Promise.all(
      files.slice(0, room).map(async (file) => {
        // Un GIF no pasa por compressImage: ese <canvas> solo captura un
        // frame, lo dejaría animado por dentro pero estático al mostrarlo
        // — mismo criterio que ya usa PostComposer con las fotos de Perfil.
        const blob = file.type === 'image/gif' ? file : await compressImage(file);
        return { key: `${Date.now()}-${Math.random()}`, blob, previewUrl: URL.createObjectURL(blob) };
      })
    );
    setImages((prev) => [...prev, ...prepared]);
  }

  function removeImage(key) {
    setImages((prev) => {
      const target = prev.find((img) => img.key === key);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((img) => img.key !== key);
    });
  }

  function clearImages() {
    images.forEach((img) => URL.revokeObjectURL(img.previewUrl));
    setImages([]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    const formData = new FormData(formRef.current);
    formData.set('clubBookId', clubBookId);
    formData.set('kind', kind);
    if (chapterId) formData.set('chapterId', chapterId);
    if (kind === 'quote') {
      formData.set('cardStyle', cardStyle);
      formData.set('cardColor', cardColor);
    }
    if (kind === 'text') {
      images.forEach((img, i) => {
        formData.append('images', img.blob, img.blob.type === 'image/gif' ? `foto-${i}.gif` : `foto-${i}.jpg`);
      });
    }

    startTransition(async () => {
      const result = await postComment(formData);
      if (result?.error) {
        setError(result.error);
        return;
      }
      setError(null);
      setPhotoWarning(
        result?.photosSkipped > 0
          ? `El comentario se publicó, pero ${result.photosSkipped === 1 ? '1 foto no se pudo guardar' : `${result.photosSkipped} fotos no se pudieron guardar`}. Prueba de nuevo.`
          : null
      );
      setBody('');
      setKind('text');
      clearImages();
      formRef.current?.reset();
      onPosted?.();
    });
  }

  const hasPhotos = images.length > 0;
  const isQuote = kind === 'quote';

  return (
    <form ref={formRef} onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 10, background: 'var(--surface-card)', borderRadius: 'var(--radius-md)', padding: 14, boxShadow: 'var(--shadow-sm)' }}>
      <div style={{ position: 'relative' }}>
        <Textarea
          name="body"
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={isQuote ? 'Escribe una cita destacada...' : '¿Qué te pareció este tramo del libro?'}
          rows={3}
          style={{ paddingBottom: 40 }}
        />
        <div style={{ position: 'absolute', bottom: 8, right: 8, display: 'flex', alignItems: 'center', gap: 6 }}>
          {isQuote ? (
            <DockedIconButton
              icon="scan-text"
              label="Escanear una foto de la cita"
              disabled={ocrStatus === 'loading'}
              onClick={() => scanInputRef.current?.click()}
            />
          ) : (
            <DockedIconButton
              icon="image"
              label="Foto o GIF"
              active={hasPhotos}
              onClick={() => imageInputRef.current?.click()}
            />
          )}
          <DockedIconButton
            icon="quote"
            label="Cita destacada"
            active={isQuote}
            disabled={hasPhotos}
            onClick={() => setKind((k) => (k === 'quote' ? 'text' : 'quote'))}
          />
          {attachIcons.map((item) => (
            <DockedIconButton key={item.key} icon={item.icon} label={item.label} active={item.active} onClick={item.onClick} />
          ))}
          {chapterIcons.length > 0 && (
            <div style={{ width: 1, height: 16, background: 'var(--border-default)', margin: '0 2px', flexShrink: 0 }} />
          )}
          {chapterIcons.map((item) => (
            <DockedIconButton key={item.key} icon={item.icon} label={item.label} active={item.active} variant="chapter" onClick={item.onClick} />
          ))}
        </div>
      </div>

      {isQuote && (
        <div>
          {ocrStatus === 'loading' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)', marginBottom: 10 }}>
              <Icon name="loader-2" size={13} />
              Leyendo la foto...
            </div>
          )}
          <div style={{ fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '0.04em', marginBottom: 6 }}>
            Cómo se ve en el feed
          </div>
          <CardStylePicker
            style={cardStyle}
            color={cardColor}
            onChange={({ style, color }) => { setCardStyle(style); setCardColor(color); }}
            quoteText={body}
            book={book}
          />
        </div>
      )}

      {!isQuote && hasPhotos && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
          {images.map((img) => (
            <div key={img.key} style={{ position: 'relative', display: 'inline-block' }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- vista previa local de un blob recién elegido, no una URL persistida. */}
              <img src={img.previewUrl} alt="" style={{ width: 76, height: 76, objectFit: 'cover', borderRadius: 'var(--radius-md)', display: 'block' }} />
              <button
                type="button"
                onClick={() => removeImage(img.key)}
                aria-label="Quitar la foto"
                style={{
                  position: 'absolute', top: -6, right: -6, width: 20, height: 20, borderRadius: '50%',
                  background: 'var(--neutral-900)', color: '#fff', border: 'none', cursor: 'pointer',
                  display: 'flex', alignItems: 'center', justifyContent: 'center',
                }}
              >
                <Icon name="x" size={11} color="#fff" />
              </button>
            </div>
          ))}
          {images.length < MAX_COMMENT_IMAGES && (
            <button
              type="button"
              onClick={() => imageInputRef.current?.click()}
              style={{
                display: 'flex', alignItems: 'center', gap: 6, padding: '8px 12px', borderRadius: 'var(--radius-md)',
                border: '1px dashed var(--border-default)', background: 'none', color: 'var(--text-secondary)',
                fontSize: 'var(--fs-xs)', fontWeight: 600, cursor: 'pointer', fontFamily: 'var(--font-body)',
                alignSelf: 'stretch',
              }}
            >
              <Icon name="image-plus" size={15} />
              Agregar más
            </button>
          )}
        </div>
      )}
      <input
        ref={imageInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,image/gif"
        onChange={handlePickImages}
        style={{ display: 'none' }}
      />
      <input
        ref={scanInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        onChange={handleScanPhoto}
        style={{ display: 'none' }}
      />

      {panelContent}

      {error && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10 }}>
          {error}
        </div>
      )}
      {photoWarning && (
        <div style={{ color: 'var(--text-secondary)', fontSize: 'var(--fs-xs)', background: 'var(--surface-sunken)', borderRadius: 'var(--radius-md)', padding: 10 }}>
          {photoWarning}
        </div>
      )}
      <Button variant="primary" size="md" type="submit" disabled={pending}>
        {pending ? 'Publicando...' : isQuote ? 'Publicar cita' : 'Publicar'}
      </Button>
    </form>
  );
}
