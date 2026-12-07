import type { RefObject } from 'react';

export type FocusTarget = HTMLElement | null | undefined;
export type FocusTargetRef = RefObject<HTMLElement | null> | (() => FocusTarget) | FocusTarget;

export interface RestoreFocusOptions {
  returnFocusTo?: FocusTargetRef;
  ancestors?: HTMLElement[];
}

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

const LANDMARK_SELECTOR =
  'main, [role="main"], [role="region"][aria-label], [role="region"][aria-labelledby], nav, aside';

function isElementFocusable(el: HTMLElement | null | undefined): el is HTMLElement {
  if (!el || !el.isConnected) return false;
  if (el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true') return false;
  if (el.closest('[inert]')) return false;
  if (el.hidden) return false;
  return true;
}

function isNativelyTabbable(el: HTMLElement): boolean {
  if (!isElementFocusable(el)) return false;
  const tabIndexAttr = el.getAttribute('tabindex');
  if (tabIndexAttr !== null) {
    const parsed = Number.parseInt(tabIndexAttr, 10);
    return !Number.isNaN(parsed) && parsed >= 0;
  }
  return el.matches(FOCUSABLE_SELECTOR);
}

function resolveFocusTarget(target: FocusTargetRef): HTMLElement | null {
  if (!target) return null;
  if (typeof target === 'function') return target() ?? null;
  if (typeof target === 'object' && 'current' in target) return target.current ?? null;
  return target;
}

export function captureFocusAncestors(element: HTMLElement | null | undefined): HTMLElement[] {
  const ancestors: HTMLElement[] = [];
  let current = element?.parentElement ?? null;
  while (current && current !== document.body && current !== document.documentElement) {
    ancestors.push(current);
    current = current.parentElement;
  }
  return ancestors;
}

/**
 * Library-wide focus restoration policy:
 * 1. Restore to the primary opener if it is still connected and focusable.
 * 2. Otherwise, restore to `returnFocusTo` (if provided, connected, and focusable).
 * 3. Otherwise, walk the captured ancestor chain (if any) for the nearest
 *    connected focusable ancestor or landmark (focusing the ancestor itself if
 *    tabbable, or its first focusable descendant).
 * 4. Otherwise, try the document's `<main>` / `[role="main"]` landmark's first
 *    focusable descendant.
 * 5. Last resort: `document.body` (no-op if already on body).
 */
export function restoreFocus(
  primaryTarget: FocusTarget,
  options: RestoreFocusOptions = {},
): HTMLElement | null {
  // 1. Primary opener
  if (isElementFocusable(primaryTarget)) {
    primaryTarget.focus();
    return primaryTarget;
  }

  // 2. Explicit returnFocusTo fallback
  const explicitFallback = resolveFocusTarget(options.returnFocusTo);
  if (isElementFocusable(explicitFallback)) {
    explicitFallback.focus();
    return explicitFallback;
  }

  // 3. Nearest connected focusable ancestor or landmark from captured ancestors
  if (options.ancestors) {
    for (const ancestor of options.ancestors) {
      if (!ancestor.isConnected || ancestor.closest('[inert]')) continue;
      if (isNativelyTabbable(ancestor)) {
        ancestor.focus();
        return ancestor;
      }
      if (ancestor.matches(LANDMARK_SELECTOR)) {
        const firstFocusable = Array.from(
          ancestor.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
        ).find((el) => isElementFocusable(el));
        if (firstFocusable) {
          firstFocusable.focus();
          return firstFocusable;
        }
      }
    }
  }

  // 4. Document main landmark fallback
  const mainLandmark = document.querySelector<HTMLElement>('main, [role="main"]');
  if (mainLandmark && !mainLandmark.closest('[inert]')) {
    if (isNativelyTabbable(mainLandmark)) {
      mainLandmark.focus();
      return mainLandmark;
    }
    const firstInMain = Array.from(
      mainLandmark.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR),
    ).find((el) => isElementFocusable(el));
    if (firstInMain) {
      firstInMain.focus();
      return firstInMain;
    }
  }

  // 5. Last resort: document.body
  return document.body;
}
