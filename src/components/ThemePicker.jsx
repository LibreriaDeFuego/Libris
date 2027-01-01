'use client';

import { useState } from 'react';
import { Modal } from '@/design-system/components/feedback/Modal.jsx';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { PATH_THEMES, pathThemeOf } from '@/lib/pathThemes';

// "Tema del camino" (migración 073). Cada persona elige el suyo para este
// libro; quien administra tiene además la pestaña del club, que es lo que
// ven los que no eligieron ninguno. Se aplica al tocar, sin botón de
// guardar: el camino cambia detrás y se puede seguir probando.
//
// `clubTheme`/`myTheme` son ids o null (null = nadie eligió).
export function ThemePicker({ clubTheme, myTheme, isAdmin, error, onPickMine, onPickClub, onClose }) {
  const [scope, setScope] = useState('mine');
  const forClub = isAdmin && scope === 'club';
  const clubResolved = pathThemeOf(clubTheme);
  const selectedId = forClub ? clubResolved.id : myTheme;

  return (
    <Modal title="Tema del camino" onClose={onClose}>
      <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
        {isAdmin && (
          <div role="group" aria-label="Para quién es el tema" style={{ display: 'flex', gap: 4, padding: 4, borderRadius: 'var(--radius-md)', background: 'var(--surface-sunken)' }}>
            {[['mine', 'Solo para mí'], ['club', 'Para el club']].map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={scope === key}
                onClick={() => setScope(key)}
                style={{
                  flex: 1, minHeight: 40, border: 'none', borderRadius: 'var(--radius-sm)', cursor: 'pointer',
                  fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--text-primary)',
                  background: scope === key ? 'var(--surface-card)' : 'transparent',
                  boxShadow: scope === key ? 'var(--shadow-sm)' : 'none',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}

        <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--text-secondary)', lineHeight: 'var(--lh-snug)' }}>
          {forClub
            ? 'Así verán este libro todos los que no hayan elegido un tema propio.'
            : 'Cambia cómo ves el camino de este libro. Nadie más lo nota.'}
          {forClub && myTheme && ` Tú tienes puesto ${pathThemeOf(myTheme).name}, así que seguirás viendo el tuyo.`}
        </div>

        {error && (
          <div role="alert" style={{ position: 'sticky', top: 0, zIndex: 1, color: 'var(--danger)', fontSize: 'var(--fs-xs)', background: 'var(--danger-bg)', borderRadius: 'var(--radius-md)', padding: 10 }}>
            {error}
          </div>
        )}

        {!forClub && (
          <button
            type="button"
            aria-pressed={myTheme === null}
            onClick={() => onPickMine(null)}
            style={{
              display: 'flex', alignItems: 'center', gap: 10, minHeight: 52, padding: '8px 12px', textAlign: 'left', cursor: 'pointer',
              borderRadius: 'var(--radius-md)', background: 'var(--surface-card)', color: 'var(--text-primary)',
              border: myTheme === null ? '2px solid var(--accent-500)' : '2px solid var(--border-subtle)',
            }}
          >
            <Icon name="users" size={18} color="var(--text-secondary)" />
            <span style={{ flex: 1, fontSize: 'var(--fs-sm)', fontWeight: 700 }}>Usar el del club: {clubResolved.name}</span>
            {myTheme === null && <Icon name="check" size={18} color="var(--accent-600)" strokeWidth={3} />}
          </button>
        )}

        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '16px 12px' }}>
          {PATH_THEMES.map((t) => {
            const selected = t.id === selectedId;
            return (
              <button
                key={t.id}
                type="button"
                aria-pressed={selected}
                onClick={() => (forClub ? onPickClub(t.id) : onPickMine(t.id))}
                style={{ display: 'flex', flexDirection: 'column', gap: 6, padding: 0, border: 'none', background: 'none', textAlign: 'left', cursor: 'pointer', color: 'var(--text-primary)' }}
              >
                <span
                  style={{
                    position: 'relative', width: '100%', aspectRatio: '3 / 4', borderRadius: 'var(--radius-md)', overflow: 'hidden',
                    background: `var(--surface-sunken) center / cover no-repeat url(/temas/${t.id}.webp)`,
                    boxShadow: selected ? '0 0 0 3px var(--accent-500)' : 'inset 0 0 0 1px rgba(27,27,31,.14)',
                  }}
                >
                  {selected && (
                    <span style={{ position: 'absolute', right: 6, bottom: 6, width: 26, height: 26, borderRadius: '50%', background: 'var(--accent-500)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <Icon name="check" size={15} color="#fff" strokeWidth={3} />
                    </span>
                  )}
                </span>
                <span>
                  <span style={{ display: 'block', fontSize: 'var(--fs-sm)', fontWeight: 700, lineHeight: 1.2 }}>{t.name}</span>
                  <span style={{ display: 'block', fontSize: 'var(--fs-2xs)', color: 'var(--text-secondary)', lineHeight: 1.3, marginTop: 2 }}>{t.hint}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </Modal>
  );
}
