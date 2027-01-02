import { useRef } from 'react';

const START = 10; // px para saber hacia dónde va el dedo
const DONE = 44; // px para que cuente

// Deslizar sobre el banderín de "Crear club": a los lados avisa con
// onSwipeX(±1) y, si partió dentro de [data-swipe-y], hacia arriba o abajo con
// onSwipeY(±1). El resto del banderín deja bajar la pantalla con normalidad:
// qué gesto toma el navegador lo decide `touch-action` en newClub.css.
export function useBannerSwipe({ onSwipeX, onSwipeY }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const justSwiped = useRef(false);

  const still = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function enter(transform) {
    const el = ref.current;
    el.style.transform = '';
    if (!still()) el.animate([{ transform, opacity: 0.2 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.3,1)' });
  }

  function onPointerDown(event) {
    justSwiped.current = false;
    // Dentro de un campo que se está escribiendo, o con el mouse sobre
    // cualquier campo, arrastrar es seleccionar texto.
    const field = event.target.closest('textarea, input');
    if (!event.isPrimary || event.button !== 0 || (field && (field === document.activeElement || event.pointerType === 'mouse'))) return;
    drag.current = { id: event.pointerId, x: event.clientX, y: event.clientY, axis: null, vertical: Boolean(event.target.closest('[data-swipe-y]')) };
  }

  function onPointerMove(event) {
    const d = drag.current;
    if (!d || d.id !== event.pointerId) return;
    const dx = event.clientX - d.x;
    const dy = event.clientY - d.y;
    if (!d.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < START) return;
      d.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (d.axis === 'y' && !d.vertical) { drag.current = null; return; }
      ref.current.setPointerCapture(event.pointerId);
      justSwiped.current = true;
    }
    d.move = d.axis === 'x' ? dx : dy;
    if (!still()) ref.current.style.transform = d.axis === 'x' ? `translateX(${dx * 0.7}px)` : `translateY(${Math.max(-16, Math.min(16, dy * 0.2))}px)`;
  }

  function onPointerUp(event) {
    const d = drag.current;
    drag.current = null;
    if (!d?.axis) return;
    const step = d.move < 0 ? 1 : -1;
    if (event.type === 'pointercancel' || Math.abs(d.move) < DONE) { ref.current.style.transform = ''; return; }
    if (d.axis === 'x') {
      onSwipeX(step);
      enter(`translateX(${step * 70}%)`);
    } else {
      onSwipeY(step);
      ref.current.style.transform = '';
    }
  }

  // Soltar encima de un botón después de deslizar no es tocarlo.
  function onClickCapture(event) {
    if (!justSwiped.current) return;
    justSwiped.current = false;
    event.preventDefault();
    event.stopPropagation();
  }

  return { ref, onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp, onClickCapture };
}
