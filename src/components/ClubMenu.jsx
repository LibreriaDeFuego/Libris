'use client';

import { useEffect, useRef, useState } from 'react';
import { Icon } from '@/design-system/components/core/Icon.jsx';
import { IconButton } from '@/design-system/components/core/IconButton.jsx';

// Los tres puntos de "Mis clubes de lectura": lo que se puede hacer con el
// club que está al centro. Sin `onDecorate`, ese club no se administra y la
// opción lo explica.
export function ClubMenu({ club, onDecorate, onOpen }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    if (!open) return;
    const outside = (event) => { if (!ref.current.contains(event.target)) setOpen(false); };
    const escape = (event) => {
      if (event.key !== 'Escape') return;
      setOpen(false);
      ref.current.querySelector('button').focus();
    };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', outside);
      document.removeEventListener('keydown', escape);
    };
  }, [open]);

  function toggle() {
    if (!open) onOpen();
    setOpen(!open);
  }

  return (
    <div className="cw-menu" ref={ref}>
      <IconButton aria-label="Más opciones" aria-expanded={open} onClick={toggle}>
        <Icon name="ellipsis-vertical" size={20} />
      </IconButton>
      {open && (
        <div className="cw-options">
          <button type="button" disabled={!onDecorate} onClick={onDecorate}>
            <Icon name="paintbrush" size={22} />
            <span><b>Decorar</b>{onDecorate ? club.name : `Solo quien administra ${club.name} puede hacerlo.`}</span>
          </button>
        </div>
      )}
    </div>
  );
}
