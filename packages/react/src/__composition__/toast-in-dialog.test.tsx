import { useState } from 'react';
import { act, screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../Button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../Dialog';
import { Input } from '../Input';
import { useToast } from '../Toast';
import { expectFocusOn, renderWithToastProvider } from './helpers';

/**
 * Composition contract: Toast while a Dialog is open
 *
 * | Situation                                             | Action   | Expected result                                                                      | Focus lands on       |
 * | ----------------------------------------------------- | -------- | ------------------------------------------------------------------------------------ | -------------------- |
 * | Dialog open, user typing in input, a toast fires      | (toast)  | Toast announces via `role="status"` live region, focus does not move, typing goes on | The input (unchanged)|
 * | Toast visible with dismiss button while Dialog open   | Tab      | Dialog focus trap keeps Tab inside Dialog; toast region is outside modal & inert     | Stays inside Dialog  |
 * | Toast visible, Dialog open                            | Escape   | Dialog closes; toast stays visible (independent layer)                               | Dialog opener        |
 * | Toast auto-dismisses                                  | (timer)  | Live region content cleared after duration + exit animation; focus unchanged         | Unchanged            |
 * | Toast visible while Dialog open (no Escape on toast)  | Escape   | Toast does not hijack Escape; Dialog handles Escape (see decision below)             | Dialog opener        |
 *
 * Contract decisions:
 * 1. Toast reachability while a modal Dialog is open: Dialog marks background siblings `inert`
 *    and traps Tab within the dialog panel (WCAG 2.4.3 / WAI-ARIA modal dialog pattern).
 *    Therefore, Toast controls (such as the Dismiss button) are intentionally NOT reachable via
 *    Tab while a modal Dialog is open; toasts convey transient status via `role="status"` live
 *    region without stealing focus. Critical actions requiring keyboard interaction should live
 *    inside the modal, not in a toast.
 * 2. Escape dismissal: Toast does not register on the Escape layer stack, so Escape always
 *    dismisses the open Dialog and leaves the Toast visible until it auto-dismisses or is
 *    dismissed once the modal closes.
 *
 * Additional invariants:
 * - Toast renders `role="status"` (implicit `aria-live="polite"`) and `aria-atomic="true"`.
 * - Toast does NOT render a second `role="dialog"`.
 */

function ToastInDialogFixture({ toastDuration = 4500 }: { toastDuration?: number }) {
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const { push } = useToast();

  const triggerToast = () => {
    push({
      title: 'Saved draft',
      description: 'Your changes were saved.',
      variant: 'success',
      duration: toastDuration,
    });
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button>Open dialog</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Edit profile</DialogTitle>
        </DialogHeader>
        <DialogBody>
          <label htmlFor="profile-name">Display name</label>
          <Input
            id="profile-name"
            value={name}
            onChange={(next) => {
              setName(next);
              if (next === 'Ada') {
                triggerToast();
              }
            }}
          />
          <Button onClick={triggerToast}>Notify</Button>
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Close</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Composition: Toast while a Dialog is open', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('Toast firing while typing in a dialog input announces via status region without stealing focus', async () => {
    const { user } = renderWithToastProvider(<ToastInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const input = screen.getByLabelText('Display name');
    await user.click(input);
    expectFocusOn(input, 'Display name input');

    // Typing "Ada" triggers the toast mid-typing; user continues typing " Lovelace"
    await user.type(input, 'Ada Lovelace');

    const status = await screen.findByRole('status');
    expect(status).toHaveAttribute('aria-atomic', 'true');
    expect(status).toHaveTextContent('Your changes were saved.');
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expect(input).toHaveValue('Ada Lovelace');
    expectFocusOn(input, 'Display name input');
  });

  it('Tab stays trapped inside the open dialog even when a toast with a dismiss button is visible', async () => {
    const { user } = renderWithToastProvider(<ToastInDialogFixture toastDuration={0} />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const notifyBtn = screen.getByRole('button', { name: 'Notify' });
    await user.click(notifyBtn);
    await screen.findByRole('status');

    const closeBtn = screen.getByRole('button', { name: 'Close' });
    const input = screen.getByLabelText('Display name');

    // Tab from Notify -> Close -> wraps back to Display name input (never escapes to toast)
    await user.tab();
    expectFocusOn(closeBtn, 'Close button inside dialog');

    await user.tab();
    expectFocusOn(input, 'Display name input inside dialog');
  });

  it('Escape closes the dialog while leaving the visible toast intact, restoring focus to opener', async () => {
    const { user } = renderWithToastProvider(<ToastInDialogFixture toastDuration={0} />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Notify' }));
    expect(await screen.findByRole('status')).toHaveTextContent('Your changes were saved.');

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('status')).toHaveTextContent('Your changes were saved.');
    expectFocusOn(opener, 'dialog opener');
  });

  it('Toast auto-dismisses on timer without moving focus inside the open dialog', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const { user } = renderWithToastProvider(<ToastInDialogFixture toastDuration={3000} />, {
      userOptions: { advanceTimers: vi.advanceTimersByTime },
    });

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const input = screen.getByLabelText('Display name');
    await user.click(input);
    await user.type(input, 'Ada');

    expect(screen.getByRole('status')).toHaveTextContent('Your changes were saved.');
    expectFocusOn(input, 'Display name input');

    // Advance past toast duration (3000ms) + exit animation (160ms)
    await act(async () => {
      vi.advanceTimersByTime(3200);
    });

    expect(screen.queryByRole('status')).not.toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(input, 'Display name input');
  });

  it.todo(
    'Playwright/AT: verify live-region announcement of Toast while DialogContent sets inert on background siblings (jsdom does not model inert live-region suppression)',
  );
});
