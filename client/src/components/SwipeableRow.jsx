import { useRef, useState } from 'react';

/** Swipe left to reveal available actions. CSS handles vertical scrolling. Tap row to open editor. */
export default function SwipeableRow({ children, onEdit, onDelete, onCopy }) {
  const REVEAL = onCopy ? 210 : 148;
  const SNAP = REVEAL * 0.4;
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const live = useRef(0);
  const drag = useRef({
    active: false,
    startX: 0,
    startY: 0,
    startOff: 0,
    horizontal: false,
  });

  const close = () => {
    live.current = 0;
    setOffset(0);
  };

  const cancelDrag = () => {
    if (!drag.current.active) return;
    drag.current.active = false;
    setDragging(false);
    live.current = drag.current.startOff;
    setOffset(live.current);
  };

  const onTouchStart = (e) => {
    if (e.touches.length !== 1) return cancelDrag();
    const t = e.touches[0];
    drag.current = {
      active: true,
      startX: t.clientX,
      startY: t.clientY,
      startOff: live.current,
      horizontal: false,
    };
    setDragging(true);
  };

  const onTouchMove = (e) => {
    if (!drag.current.active) return;
    const t = e.touches[0];
    const dx = t.clientX - drag.current.startX;
    const dy = t.clientY - drag.current.startY;
    if (!drag.current.horizontal) {
      if (Math.abs(dx) > 12 && Math.abs(dx) > Math.abs(dy) * 1.5) {
        drag.current.horizontal = true;
      } else if (Math.abs(dy) > 12) {
        drag.current.active = false;
        setDragging(false);
        return;
      }
    }
    if (!drag.current.horizontal) return;
    const next = Math.min(0, Math.max(-REVEAL, drag.current.startOff + dx));
    live.current = next;
    setOffset(next);
  };

  const onTouchEnd = () => {
    if (!drag.current.active) {
      drag.current.active = false;
      setDragging(false);
      return;
    }
    const wasHorizontal = drag.current.horizontal;
    drag.current.active = false;
    drag.current.horizontal = false;
    setDragging(false);

    if (!wasHorizontal) return;

    const x = live.current;
    const snapped = x < -SNAP ? -REVEAL : 0;
    live.current = snapped;
    setOffset(snapped);
  };

  const revealed = offset < -14;

  return (
    <div className={`swipe-row-wrap${offset < 0 ? ' swipe-row-wrap--open' : ''}`}>
      <div
        className="swipe-row-actions"
        aria-hidden={!revealed}
        style={{ visibility: revealed ? 'visible' : 'hidden' }}
      >
        {onCopy && (
          <button
            type="button"
            className="swipe-act swipe-copy"
            onClick={() => {
              close();
              onCopy();
            }}
          >
            Copy
          </button>
        )}
        <button
          type="button"
          className="swipe-act swipe-act-edit"
          onClick={() => {
            close();
            onEdit?.();
          }}
        >
          Edit
        </button>
        <button
          type="button"
          className="swipe-act swipe-act-del"
          onClick={() => {
            close();
            onDelete?.();
          }}
        >
          Del
        </button>
      </div>
      <div
        className={`swipe-row-panel${dragging ? ' swipe-row-panel--drag' : ''}`}
        style={{ transform: `translate3d(${offset}px,0,0)` }}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
        onTouchCancel={cancelDrag}
      >
        {children}
      </div>
    </div>
  );
}
