'use client';

import { useEffect, useRef, useState, useTransition } from 'react';
import Link from 'next/link';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { PostMenu } from '@/components/PostMenu';
import { EditPostModal } from '@/components/EditPostModal';
import { LikeButton } from '@/components/LikeButton';
import { PhotoCommentsBlock } from '@/components/PhotoCommentsBlock';
import { FeedBackdrop } from '@/components/FeedBackdrop';
import { FeedNotice } from '@/components/FeedNotice';
import { deletePost } from '@/app/actions/posts';
import { deleteProfileQuote, toggleQuoteLike } from '@/app/actions/quotes';
import { deleteNotice, toggleNoticeLike } from '@/app/actions/readingNotices';
import { formatRelativeTime } from '@/lib/formatRelativeTime';

// Una publicación de Inicio a pantalla completa. Mismas acciones que
// ActivityCard (que sigue siendo la tarjeta del Perfil), otra forma de
// mostrarlas. Desde la migración 066 a Inicio solo llegan publicaciones
// (foto, texto o voz), citas del perfil y avisos de lectura — por eso acá no
// están las reseñas ni los comentarios de club que ActivityCard todavía
// sabe dibujar.

// El texto se achica según cuánto haya que leer, para que una frase corta
// llene la pantalla y una larga siga siendo cómoda.
function sizeOf(text) {
  const length = text.length;
  if (length <= 70) return 'xl';
  if (length <= 130) return 'l';
  if (length <= 240) return 'm';
  return 's';
}

function formatDuration(seconds) {
  if (!seconds && seconds !== 0) return '';
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

// Un texto que no cabe se corta con un desvanecido y un "Ver más"; abierto,
// se desplaza dentro de su propio espacio.
function FeedText({ text, className = '' }) {
  const ref = useRef(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || open) return undefined;
    // Con margen: en una tipografía grande, las letras sobresalen un poco
    // de su línea sin que falte ningún renglón.
    const measure = () => setCut(el.scrollHeight > el.clientHeight + parseFloat(getComputedStyle(el).fontSize) * 0.5);
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    document.fonts?.ready.then(measure);
    return () => observer.disconnect();
  }, [text, open]);

  const canToggle = cut || open;
  function toggle() {
    if (open && ref.current) ref.current.scrollTop = 0;
    setOpen(!open);
  }

  return (
    <>
      <div
        ref={ref}
        className={`fd-text is-${sizeOf(text)} ${className} ${open ? 'is-open' : cut ? 'is-cut' : ''}`}
        onClick={canToggle ? toggle : undefined}
      >
        {text}
      </div>
      {canToggle && (
        <button type="button" className="fd-more" aria-expanded={open} onClick={toggle}>
          {open ? 'Ver menos' : 'Ver más'}
        </button>
      )}
    </>
  );
}

// La foto se ve entera en su ancho. Una vertical parte bajo el encabezado
// (muchas son portadas, con el título arriba de todo) y se funde con el
// fondo; una muy alargada llena la pantalla; una cuadrada u horizontal va
// centrada. Detrás, la misma foto
// desenfocada (chica y ampliada, para no exigirle de más al teléfono).
function FeedPhoto({ url, name, eager }) {
  const ref = useRef(null);
  const [ratio, setRatio] = useState(0.75);

  function read(img) {
    if (img?.naturalWidth) setRatio(img.naturalWidth / img.naturalHeight);
  }
  // Si la foto ya estaba cargada antes de hidratar, onLoad no se dispara.
  useEffect(() => {
    if (ref.current?.complete) read(ref.current);
  }, [url]);

  const shape = ratio > 0.85 ? 'is-wide' : ratio < 0.62 ? 'is-tall' : '';

  return (
    <div className={`fd-photo ${shape}`} style={{ '--r': ratio }}>
      <span aria-hidden className="fd-blur"><span style={{ backgroundImage: `url("${url}")` }} /></span>
      {/* eslint-disable-next-line @next/next/no-img-element -- foto de Storage, con proporción propia que solo se conoce en el navegador. */}
      <img ref={ref} src={url} alt={`Foto de ${name}`} loading={eager ? 'eager' : 'lazy'} onLoad={(e) => read(e.currentTarget)} />
    </div>
  );
}

const BARS = Array.from({ length: 36 }, (_, i) => 22 + ((i * 37) % 23) * (3.3 - Math.abs(i - 18) * 0.13));

function FeedVoice({ src, seconds, transcript }) {
  const audioRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [open, setOpen] = useState(false);

  function toggle() {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) audio.play().catch(() => setPlaying(false));
    else audio.pause();
  }

  return (
    <div className="fd-voice">
      <audio
        ref={audioRef}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => { setPlaying(false); setProgress(0); }}
        // Una grabación .webm puede no traer su duración: se usa la guardada.
        onTimeUpdate={(e) => seconds && setProgress(e.currentTarget.currentTime / seconds)}
      />
      <button type="button" className="fd-play" aria-label={playing ? 'Pausar nota de voz' : 'Reproducir nota de voz'} onClick={toggle}>
        <Icon name={playing ? 'pause' : 'play'} size="38%" fill="currentColor" />
      </button>
      <div className="fd-time">{formatDuration(seconds)}</div>
      <div className="fd-wave" aria-hidden>
        {BARS.map((height, i) => (
          <span key={i} className={progress > i / BARS.length ? 'is-on' : ''} style={{ height: `${height}%` }} />
        ))}
      </div>
      {transcript && (
        <>
          <button type="button" className="fd-more" aria-expanded={open} onClick={() => setOpen(!open)}>
            {open ? 'Ocultar mensaje' : 'Ver mensaje'}
          </button>
          {open && <p className="fd-transcript">{transcript}</p>}
        </>
      )}
    </div>
  );
}

function BookLine({ title, author, coverUrl }) {
  if (!title && !author && !coverUrl) return null;
  return (
    <div className="fd-book">
      {coverUrl && (
        // eslint-disable-next-line @next/next/no-img-element -- portada de Storage.
        <img src={coverUrl} alt="" />
      )}
      <div>
        {title && <b>{title}</b>}
        {author && <span>{author}</span>}
      </div>
    </div>
  );
}

export function FeedPage({ activity, isOwn, myProfileId, scene, eager, onNext }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  const [tone, setTone] = useState(null);

  const isNotice = activity.kind === 'notice';
  const isQuote = activity.kind === 'quote';
  const hasVoice = Boolean(activity.voice_url);
  const hasPhoto = !isQuote && !hasVoice && Boolean(activity.photo_url);
  const text = activity.body?.trim();
  const type = isNotice ? 'notice' : isQuote ? 'quote' : hasVoice ? 'voice' : hasPhoto ? 'photo' : 'text';
  const noun = { quote: 'cita', voice: 'nota de voz', photo: 'foto', text: 'publicación', notice: 'aviso' }[type];

  function handleDelete() {
    if (!window.confirm(`¿Eliminar ${isNotice ? 'este' : 'esta'} ${noun}? No se puede deshacer.`)) return;
    startTransition(async () => {
      if (isNotice) await deleteNotice(activity.id);
      else if (isQuote) await deleteProfileQuote(activity.id);
      else await deletePost(activity.id);
    });
  }

  return (
    <article
      className="fd-page"
      data-type={type}
      data-scene={scene}
      data-style={isQuote ? activity.card_style ?? 'comilla' : undefined}
      data-color={isQuote ? activity.card_color ?? 'blanco' : undefined}
      style={{ opacity: pending ? 0.6 : 1, ...(tone && { '--p1': tone }) }}
    >
      {isNotice ? null : hasPhoto
        ? <FeedPhoto url={activity.photo_url} name={activity.display_name} eager={eager} />
        : <FeedBackdrop type={type} scene={scene} />}

      {isNotice ? <FeedNotice activity={activity} eager={eager} onTone={setTone} /> : (
        <div className="fd-main">
          {hasVoice && <FeedVoice src={activity.voice_url} seconds={activity.voice_duration_seconds} transcript={activity.voice_transcript} />}
          {(type === 'text' || isQuote) && text && <FeedText text={text} />}
        </div>
      )}

      <div className="fd-foot">
        {isQuote && <BookLine title={activity.book_title} author={activity.book_author} coverUrl={activity.book_cover_url} />}

        {activity.is_repost && (
          <Link href={`/perfil/${activity.reposted_by_id}`} className="fd-repost">
            <Icon name="repeat-2" size={15} />
            {activity.reposted_by_id === myProfileId ? 'Tú compartiste esto' : `${activity.reposted_by_name ?? 'Alguien'} compartió esto`}
          </Link>
        )}

        <div className="fd-who">
          <Link href={`/perfil/${activity.profile_id}`}>
            <Avatar name={activity.display_name} src={activity.avatar_url} size={36} />
            <b>{activity.display_name}</b>
            <span>· {formatRelativeTime(activity.created_at)}</span>
          </Link>
          {isOwn && (
            <div className="fd-menu">
              <PostMenu
                editLabel={hasPhoto ? 'Editar foto' : hasVoice ? 'Editar nota de voz' : 'Editar texto'}
                // Una cita del perfil todavía no se puede editar (ver README);
                // un aviso no tiene nada que editar.
                onEdit={isQuote || isNotice ? undefined : () => setEditing(true)}
                deleteLabel={`Eliminar ${noun}`}
                onDelete={handleDelete}
              />
            </div>
          )}
        </div>

        {(hasPhoto || hasVoice) && text && <FeedText text={text} className="is-caption" />}

        <div className="fd-acts">
          {isQuote || isNotice ? (
            <LikeButton liked={activity.liked_by_me} count={activity.like_count} onToggle={() => (isNotice ? toggleNoticeLike : toggleQuoteLike)(activity.id)} compact />
          ) : (
            <PhotoCommentsBlock
              postId={activity.id}
              liked={activity.liked_by_me}
              likeCount={activity.like_count}
              comments={activity.replies ?? []}
              repost={{ kind: 'post', id: activity.id, reposted: activity.reposted_by_me, count: activity.repost_count }}
              repostId={activity.is_repost ? activity.repost_id : undefined}
              compact
            />
          )}
          {onNext && (
            <button type="button" className="fd-next" aria-label="Siguiente publicación" onClick={onNext}>
              <Icon name="chevron-down" size={22} />
            </button>
          )}
        </div>
      </div>

      {editing && (
        <EditPostModal
          postId={activity.id}
          photoUrl={hasPhoto ? activity.photo_url : undefined}
          initialCaption={activity.body}
          onClose={() => setEditing(false)}
        />
      )}
    </article>
  );
}
