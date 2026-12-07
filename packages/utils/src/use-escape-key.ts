import { useEffect, useRef } from 'react';

// Shared stack across all instances (and across duplicate module instances in
// bundlers like Vite/Storybook) so only the topmost layer responds to Escape.
const STACK_KEY = Symbol.for('@accessly-ui/escape-layer-stack');
const globalStore = globalThis as Record<symbol, symbol[] | undefined>;
const layerStack: symbol[] = (globalStore[STACK_KEY] ??= []);

export function useEscapeKey(handler: () => void, { active }: { active: boolean }) {
  const handlerRef = useRef(handler);
  handlerRef.current = handler;

  useEffect(() => {
    if (!active) return;
    const id = Symbol();
    layerStack.push(id);

    function onKeyDown(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      if (layerStack[layerStack.length - 1] !== id) return; // not the topmost layer
      handlerRef.current();
    }

    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      const i = layerStack.indexOf(id);
      if (i > -1) layerStack.splice(i, 1);
    };
  }, [active]);
}
