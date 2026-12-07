import { type ReactElement } from 'react';
import { render, type RenderOptions, type RenderResult } from '@testing-library/react';
import userEvent, { type Options as UserEventOptions } from '@testing-library/user-event';
import { expect } from 'vitest';
import { ToastProvider } from '../Toast';

export interface RenderWithUserResult extends RenderResult {
  user: ReturnType<typeof userEvent.setup>;
}

export function renderWithUser(
  ui: ReactElement,
  options?: {
    renderOptions?: RenderOptions;
    userOptions?: UserEventOptions;
  },
): RenderWithUserResult {
  const user = userEvent.setup(options?.userOptions);
  const result = render(ui, options?.renderOptions);
  return { user, ...result };
}

export function renderWithToastProvider(
  ui: ReactElement,
  options?: {
    renderOptions?: RenderOptions;
    userOptions?: UserEventOptions;
  },
): RenderWithUserResult {
  return renderWithUser(<ToastProvider>{ui}</ToastProvider>, options);
}

function describeElement(el: Element | null): string {
  if (!el) return 'null';
  const tag = el.tagName.toLowerCase();
  const role = el.getAttribute('role');
  const ariaLabel = el.getAttribute('aria-label');
  const id = el.id ? `#${el.id}` : '';
  const text = el.textContent?.trim().slice(0, 40) ?? '';
  const parts = [
    `<${tag}${id}>`,
    role ? `role="${role}"` : null,
    ariaLabel ? `aria-label="${ariaLabel}"` : null,
    text ? `text="${text}"` : null,
  ].filter(Boolean);
  return parts.join(' ');
}

export function expectFocusOn(element: HTMLElement, label: string): void {
  const active = document.activeElement;
  if (active !== element) {
    throw new Error(
      `Expected focus on ${label} (${describeElement(element)}), ` +
        `but document.activeElement is ${describeElement(active)}`,
    );
  }
  expect(element).toHaveFocus();
}
