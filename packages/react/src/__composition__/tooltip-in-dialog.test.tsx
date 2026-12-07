import { useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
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
import { Tooltip, TooltipContent, TooltipTrigger } from '../Tooltip';
import { expectFocusOn, renderWithUser } from './helpers';

/**
 * Composition contract: Tooltip on a Button inside a Dialog
 *
 * | Situation                                               | Press  | Expected result                                                              | Focus lands on     |
 * | ------------------------------------------------------- | ------ | ---------------------------------------------------------------------------- | ------------------ |
 * | Tooltip visible (button focused), Dialog open           | Escape | Only the tooltip closes; Dialog stays open (WCAG 1.4.13 dismissible)         | The button         |
 * | Tooltip closed                                          | Escape | Dialog closes                                                                | The Dialog opener  |
 * | Dialog opens, first focusable is the tooltip's button   | Tab    | Tooltip appears on focus; it must not trap or move focus                     | The button         |
 * | Tooltip trigger is a disabled button inside the Dialog  | Tab    | Focusable wrapper (`tabIndex={0}`) receives focus and reveals tooltip        | The wrapper        |
 *
 * Additional invariants:
 * - Tooltip content is linked to its trigger via `aria-describedby` while open.
 * - Tooltip content has `role="tooltip"` and does NOT render a second `role="dialog"`.
 */

function TooltipInDialogFixture({ disabledButton = false }: { disabledButton?: boolean }) {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger>
        <Button>Open dialog</Button>
      </DialogTrigger>
      <DialogContent showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>Settings</DialogTitle>
        </DialogHeader>
        <DialogBody>
          {disabledButton ? (
            <Tooltip>
              <TooltipTrigger>
                <span tabIndex={0} data-testid="disabled-wrapper">
                  <Button disabled>Restricted action</Button>
                </span>
              </TooltipTrigger>
              <TooltipContent>Requires admin permission</TooltipContent>
            </Tooltip>
          ) : (
            <Tooltip>
              <TooltipTrigger>
                <Button>Help</Button>
              </TooltipTrigger>
              <TooltipContent>Opens keyboard shortcuts</TooltipContent>
            </Tooltip>
          )}
        </DialogBody>
        <DialogFooter>
          <Button onClick={() => setOpen(false)}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

describe('Composition: Tooltip on a Button inside a Dialog', () => {
  it('Escape closes only the tooltip when visible, keeping the dialog open and focus on the button', async () => {
    const { user } = renderWithUser(<TooltipInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    // Tab from dialog panel to the first focusable button (Help)
    await user.tab();
    const helpButton = screen.getByRole('button', { name: 'Help' });
    expectFocusOn(helpButton, 'Help button');

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip.parentElement).toBe(document.body);
    expect(tooltip).toHaveTextContent('Opens keyboard shortcuts');
    expect(helpButton).toHaveAttribute('aria-describedby', tooltip.id);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());
    expect(helpButton).not.toHaveAttribute('aria-describedby');
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(helpButton, 'Help button');
  });

  it('Escape closes the dialog when the tooltip is already closed and restores focus to opener', async () => {
    const { user } = renderWithUser(<TooltipInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    await user.tab();
    await screen.findByRole('tooltip');

    // First Escape closes tooltip
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('tooltip')).not.toBeInTheDocument());

    // Second Escape closes dialog
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expectFocusOn(opener, 'dialog opener');
  });

  it('Tooltip appears on focus of the first focusable button without trapping or moving focus', async () => {
    const { user } = renderWithUser(<TooltipInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    await user.tab();
    const helpButton = screen.getByRole('button', { name: 'Help' });
    expectFocusOn(helpButton, 'Help button');

    const tooltip = await screen.findByRole('tooltip');
    expect(helpButton).toHaveAttribute('aria-describedby', tooltip.id);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
    expectFocusOn(helpButton, 'Help button');

    // Tabbing away moves focus naturally to the next button inside the dialog (not trapped by tooltip)
    await user.tab();
    expectFocusOn(screen.getByRole('button', { name: 'Done' }), 'Done button');
  });

  it('Disabled button wrapped in a focusable span (tabIndex=0) reveals tooltip on keyboard focus', async () => {
    const { user } = renderWithUser(<TooltipInDialogFixture disabledButton />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    await user.tab();
    const wrapper = screen.getByTestId('disabled-wrapper');
    expectFocusOn(wrapper, 'disabled button wrapper');

    const tooltip = await screen.findByRole('tooltip');
    expect(tooltip).toHaveTextContent('Requires admin permission');
    expect(wrapper).toHaveAttribute('aria-describedby', tooltip.id);
    expect(screen.getAllByRole('dialog')).toHaveLength(1);
  });
});
