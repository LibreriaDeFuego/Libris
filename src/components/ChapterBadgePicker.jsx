'use client';

import { useState, useTransition } from 'react';
import { toggleChapterBadge } from '@/app/actions/clubs';
import { CHAPTER_BADGE_TYPES } from '@/lib/chapterBadges';

// El selector de emoción de un capítulo (migración 067, ampliada en la
// 068) — compartido entre la barra de Comentarios (botón "Tu emoción",
// junto al nombre del capítulo) y el broche de "Emoción" del panel de
// Agregar: mismo componente, dos lugares desde donde llegar a él.
// Optimista: el toque cambia el estado local al toque, antes de que
// vuelva el servidor — si falla, vuelve a lo que había.
//
// Cada opción muestra el emoji y, debajo, la palabra de lo que es —
// con tantas para elegir ya no alcanza con círculos de emoji solo
// (antes de la 068 eran seis, se distinguían a simple vista). Se
// probaron encabezados por familia, categorías en chips, un buscador
// y un atajo por uso reciente antes de esto — pedido explícito: nada
// de categorizar, una sola grilla, sin más.
export function ChapterBadgePicker({ chapterId, clubBookId, myProfileId, badges = [] }) {
  const myEntry = badges.find((b) => b.profileId === myProfileId);
  const [myKind, setMyKind] = useState(myEntry?.kind ?? null);
  const [error, setError] = useState(null);
  const [pending, startTransition] = useTransition();
  const others = badges.filter((b) => b.profileId !== myProfileId);

  function handlePick(kind) {
    if (pending) return;
    const previous = myKind;
    const next = myKind === kind ? null : kind;
    setMyKind(next);
    setError(null);

    const formData = new FormData();
    formData.set('chapterId', chapterId);
    formData.set('clubBookId', clubBookId);
    formData.set('kind', kind);
    startTransition(async () => {
      const result = await toggleChapterBadge(formData);
      if (result?.error) {
        setMyKind(previous); // vuelve a lo que había si falló
        setError(result.error);
      }
    });
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <div>
        <div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--text-primary)' }}>¿Cómo te dejó este capítulo?</div>
        <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--text-tertiary)', marginTop: 2 }}>
          Una sola, se ve para todo el club. Toca la misma para sacarla.
        </div>
      </div>

      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
        {CHAPTER_BADGE_TYPES.map((b) => {
          const selected = myKind === b.kind;
          return (
            <button
              key={b.kind}
              type="button"
              aria-label={`${b.label}${selected ? ' — elegida' : ''}`}
              aria-pressed={selected}
              onClick={() => handlePick(b.kind)}
              disabled={pending}
              style={{
                width: 76, padding: '9px 4px', borderRadius: 'var(--radius-md)',
                background: selected ? b.bg : 'var(--surface-sunken)',
                border: selected ? `2px solid ${b.text}` : '2px solid transparent',
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                cursor: 'pointer', opacity: pending ? 0.7 : 1, fontFamily: 'var(--font-body)',
              }}
            >
              <span style={{ fontSize: 21, lineHeight: 1 }}>{b.emoji}</span>
              <span style={{ fontSize: 10, fontWeight: 700, lineHeight: 1.15, textAlign: 'center', color: selected ? b.text : 'var(--text-secondary)' }}>
                {b.label}
              </span>
            </button>
          );
        })}
      </div>

      {error && (
        <div style={{ fontSize: 'var(--fs-2xs)', color: 'var(--danger)' }}>{error}</div>
      )}

      {others.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 6, paddingTop: 10, borderTop: '1px solid var(--border-subtle)' }}>
          <div style={{ fontSize: 'var(--fs-2xs)', fontWeight: 700, color: 'var(--text-tertiary)', textTransform: 'uppercase', letterSpacing: '.03em' }}>
            También en este capítulo
          </div>
          {others.map((o) => (
            <div key={o.profileId} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--fs-xs)', color: 'var(--text-primary)' }}>
              <span style={{ fontSize: 15 }}>{CHAPTER_BADGE_TYPES.find((b) => b.kind === o.kind)?.emoji}</span>
              <span>{o.displayName}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
