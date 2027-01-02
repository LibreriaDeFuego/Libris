'use client';

import { useState, useEffect, useId, useRef, useActionState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { updateProfile } from '@/app/actions/profile';
import { signOut } from '@/app/login/actions';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { Button } from '@/design-system/components/core/Button.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Input } from '@/design-system/components/forms/Input.jsx';
import { Textarea } from '@/design-system/components/forms/Textarea.jsx';
import { AvatarUploader } from '@/components/AvatarUploader';
import { PostComposer } from '@/components/PostComposer';
import { UsernameField } from '@/components/UsernameField';
import { ActivityCard } from '@/components/ActivityCard';
import { FollowButton } from '@/components/FollowButton';
import { PROFILE_COLORS } from '@/lib/profileColors';
import { SITE_URL } from '@/lib/siteUrl';
import '@/components/profileColors.css';
import '@/components/profilePage.css';

const initialState = { error: null };

function ReadingPref({ name, label, example, defaultChecked }) {
  return (
    <label style={{ display: 'flex', alignItems: 'center', gap: 12, minHeight: 44, cursor: 'pointer' }}>
      <span style={{ flex: 1 }}>
        <span style={{ display: 'block', fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</span>
        <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>{example}</span>
      </span>
      <input type="checkbox" name={name} defaultChecked={defaultChecked} style={{ width: 22, height: 22, accentColor: 'var(--accent-500)' }} />
    </label>
  );
}

// El formulario del propio perfil: nombre, usuario, bio y foto. Se abre
// desde el menú de los tres puntos (PerfilScreen controla el estado
// "editing") y se cierra solo al guardar con éxito. El color elegido se ve
// al instante en toda la pantalla: "Cancelar" vuelve al que estaba.
function EditProfileFields({ profile, color, pickedColor, onColor, onSaved, onCancel }) {
  const [state, action, pending] = useActionState(updateProfile, initialState);
  const [username, setUsernameValue] = useState(profile.username ?? '');

  useEffect(() => {
    if (state?.saved) onSaved();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al llegar la respuesta
  }, [state]);

  return (
    <form action={action} style={{ display: 'flex', flexDirection: 'column', gap: 10, width: '100%' }}>
      <AvatarUploader hasAvatar={!!profile.avatar_url} />
      <Input name="displayName" defaultValue={profile.display_name} placeholder="Tu nombre" required />
      <UsernameField value={username} onChange={setUsernameValue} currentUsername={profile.username ?? null} />
      <Textarea name="bio" defaultValue={profile.bio ?? ''} placeholder="Una frase corta sobre ti (opcional)" rows={2} />
      {profile.canChooseColor && (
        <fieldset style={{ border: 0, margin: '6px 0 4px', padding: 0, minWidth: 0 }}>
          <legend>Color de tu perfil</legend>
          {pickedColor && <input type="hidden" name="profileColor" value={pickedColor} />}
          <div className="pf-colors">
            {PROFILE_COLORS.map((c) => (
              <label key={c.id} data-pf={c.id}>
                <input type="radio" name="colorChoice" value={c.id} checked={color === c.id} onChange={() => onColor(c.id)} />
                <span className="pf-dot" />
                <span>{c.name}</span>
              </label>
            ))}
          </div>
        </fieldset>
      )}
      {profile.readingPrefs && (
        <fieldset style={{ border: 0, margin: '6px 0 4px', padding: 0, minWidth: 0 }}>
          <legend>Avisos de lectura</legend>
          <p style={{ margin: '2px 0 8px', fontSize: 'var(--fs-xs)', color: 'var(--text-secondary)' }}>
            Lo que Libris cuenta por ti en Inicio. Nunca se muestra en qué club lo lees.
          </p>
          <input type="hidden" name="hasReadingPrefs" value="1" />
          <ReadingPref name="shareStarted" label="Cuando empiezo un libro" example={`«${profile.display_name} empezó…»`} defaultChecked={profile.readingPrefs.share_started} />
          <ReadingPref name="shareFinished" label="Cuando termino un libro" example={`«${profile.display_name} terminó…»`} defaultChecked={profile.readingPrefs.share_finished} />
        </fieldset>
      )}
      {state?.error && (
        <div style={{ color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 8 }}>
          {state.error}
        </div>
      )}
      <Button variant="primary" size="sm" type="submit" disabled={pending} style={{ width: '100%' }}>
        {pending ? 'Guardando…' : 'Guardar'}
      </Button>
      <Button variant="secondary" size="sm" type="button" disabled={pending} onClick={onCancel} style={{ width: '100%' }}>
        Cancelar
      </Button>
    </form>
  );
}

// El menú de los tres puntos: Editar perfil / Compartir perfil / Privacidad
// / Cerrar sesión. Compartir sigue el mismo patrón que InviteButton — menú
// nativo del celular si existe, si no copia el link (con aviso) o, como
// último recurso, un prompt. "Privacidad" (`/privacidad`, pública, sin
// sesión) se agregó acá para que la política de privacidad sea encontrable
// DESDE ADENTRO de la app, no solo desde el link de la ficha de Play
// Store/App Store — lo piden las dos tiendas.
function ProfileMenu({ profileId, onEdit }) {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  async function handleShare() {
    setOpen(false);
    const url = `${SITE_URL}/perfil/${profileId}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: 'Libris', text: 'Sígueme en Libris', url });
        return;
      } catch {
        return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copia este link y compártelo:', url);
    }
  }

  const itemStyle = {
    display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: '11px 14px',
    fontSize: 'var(--fs-sm)', fontWeight: 500, color: 'var(--text-primary)',
    background: 'none', border: 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-body)',
  };

  return (
    <div style={{ position: 'relative' }}>
      <IconButton aria-label="Más opciones" size={30} onClick={() => setOpen((o) => !o)}>
        <Icon name="more-horizontal" size={14} />
      </IconButton>

      {open && (
        <>
          <div onClick={() => setOpen(false)} style={{ position: 'fixed', inset: 0, zIndex: 4 }} />
          <div
            style={{
              position: 'absolute', top: '110%', right: 0, zIndex: 5, minWidth: 190,
              background: 'var(--surface-card)', border: '1px solid var(--border-subtle)',
              borderRadius: 'var(--radius-md)', boxShadow: 'var(--shadow-md)', overflow: 'hidden',
            }}
          >
            <button type="button" style={itemStyle} onClick={() => { setOpen(false); onEdit(); }}>
              <Icon name="pencil" size={14} /> Editar perfil
            </button>
            <div style={{ height: 1, background: 'var(--border-subtle)' }} />
            <button type="button" style={itemStyle} onClick={handleShare}>
              <Icon name="share-2" size={14} /> Compartir perfil
            </button>
            <div style={{ height: 1, background: 'var(--border-subtle)' }} />
            <Link href="/privacidad" style={{ ...itemStyle, textDecoration: 'none' }} onClick={() => setOpen(false)}>
              <Icon name="shield" size={14} /> Privacidad
            </Link>
            <div style={{ height: 1, background: 'var(--border-subtle)' }} />
            <form action={signOut}>
              <button type="submit" style={itemStyle}>
                <Icon name="log-out" size={14} /> Cerrar sesión
              </button>
            </form>
          </div>
        </>
      )}

      {copied && (
        <div
          role="status"
          style={{
            position: 'absolute', top: '110%', right: 0, marginTop: 8, whiteSpace: 'nowrap', zIndex: 5,
            background: 'var(--neutral-900)', color: 'var(--text-on-accent)',
            fontSize: 'var(--fs-2xs)', fontWeight: 600, padding: '6px 10px', borderRadius: 'var(--radius-md)',
          }}
        >
          ¡Link copiado!
        </div>
      )}
    </div>
  );
}


// El papel estampado detrás de la etiqueta.
function Paper() {
  const id = useId();
  const arch = (x, y) => (
    <g transform={`translate(${x} ${y})`} fill="none">
      <path d="M0 30C0 10 15 0 30 0s30 10 30 30" stroke="var(--pf-line)" strokeWidth="7" />
      <path d="M14 30c0-9 7-14 16-14s16 5 16 14" stroke="var(--pf-accent)" strokeWidth="4" opacity=".55" />
    </g>
  );
  return (
    <svg className="pf-paper" aria-hidden="true">
      <pattern id={id} width="60" height="60" patternUnits="userSpaceOnUse">
        {arch(0, 0)}{arch(-30, 30)}{arch(30, 30)}
      </pattern>
      <rect width="100%" height="100%" fill={`url(#${id})`} />
    </svg>
  );
}

const CORNERS = [['left', 'top', 0], ['right', 'top', 90], ['right', 'bottom', 180], ['left', 'bottom', 270]];

function Plate({ children }) {
  return (
    <section className="pf-plate">
      {CORNERS.map(([x, y, turn]) => (
        <svg key={turn} className="pf-corner" viewBox="0 0 26 26" aria-hidden="true" style={{ [x]: 9, [y]: 9, transform: `rotate(${turn}deg)` }}>
          <path d="M0 0h19.2v3L4 19.2H0z" />
          <path d="M19 1.2A18 18 0 0 1 1.2 19" />
        </svg>
      ))}
      <div className="pf-in">{children}</div>
    </section>
  );
}

// Los libros leídos (booksRead, profile_books_read), deslizables. Tocar
// cualquiera abre "Mi biblioteca" (migración 046), igual que la foto y el
// número "Libros". Un libro sin portada muestra su título.
function Books({ books, href, isOwn }) {
  if (books.length === 0) {
    return isOwn ? <Link href={href} className="pf-nobooks">Agrega los libros que ya leíste</Link> : null;
  }
  return (
    <Link href={href} className="pf-books no-scrollbar" aria-label="Abrir la biblioteca">
      {books.map((book) => (
        <span key={book.book_id} className="pf-book" style={book.cover_url ? { backgroundImage: `url("${book.cover_url}")` } : undefined}>
          {!book.cover_url && book.title}
        </span>
      ))}
    </Link>
  );
}

export function PerfilScreen({ profile, isOwn, isFollowing, stats, activity, booksRead = [], myClubIds, myProfileId }) {
  const router = useRouter();
  const topRef = useRef(null);
  const [editing, setEditing] = useState(false);
  const [pickedColor, setPickedColor] = useState(null);
  const color = pickedColor ?? profile.color;
  const libraryHref = isOwn ? '/perfil/biblioteca' : `/perfil/${profile.id}/biblioteca`;
  const longestWord = Math.max(...profile.display_name.split(/\s+/).map((w) => w.length));

  function showEditor(open) {
    setEditing(open);
    topRef.current.scrollIntoView();
  }

  return (
    <div ref={topRef} className="pf" data-pf={color}>
      <div className="pf-top">
        <Paper />
        <div className="pf-head">
          {isOwn ? (
            <>
              {/* eslint-disable-next-line @next/next/no-img-element -- logo estático de /public, no una foto de contenido */}
              <img src="/logo-libris-cream.png" alt="Libris" />
              <ProfileMenu profileId={profile.id} onEdit={() => showEditor(true)} />
            </>
          ) : (
            <IconButton aria-label="Volver" onClick={() => router.back()}>
              <Icon name="arrow-left" size={20} />
            </IconButton>
          )}
        </div>

        <Plate>
          {isOwn && editing ? (
            <div className="pf-edit">
              <h1>Editar perfil</h1>
              <div className="pf-photo"><Avatar name={profile.display_name} src={profile.avatar_url} size={92} /></div>
              <EditProfileFields
                profile={profile}
                color={color}
                pickedColor={pickedColor}
                onColor={setPickedColor}
                onSaved={() => showEditor(false)}
                onCancel={() => { setPickedColor(null); showEditor(false); }}
              />
            </div>
          ) : (
            <>
              <p className="pf-ex">Ex libris</p>
              <Link href={libraryHref} className="pf-photo">
                <Avatar name={profile.display_name} src={profile.avatar_url} size={168} />
              </Link>
              <h1 className={`pf-name${profile.display_name.length > 13 ? ' is-long' : ''}`} style={{ '--w': longestWord }}>{profile.display_name}</h1>
              {profile.username && <p className="pf-user">@{profile.username}</p>}
              {profile.bio && <p className="pf-bio">{profile.bio}</p>}
              <div className="pf-stats">
                <Link href={libraryHref}><b>{stats.book_count}</b>Libros</Link>
                <div><b>{stats.follower_count}</b>Seguidores</div>
                <div><b>{stats.following_count}</b>Siguiendo</div>
              </div>
            </>
          )}
        </Plate>
      </div>

      {!isOwn && (
        <div className="pf-follow">
          <FollowButton profileId={profile.id} initialFollowing={isFollowing} />
        </div>
      )}
      <Books books={booksRead} href={libraryHref} isOwn={isOwn} />
      {isOwn && (
        <PostComposer
          profile={profile}
          trigger={(open) => (
            <button type="button" className="pf-compose" aria-label="Escribir algo sobre lo que estás leyendo" onClick={open}>
              <Avatar name={profile.display_name} src={profile.avatar_url} size={36} />
              ¿Qué estás leyendo?
            </button>
          )}
        />
      )}

      {activity.length === 0 ? (
        <div className="pf-empty">
          {isOwn ? 'Todavía no has comentado ni compartido nada.' : 'Todavía no ha compartido nada que puedas ver.'}
        </div>
      ) : (
        <div className="pf-posts">
          {/* author/isOwn/personName salen de CADA item, no de "profile":
              un repost (migración 039) muestra a quien escribió el original,
              que puede ser otra persona. */}
          {activity.map((item) => (
            <div key={item.repost_id ?? item.id} className="pf-card">
              <ActivityCard
                activity={item}
                canOpenClub={myClubIds.has(item.club_id)}
                personName={item.display_name}
                isOwn={item.profile_id === myProfileId}
                author={{ id: item.profile_id, display_name: item.display_name, avatar_url: item.avatar_url }}
                myProfileId={myProfileId}
              />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
