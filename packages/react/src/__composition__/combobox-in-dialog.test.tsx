import { useRef, useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Button } from '../Button';
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem } from '../Combobox';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../Dialog';
import { expectFocusOn, renderWithUser } from './helpers';

/**
 * Composition contract: Combobox inside Dialog
 *
 * | Situation                                      | Press  | Expected result                                                   | Focus lands on                   |
 * | ---------------------------------------------- | ------ | ----------------------------------------------------------------- | -------------------------------- |
 * | Combobox popup open inside open Dialog         | Escape | Only the popup closes; Dialog stays open                          | The combobox input               |
 * | Popup closed, Dialog open                      | Escape | Dialog closes                                                     | The element that opened Dialog   |
 * | Popup open, user selects an item with Enter    | Enter  | Popup closes, value set, Dialog stays open                        | The combobox input               |
 * | Dialog open, trigger removed from DOM          | Escape | Dialog closes                                                     | Defined fallback (landmark/body) |
 * | Popup open, user presses Tab                   | Tab    | Popup closes, focus moves to next focusable inside Dialog         | Next element inside Dialog       |
 */

function ComboboxInDialogFixture({
  removeTriggerOnCommand = false,
  useExplicitFallback = false,
}: {
  removeTriggerOnCommand?: boolean;
  useExplicitFallback?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [showTrigger, setShowTrigger] = useState(true);
  const [selected, setSelected] = useState<string | string[]>('');
  const fallbackRef = useRef<HTMLButtonElement>(null);

  return (
    <main>
      <button type="button">Primary page action</button>
      <button ref={fallbackRef} type="button">
        Fallback action
      </button>

      <Dialog
        open={open}
        onOpenChange={setOpen}
        returnFocusTo={useExplicitFallback ? fallbackRef : undefined}
      >
        {showTrigger && (
          <DialogTrigger>
            <Button>Open dialog</Button>
          </DialogTrigger>
        )}
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Choose fruit</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <label htmlFor="fruit-combobox-input">Fruit</label>
            <Combobox id="fruit-combobox" value={selected} onValueChange={setSelected}>
              <ComboboxInput placeholder="Pick a fruit" />
              <ComboboxContent>
                <ComboboxItem value="apple">Apple</ComboboxItem>
                <ComboboxItem value="banana">Banana</ComboboxItem>
                <ComboboxItem value="cherry">Cherry</ComboboxItem>
              </ComboboxContent>
            </Combobox>
            {removeTriggerOnCommand && (
              <Button onClick={() => setShowTrigger(false)}>Remove trigger</Button>
            )}
          </DialogBody>
          <DialogFooter>
            <Button onClick={() => setOpen(false)}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <output data-testid="selected-value">{String(selected)}</output>
    </main>
  );
}

describe('Composition: Combobox inside Dialog', () => {
  it('Escape closes the popup first, not the dialog', async () => {
    const { user } = renderWithUser(<ComboboxInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    const input = screen.getByRole('combobox');
    await user.click(input);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(input, 'combobox input');
  });

  it('Escape closes the dialog when the combobox popup is closed and restores focus to opener', async () => {
    const { user } = renderWithUser(<ComboboxInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    const input = screen.getByRole('combobox');
    await user.click(input);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    // First Escape closes the popup
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();

    // Second Escape closes the dialog
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expectFocusOn(opener, 'dialog opener');
  });

  it('Enter selects the highlighted item, closes only the popup, and keeps focus on the combobox input', async () => {
    const { user } = renderWithUser(<ComboboxInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const input = screen.getByRole('combobox');
    await user.click(input);
    await screen.findByRole('listbox');

    await user.keyboard('{ArrowDown}{Enter}');

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByTestId('selected-value')).toHaveTextContent('apple');
    expectFocusOn(input, 'combobox input');
  });

  it('Escape closes the dialog and restores focus to returnFocusTo when opener was removed', async () => {
    const { user } = renderWithUser(
      <ComboboxInDialogFixture removeTriggerOnCommand useExplicitFallback />,
    );

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    // Remove the opener from the DOM while the dialog is open
    await user.click(screen.getByRole('button', { name: 'Remove trigger' }));
    expect(screen.queryByRole('button', { name: 'Open dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expectFocusOn(screen.getByRole('button', { name: 'Fallback action' }), 'returnFocusTo target');
  });

  it('Escape closes the dialog and falls back to nearest landmark focusable when opener was removed and no returnFocusTo is set', async () => {
    const { user } = renderWithUser(<ComboboxInDialogFixture removeTriggerOnCommand />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Remove trigger' }));
    expect(screen.queryByRole('button', { name: 'Open dialog' })).not.toBeInTheDocument();

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    expectFocusOn(
      screen.getByRole('button', { name: 'Primary page action' }),
      'first focusable in nearest <main> landmark',
    );
  });

  it('Tab closes the combobox popup and moves focus to the next focusable element inside the dialog', async () => {
    const { user } = renderWithUser(<ComboboxInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const input = screen.getByRole('combobox');
    await user.click(input);
    await screen.findByRole('listbox');

    await user.tab();

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    const dialog = screen.getByRole('dialog');
    const saveButton = screen.getByRole('button', { name: 'Save' });
    expect(dialog).toBeInTheDocument();
    expectFocusOn(saveButton, 'Save button inside dialog');
  });

  it.todo(
    'Playwright: portaled ComboboxContent stays visually positioned above DialogContent without clipping in real layout',
  );
});
