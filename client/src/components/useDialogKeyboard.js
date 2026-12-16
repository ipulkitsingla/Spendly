import { useEffect } from 'react';

// Existing dialogs close through their backdrop, which also enforces each form's busy state.
export default function useDialogKeyboard() {
  useEffect(() => {
    const selector = '.modal-backdrop, .sheet-backdrop';
    const focusable =
      'button:enabled, input:enabled, select:enabled, textarea:enabled, a[href], [tabindex="0"]';
    let active;
    let trigger;
    function syncDialog() {
      const next = document.querySelector(selector);
      if (active === next) return;
      if (!next) trigger?.focus({ preventScroll: true });
      active = next;
      if (!next) return;
      if (!next.contains(document.activeElement)) {
        trigger = document.activeElement;
        next.querySelector(focusable)?.focus({ preventScroll: true });
      }
    }
    function handle(event) {
      if (!active || event.defaultPrevented) return;
      if (event.key === 'Escape') {
        event.preventDefault();
        active.click();
      } else if (event.key === 'Tab') {
        const items = Array.from(active.querySelectorAll(focusable)).filter(
          (el) => el.getClientRects().length,
        );
        if (!items.length) return;
        const [first] = items;
        const last = items[items.length - 1];
        if (
          document.activeElement === (event.shiftKey ? first : last) ||
          !active.contains(document.activeElement)
        ) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      }
    }
    const observer = new MutationObserver(syncDialog);
    observer.observe(document.getElementById('root'), { subtree: true, childList: true });
    document.addEventListener('keydown', handle);
    return () => {
      observer.disconnect();
      document.removeEventListener('keydown', handle);
    };
  }, []);
}
