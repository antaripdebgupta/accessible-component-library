import { useEffect, useRef, type RefObject } from 'react';
import { captureFocusAncestors, restoreFocus, type FocusTargetRef } from './restore-focus';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  "[tabindex]:not([tabindex='-1'])",
].join(',');

export function useFocusTrap({
  containerRef,
  active,
  initialFocusRef,
  returnFocusRef,
  returnFocusTo,
}: {
  containerRef: RefObject<HTMLElement>;
  active: boolean;
  initialFocusRef?: RefObject<HTMLElement>;
  returnFocusRef?: RefObject<HTMLElement>;
  returnFocusTo?: FocusTargetRef;
}) {
  const previouslyFocused = useRef<HTMLElement | null>(null);
  const ancestorsRef = useRef<HTMLElement[]>([]);

  useEffect(() => {
    if (!active) return;
    previouslyFocused.current = returnFocusRef?.current ?? (document.activeElement as HTMLElement);
    ancestorsRef.current = captureFocusAncestors(previouslyFocused.current);

    const container = containerRef.current;
    if (!container) return;

    const focusables = () =>
      Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));

    const toFocus = initialFocusRef?.current ?? focusables()[0] ?? container;
    toFocus?.focus();

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Tab') return;
      const els = focusables();
      if (els.length === 0) {
        e.preventDefault();
        return;
      }
      const first = els[0];
      const last = els[els.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    container.addEventListener('keydown', onKeyDown);
    return () => {
      container.removeEventListener('keydown', onKeyDown);
      restoreFocus(previouslyFocused.current, {
        returnFocusTo,
        ancestors: ancestorsRef.current,
      });
    };
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps
}
