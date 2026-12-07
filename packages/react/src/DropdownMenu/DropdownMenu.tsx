import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
  type RefObject,
} from 'react';
import { useDropdownMenu, type UseDropdownMenuReturn } from '@accessly-ui/primitives';
import { captureFocusAncestors, restoreFocus, type FocusTargetRef } from '@accessly-ui/utils';

interface DropdownMenuContextValue extends UseDropdownMenuReturn {
  triggerRef: RefObject<HTMLElement | null>;
  contentRef: RefObject<HTMLDivElement | null>;
  skipRestoreOnCloseRef: RefObject<boolean>;
}

export const DropdownMenuContext = createContext<DropdownMenuContextValue | null>(null);

export function useDropdownMenuContext(): DropdownMenuContextValue {
  const ctx = useContext(DropdownMenuContext);
  if (!ctx) throw new Error('DropdownMenu subcomponents must be used within <DropdownMenu>');
  return ctx;
}

export interface DropdownMenuProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  returnFocusTo?: FocusTargetRef;
  id?: string;
  children: ReactNode;
}

export function DropdownMenu({
  open,
  defaultOpen,
  onOpenChange,
  returnFocusTo,
  id,
  children,
}: DropdownMenuProps) {
  const menu = useDropdownMenu({ open, defaultOpen, onOpenChange, id });
  const triggerRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const skipRestoreOnCloseRef = useRef(false);
  const wasOpen = useRef(menu.open);
  const wasEverOpened = useRef(menu.open);
  const triggerAncestors = useRef<HTMLElement[]>([]);
  const returnFocusToRef = useRef(returnFocusTo);
  returnFocusToRef.current = returnFocusTo;

  useEffect(() => {
    if (menu.open) {
      wasEverOpened.current = true;
      skipRestoreOnCloseRef.current = false;
      triggerAncestors.current = captureFocusAncestors(triggerRef.current);
    } else if (wasOpen.current) {
      if (skipRestoreOnCloseRef.current) {
        skipRestoreOnCloseRef.current = false;
      } else {
        restoreFocus(triggerRef.current, {
          returnFocusTo: returnFocusToRef.current,
          ancestors: triggerAncestors.current,
        });
      }
    }
    wasOpen.current = menu.open;
  }, [menu.open]);

  useEffect(() => {
    return () => {
      if (!wasEverOpened.current) return;
      const active = document.activeElement;
      if (!active || active === document.body || !active.isConnected) {
        restoreFocus(null, {
          returnFocusTo: returnFocusToRef.current,
          ancestors: triggerAncestors.current,
        });
      }
    };
  }, []);

  // Close on outside click/tap.
  useEffect(() => {
    if (!menu.open) return;
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as Node;
      if (contentRef.current?.contains(target)) return;
      if (triggerRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest('[role="menu"]')) return;
      menu.close();
    };
    document.addEventListener('pointerdown', handlePointerDown);
    return () => document.removeEventListener('pointerdown', handlePointerDown);
  }, [menu, menu.open]);

  const contextValue = useMemo<DropdownMenuContextValue>(
    () => ({ ...menu, triggerRef, contentRef, skipRestoreOnCloseRef }),
    [menu],
  );

  return (
    <DropdownMenuContext.Provider value={contextValue}>{children}</DropdownMenuContext.Provider>
  );
}
DropdownMenu.displayName = 'DropdownMenu';
