import { useEffect, useRef, useState } from 'react';

const SHOW = 300; // ms hasta que aparece el anillo: un toque lento no llega
export const FILL = 450; // ms que tarda el anillo en llenarse
const SLOP = 10; // px que se puede mover el dedo sin cancelar

// Mantener apretado: `onHold` se llama cuando el anillo se llena. Mover el
// dedo (deslizar, bajar la pantalla) o soltar antes lo cancela, y el toque
// corto sigue haciendo lo de siempre.
export function useHold(onHold) {
  const [holding, setHolding] = useState(false);
  const press = useRef(null);
  const swallow = useRef(false);

  function cancel() {
    clearTimeout(press.current?.show);
    clearTimeout(press.current?.done);
    press.current = null;
    setHolding(false);
  }

  useEffect(() => () => {
    clearTimeout(press.current?.show);
    clearTimeout(press.current?.done);
  }, []);

  if (!onHold) return { holding: false, handlers: undefined };

  return {
    holding,
    handlers: {
      onPointerDown(event) {
        swallow.current = false;
        if (!event.isPrimary || event.button !== 0) return;
        press.current = {
          x: event.clientX,
          y: event.clientY,
          // Desde que aparece el anillo, soltar es arrepentirse y no tocar.
          show: setTimeout(() => { swallow.current = true; setHolding(true); }, SHOW),
          done: setTimeout(() => { cancel(); navigator.vibrate?.(15); onHold(); }, SHOW + FILL),
        };
      },
      onPointerMove(event) {
        const p = press.current;
        if (p && Math.hypot(event.clientX - p.x, event.clientY - p.y) > SLOP) cancel();
      },
      onPointerUp: cancel,
      onPointerCancel: cancel,
      // El menú del teléfono para links e imágenes sale con el mismo gesto.
      onContextMenu(event) { if (press.current) event.preventDefault(); },
      onDragStart(event) { event.preventDefault(); },
      onClickCapture(event) {
        if (!swallow.current) return;
        swallow.current = false;
        event.preventDefault();
        event.stopPropagation();
      },
    },
  };
}
