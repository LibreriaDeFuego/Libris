'use client';

import { useEffect, useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { updateClubPreferences, leaveClub, deleteClubBook, promoteAdmin, demoteAdmin, respondToJoinRequest } from '@/app/actions/clubs';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { Avatar } from '@/design-system/components/core/Avatar.jsx';
import { VISIBILITY_OPTIONS } from '@/components/VisibilityOption';
import { PlaceAutocompleteInput } from '@/components/PlaceAutocompleteInput';
import { BannerRow, ClubBanner, MONTHS } from '@/components/ClubBanner';
import { BANNER_MODELS } from '@/lib/clubBanners';
import { PROFILE_COLORS } from '@/lib/profileColors';
import { googleMapsUrl } from '@/lib/meetingFormat';
import '@/components/preferenciasPage.css';

const ADMIN_LIMIT = 3;
const JOIN_MODE_TO_VISIBILITY = { open: 'publico', request: 'solicitud', invite: 'privado' };
const WEEKDAYS = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
const nameOf = (list, id) => list.find((item) => item.id === id).name;

function toFormData(values) {
  const formData = new FormData();
  for (const [key, value] of Object.entries(values)) formData.set(key, value);
  return formData;
}

function isUrl(text) {
  try {
    return Boolean(new URL(text));
  } catch {
    return false;
  }
}

// Un ajuste: el valor en grande y, al tocarlo, lo que hace falta para
// cambiarlo ahí mismo. El panel cerrado sigue montado (`hidden`), así no se
// pierde lo escrito al abrir otro.
function Setting({ id, open, onToggle, label, value, sub, lead, children }) {
  const expanded = open === id;
  return (
    <div className="cp-setting">
      <button type="button" className="cp-line" aria-expanded={expanded} aria-controls={`cp-${id}`} onClick={() => onToggle(id)}>
        {lead}
        <span>
          <small>{label}</small>
          <b>{value}</b>
          {sub && <span>{sub}</span>}
        </span>
        <Icon name="chevron-right" size={24} />
      </button>
      <div className="cp-panel" id={`cp-${id}`} hidden={!expanded}>{children}</div>
    </div>
  );
}

// La puerta del club: abierta, con timbre o con candado.
function Door({ kind }) {
  return (
    <svg viewBox="0 0 80 100" width="54" aria-hidden="true">
      <path d="M9 96V6h62v90z" fill="#D8C29A" />
      {kind === 'publico' ? (
        <>
          <path d="M15 12h50v84H15z" fill="#FFD071" />
          <path d="M34 62h19v24h-19zM38 46h11v14H38zM35 86h3v9h-3zM49 86h3v9h-3z" fill="#A33A16" />
          <path d="M15 12 31 19v71l-16 6z" fill="var(--pf-bg)" />
          <path d="M18 24l9 3.500v20L18 47zM18 54h9v28l-9 4z" fill="var(--pf-ink)" opacity=".55" />
        </>
      ) : (
        <>
          <path d="M19 12h42v84H19z" fill="var(--pf-bg)" />
          <path d="M25 20h12v24H25zM43 20h12v24H43zM25 52h12v34H25zM43 52h12v34H43z" fill="var(--pf-ink)" opacity=".55" />
          {kind === 'solicitud' ? (
            <>
              <circle cx="40" cy="32" r="9" fill="var(--pf-accent)" />
              <path d="M36 35.500h8c-1.5-1.5-1-3-1.300-5a2.7 2.7 0 0 0-5.4 0c-.3 2 .2 3.5-1.300 5z" fill="var(--pf-ink)" />
              <circle cx="56" cy="50" r="2.4" fill="var(--pf-accent)" />
            </>
          ) : (
            <>
              <path d="M35 49v-5a5 5 0 0 1 10 0v5" fill="none" stroke="var(--pf-accent)" strokeWidth="3" />
              <rect x="31" y="48" width="18" height="15" rx="2.5" fill="var(--pf-accent)" />
              <path d="M40 53.500v4.5" stroke="var(--pf-ink)" strokeWidth="3" strokeLinecap="round" />
            </>
          )}
        </>
      )}
      <path d="M4 96h72v4H4z" fill="#8F7746" />
    </svg>
  );
}

// Nombrar o sacar a un administrador. Nunca se puede sacar al único que
// queda: lo impide el servidor con un mensaje claro.
function RoleButton({ clubId, member, disabled, onError }) {
  const [pending, startTransition] = useTransition();
  const isAdminRow = member.role === 'admin';

  function toggle() {
    onError(null);
    startTransition(async () => {
      const result = await (isAdminRow ? demoteAdmin : promoteAdmin)(toFormData({ clubId, profileId: member.profile_id }));
      if (result?.error) onError(result.error);
    });
  }

  return (
    <button type="button" className="cp-btn" onClick={toggle} disabled={pending || disabled} aria-label={`${isAdminRow ? 'Sacar admin' : 'Hacer admin'}: ${memberName(member)}`}>
      {pending ? '…' : isAdminRow ? 'Sacar admin' : 'Hacer admin'}
    </button>
  );
}

const memberName = (member) => member.profiles?.display_name ?? 'Alguien';

// Quienes administran, en grande, con el lugar que queda libre a la vista. El
// resto de los integrantes se abre desde ese lugar o, si no hay, desde su
// propia línea.
function People({ clubId, roster, isAdmin, currentUserId, open, onToggle }) {
  const [error, setError] = useState(null);
  const admins = roster.filter((m) => m.role === 'admin');
  const others = roster.filter((m) => m.role !== 'admin');
  const isFull = admins.length >= ADMIN_LIMIT;
  const hasSlot = isAdmin && !isFull && others.length > 0;
  const expanded = open === 'gente';
  const you = (member) => member.profile_id === currentUserId && <i> (tú)</i>;
  const toggle = { 'aria-expanded': expanded, 'aria-controls': 'cp-gente', onClick: () => onToggle('gente') };

  return (
    <section className="cp-people">
      <h2>Administradores <span>{admins.length} de {ADMIN_LIMIT}</span></h2>
      <div className="cp-admins">
        {admins.map((member) => (
          <div key={member.profile_id}>
            <Link href={`/perfil/${member.profile_id}`}>
              <Avatar name={memberName(member)} src={member.profiles?.avatar_url} size={76} />
              <b>{memberName(member)}{you(member)}</b>
            </Link>
            {isAdmin && <RoleButton clubId={clubId} member={member} onError={setError} />}
          </div>
        ))}
        {hasSlot && (
          <button type="button" className="cp-slot" {...toggle}>
            <span><Icon name="plus" size={28} /></span>
            <b>Nombrar a alguien más</b>
          </button>
        )}
      </div>
      {error && <p className="cp-error" role="alert">{error}</p>}

      {others.length > 0 && !hasSlot && (
        <button type="button" className="cp-line" {...toggle}>
          <span><small>Otros integrantes</small><b>{others.length} {others.length === 1 ? 'persona' : 'personas'}</b></span>
          <Icon name="chevron-right" size={24} />
        </button>
      )}
      <div id="cp-gente" className="cp-panel" hidden={!expanded || others.length === 0}>
        {isAdmin && (
          <p className="cp-note">
            {isFull
              ? 'Ya hay 3 administradores. Saca a uno antes de agregar otro.'
              : 'Hasta 3 por club, todos con las mismas facultades: editar el club, los capítulos y nombrar a otros administradores.'}
          </p>
        )}
        {others.map((member) => (
          <div key={member.profile_id} className="cp-member">
            <Link href={`/perfil/${member.profile_id}`}>
              <Avatar name={memberName(member)} src={member.profiles?.avatar_url} size={42} />
              <b>{memberName(member)}{you(member)}</b>
            </Link>
            {isAdmin && <RoleButton clubId={clubId} member={member} disabled={isFull} onError={setError} />}
          </div>
        ))}
      </div>
    </section>
  );
}

// Una solicitud pendiente: quién la mandó, su mensaje si escribió uno, y
// los botones para aprobar o rechazar.
function JoinRequest({ request, onAnswered }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(null);
  const name = request.profiles?.display_name ?? 'Alguien';

  function respond(decision) {
    setError(null);
    startTransition(async () => {
      const result = await respondToJoinRequest(toFormData({ requestId: request.id, decision }));
      if (result?.error) setError(result.error);
      else onAnswered(request.id, decision === 'approve' ? `Sumaste a ${name} al club.` : `Rechazaste la solicitud de ${name}.`);
    });
  }

  return (
    <section className="cp-request">
      <h2><Avatar name={name} size={48} /><span>{name} quiere entrar</span></h2>
      {request.message && <p>“{request.message}”</p>}
      <div className="cp-pair">
        <button type="button" className="cp-btn" onClick={() => respond('reject')} disabled={pending}>Rechazar</button>
        <button type="button" className="cp-btn is-main" onClick={() => respond('approve')} disabled={pending}>Aceptar</button>
      </div>
      {error && <p className="cp-error" role="alert">{error}</p>}
    </section>
  );
}

// Eliminar el libro o salir del club: qué pasa, y recién ahí el sí.
function ConfirmPanel({ id, text, error, pending, pendingLabel, label, onCancel, onConfirm }) {
  return (
    <div className="cp-confirm" id={`cp-${id}`}>
      <p>{text}</p>
      {error && <p className="cp-error" role="alert">{error}</p>}
      <div className="cp-pair">
        <button type="button" className="cp-btn" onClick={onCancel}>Cancelar</button>
        <button type="button" className="cp-btn is-danger" onClick={onConfirm} disabled={pending}>{pending ? pendingLabel : label}</button>
      </div>
    </div>
  );
}

// Lo que guarda "Guardar cambios", con los nombres que espera
// updateClubPreferences.
const savedValues = (club) => ({
  clubName: club.name,
  visibility: JOIN_MODE_TO_VISIBILITY[club.join_mode] ?? (club.is_private ? 'privado' : 'publico'),
  meetingAt: club.meeting_at ? club.meeting_at.slice(0, 16) : '',
  meetingMode: club.meeting_mode ?? 'link',
  meetingLink: club.meeting_link ?? '',
  meetingPlace: club.meeting_place ?? '',
});

// Revisado antes de enviar para poder abrir el ajuste que falta: el
// servidor vuelve a revisar lo mismo.
function findProblem({ clubName, meetingAt, meetingMode, meetingLink, meetingPlace }) {
  if (!clubName.trim()) return ['nombre', 'El club necesita un nombre.'];
  if (!meetingAt) return null;
  if (meetingMode === 'lugar') return meetingPlace.trim() ? null : ['reunion', 'Pon la dirección o el nombre del lugar de la reunión.'];
  if (!meetingLink.trim()) return ['reunion', 'Pon el link de la reunión.'];
  return isUrl(meetingLink.trim()) ? null : ['reunion', 'Pega el link completo, con https:// al comienzo.'];
}

export function PreferenciasScreen({ club, clubBookId, isAdmin, currentUserId, roster, pendingRequests = [], canChooseBanner }) {
  const router = useRouter();
  const { book, banner } = club;
  const [saved, setSaved] = useState(() => savedValues(club));
  const [values, setValues] = useState(saved);
  const [open, setOpen] = useState(null);
  const [error, setError] = useState(null);
  const [justSaved, setJustSaved] = useState(false);
  const [pending, startSave] = useTransition();
  const [answered, setAnswered] = useState([]); // [{ id, text }]
  const [exitError, setExitError] = useState(null);
  const [exitPending, startExit] = useTransition();

  const dirty = isAdmin && Object.keys(values).some((key) => values[key] !== saved[key]);
  const waiting = pendingRequests.filter((request) => !answered.some((a) => a.id === request.id));
  const visibility = VISIBILITY_OPTIONS.find((option) => option.value === values.visibility);
  const { meetingAt, meetingMode } = values;
  const weekday = meetingAt && WEEKDAYS[new Date(meetingAt).getDay()];
  const month = meetingAt && MONTHS[Number(meetingAt.slice(5, 7)) - 1];
  const meetingSub = !meetingAt ? 'Opcional' : meetingMode === 'lugar' ? values.meetingPlace : 'Por link';

  useEffect(() => {
    if (!dirty) return;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  function change(key, value) {
    setValues((current) => ({ ...current, [key]: value }));
    setError(null);
    setJustSaved(false);
  }

  function toggle(id) {
    setExitError(null);
    setOpen((current) => (current === id ? null : id));
  }

  // Lo que lleva a otra pantalla (la flecha, el banderín, un perfil) avisa
  // primero si hay algo sin guardar. El mapa no: se abre aparte.
  function guardExit(e) {
    if (!dirty || !e.target.closest('a[href]:not([target]), .cp-head button')) return;
    if (window.confirm('Tienes cambios sin guardar. ¿Quieres salir sin guardarlos?')) return;
    e.preventDefault();
    e.stopPropagation();
  }

  function save(e) {
    e.preventDefault();
    if (pending || !dirty) return;
    const problem = findProblem(values);
    if (problem) {
      setOpen(problem[0]);
      setError(problem[1]);
      return;
    }
    setError(null);
    startSave(async () => {
      const result = await updateClubPreferences(null, toFormData({ clubId: club.id, ...values }));
      if (result?.error) {
        setError(result.error);
      } else {
        setSaved(values);
        setJustSaved(true);
        setOpen(null);
      }
    });
  }

  function exitWith(action, data) {
    setExitError(null);
    startExit(async () => {
      const result = await action(toFormData(data));
      if (result?.error) setExitError(result.error);
    });
  }

  return (
    <div className="cp" data-pf={banner.color} onClickCapture={guardExit}>
      <div className="bn-wall">
        <header className="cw-head cp-head">
          <IconButton aria-label="Volver" onClick={() => router.push('/')}>
            <Icon name="arrow-left" size={20} />
          </IconButton>
          <h1>Preferencias</h1>
        </header>
        {/* El mismo banderín de "Mis clubes de lectura", acá solo para mirar. */}
        <div inert><BannerRow><ClubBanner club={club} size="wide" currentUserId={currentUserId} /></BannerRow></div>
      </div>

      <div className="cp-sheet">
        <div role="status">{answered.map((a) => <p key={a.id} className="cp-answered">{a.text}</p>)}</div>
        {waiting.map((request) => (
          <JoinRequest key={request.id} request={request} onAnswered={(id, text) => setAnswered((list) => [...list, { id, text }])} />
        ))}

        {isAdmin ? (
          <form id="cp-form" onSubmit={save} noValidate>
            <Setting
              id="reunion" open={open} onToggle={toggle} label="Próxima reunión"
              lead={<span className="cp-day">{meetingAt ? <><small>{weekday}</small>{Number(meetingAt.slice(8, 10))}</> : <Icon name="calendar-plus" size={46} strokeWidth={1.6} />}</span>}
              value={meetingAt ? `${month}, ${meetingAt.slice(11, 16)}` : 'Sin fecha'}
              sub={meetingSub}
            >
              <label className="cp-label" htmlFor="cp-fecha">Fecha y hora</label>
              <input id="cp-fecha" type="datetime-local" value={meetingAt} onChange={(e) => change('meetingAt', e.target.value)} />
              {meetingAt && <p className="cp-when" aria-live="polite">{weekday} {Number(meetingAt.slice(8, 10))} de {month} de {meetingAt.slice(0, 4)}, {meetingAt.slice(11, 16)}</p>}
              <div className="cp-modes" role="radiogroup" aria-label="Cómo se juntan">
                {[['lugar', 'map-pin', 'En un lugar'], ['link', 'video', 'Por link']].map(([mode, icon, label]) => (
                  <label key={mode}>
                    <input type="radio" name="meetingMode" checked={meetingMode === mode} onChange={() => change('meetingMode', mode)} />
                    <span><Icon name={icon} size={17} />{label}</span>
                  </label>
                ))}
              </div>
              <div hidden={meetingMode !== 'lugar'}>
                <label className="cp-label" htmlFor="cp-lugar">Dirección o nombre del lugar</label>
                <PlaceAutocompleteInput id="cp-lugar" name="meetingPlace" placeholder="Café Martínez, San Martín 450" defaultValue={club.meeting_place ?? ''} onChange={(value) => change('meetingPlace', value)} />
                {values.meetingPlace.trim() ? (
                  <a className="cp-map" href={googleMapsUrl(values.meetingPlace.trim())} target="_blank" rel="noopener noreferrer">
                    <Icon name="map-pin" size={17} />Comprobar en Google Maps
                  </a>
                ) : (
                  <p className="cp-note">Escribe el nombre o la dirección, y la comuna.</p>
                )}
              </div>
              <div hidden={meetingMode === 'lugar'}>
                <label className="cp-label" htmlFor="cp-link">Link de la reunión</label>
                <input id="cp-link" type="url" placeholder="https://meet.google.com/…" value={values.meetingLink} onChange={(e) => change('meetingLink', e.target.value)} />
              </div>
              <p className="cp-note">{meetingAt ? 'El club la ve arriba de todo en su pantalla.' : 'Sin fecha, el club no ve ninguna reunión.'}</p>
            </Setting>

            <Setting
              id="visibilidad" open={open} onToggle={toggle} label="Quién ve este club" value={visibility.title}
              sub={saved.visibility === 'solicitud' && waiting.length === 0 && 'No hay solicitudes esperando respuesta'}
            >
              <div className="cp-doors" role="radiogroup" aria-label="Quién ve este club">
                {VISIBILITY_OPTIONS.map((option) => (
                  <label key={option.value}>
                    <input type="radio" name="visibility" checked={values.visibility === option.value} onChange={() => change('visibility', option.value)} />
                    <span><Door kind={option.value} /><b>{option.title}</b></span>
                  </label>
                ))}
              </div>
              <p className="cp-note" aria-live="polite">{visibility.description}</p>
            </Setting>

            <Setting id="nombre" open={open} onToggle={toggle} label="Nombre" value={values.clubName.trim() || 'Sin nombre'}>
              <input type="text" aria-label="Nombre del club" value={values.clubName} onChange={(e) => change('clubName', e.target.value)} />
            </Setting>

            {/* Sin la migración 077 no hay dónde guardarlo. */}
            {canChooseBanner && (
              <div className="cp-setting">
                <Link href={`/club/${club.id}/preferencias/banderin`} className="cp-line">
                  <span>
                    <small>Banderín</small>
                    <b>{nameOf(BANNER_MODELS, banner.model)}, {nameOf(PROFILE_COLORS, banner.color).toLowerCase()}</b>
                  </span>
                  <Icon name="chevron-right" size={24} />
                </Link>
              </div>
            )}
          </form>
        ) : (
          <p className="cp-readonly">
            Solo los administradores de <b>{club.name}</b> pueden cambiar el nombre, el banderín, la visibilidad, la reunión, el libro y los capítulos.
          </p>
        )}

        <People clubId={club.id} roster={roster} isAdmin={isAdmin} currentUserId={currentUserId} open={open} onToggle={toggle} />

        <div className="cp-pair cp-exits">
          {book && isAdmin && (
            <button type="button" className="cp-btn is-warn" aria-expanded={open === 'eliminar'} onClick={() => toggle('eliminar')}>
              <Icon name="trash-2" size={17} />Eliminar libro
            </button>
          )}
          <button type="button" className="cp-btn is-warn" aria-expanded={open === 'salir'} onClick={() => toggle('salir')}>
            <Icon name="log-out" size={17} />Salir del club
          </button>
        </div>
        {open === 'eliminar' && (
          <ConfirmPanel
            id="eliminar"
            text={<>Se borran para siempre los capítulos, comentarios, progreso de lectura y preguntas de <b>{book?.title}</b>, de todo el club, no solo lo tuyo. No se puede deshacer. Si solo quieres corregir el título, el autor o la portada, toca el lápiz del libro en “Tu camino”.</>}
            error={exitError} pending={exitPending} pendingLabel="Eliminando…" label="Sí, eliminar"
            onCancel={() => toggle('eliminar')}
            onConfirm={() => exitWith(deleteClubBook, { clubId: club.id, clubBookId })}
          />
        )}
        {open === 'salir' && (
          <ConfirmPanel
            id="salir"
            text={<>Dejas de ver <b>{club.name}</b> y su actividad. Tus comentarios y tu progreso quedan guardados por si vuelves a entrar con el link de invitación.</>}
            error={exitError} pending={exitPending} pendingLabel="Saliendo…" label="Sí, salir"
            onCancel={() => toggle('salir')}
            onConfirm={() => exitWith(leaveClub, { clubId: club.id })}
          />
        )}
      </div>

      {(dirty || justSaved) && (
        <div className="cp-save">
          <p role={error ? 'alert' : 'status'} className={error ? 'is-error' : undefined}>{error ?? (dirty ? 'Tienes cambios sin guardar' : 'Cambios guardados.')}</p>
          {dirty && <button type="submit" form="cp-form" className="cp-btn is-main" disabled={pending}>{pending ? 'Guardando…' : 'Guardar cambios'}</button>}
        </div>
      )}
    </div>
  );
}
