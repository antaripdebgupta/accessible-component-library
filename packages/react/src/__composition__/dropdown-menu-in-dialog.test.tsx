import { useState } from 'react';
import { screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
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
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '../DropdownMenu';
import { expectFocusOn, renderWithUser } from './helpers';

/**
 * Composition contract: DropdownMenu inside Dialog
 *
 * | Situation                                        | Press       | Expected result                                                      | Focus lands on                                              |
 * | ------------------------------------------------ | ----------- | -------------------------------------------------------------------- | ----------------------------------------------------------- |
 * | Menu open inside Dialog                          | Escape      | Only the menu closes; Dialog stays open                              | The menu trigger                                            |
 * | Menu closed                                      | Escape      | Dialog closes                                                        | The Dialog opener                                           |
 * | Menu open, press Enter/Space on an item          | Enter/Space | Item `onSelect` fires, menu closes, Dialog stays open                | The menu trigger                                            |
 * | Submenu open                                     | Escape      | Closes submenu, then menu, then Dialog (one layer per Escape press)  | Parent submenu trigger, then menu trigger, then opener      |
 * | Menu open, press Tab                             | Tab         | Menu closes; focus does not escape the Dialog                        | Next focusable element inside Dialog                        |
 * | Menu item opens another Dialog (stacked dialogs) | Escape      | Top dialog closes first; parent dialog stays open                    | Menu trigger inside parent dialog                           |
 */

function DropdownMenuInDialogFixture({ onAction }: { onAction?: (name: string) => void }) {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);

  return (
    <>
      <Dialog open={dialogOpen} onOpenChange={(v) => setDialogOpen(v)}>
        <DialogTrigger>
          <Button>Open dialog</Button>
        </DialogTrigger>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Project actions</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <DropdownMenu>
              <DropdownMenuTrigger>
                <Button>Actions</Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <DropdownMenuItem onSelect={() => onAction?.('duplicate')}>
                  Duplicate
                </DropdownMenuItem>
                <DropdownMenuSub>
                  <DropdownMenuSubTrigger>Share</DropdownMenuSubTrigger>
                  <DropdownMenuSubContent>
                    <DropdownMenuItem onSelect={() => onAction?.('copy-link')}>
                      Copy link
                    </DropdownMenuItem>
                    <DropdownMenuItem onSelect={() => onAction?.('email')}>Email</DropdownMenuItem>
                  </DropdownMenuSubContent>
                </DropdownMenuSub>
                <DropdownMenuItem onSelect={() => setConfirmOpen(true)}>
                  Delete project
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </DialogBody>
          <DialogFooter>
            <Button onClick={() => setDialogOpen(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent showCloseButton={false}>
          <DialogHeader>
            <DialogTitle>Confirm deletion</DialogTitle>
          </DialogHeader>
          <DialogBody>
            <p>Are you sure?</p>
          </DialogBody>
          <DialogFooter>
            <Button onClick={() => setConfirmOpen(false)}>Cancel</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

describe('Composition: DropdownMenu inside Dialog', () => {
  it('Escape closes only the menu, leaving the dialog open and restoring focus to the menu trigger', async () => {
    const { user } = renderWithUser(<DropdownMenuInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const menuTrigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(menuTrigger);
    const menu = await screen.findByRole('menu');
    expect(menu.parentElement).toBe(document.body);
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'Duplicate' }), 'Duplicate item'),
    );

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(menuTrigger, 'menu trigger');
  });

  it('Escape closes the dialog when the menu is closed and restores focus to the dialog opener', async () => {
    const { user } = renderWithUser(<DropdownMenuInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await screen.findByRole('menu');

    // First Escape closes menu
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());

    // Second Escape closes dialog
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expectFocusOn(opener, 'dialog opener');
  });

  it('Enter selects a menu item, closes only the menu, keeps dialog open, and focuses menu trigger', async () => {
    const onAction = vi.fn();
    const { user } = renderWithUser(<DropdownMenuInDialogFixture onAction={onAction} />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    const menuTrigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(menuTrigger);
    const menu = await screen.findByRole('menu');
    expect(menu.parentElement).toBe(document.body);
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'Duplicate' }), 'Duplicate item'),
    );

    await user.keyboard('{Enter}');

    expect(onAction).toHaveBeenCalledWith('duplicate');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(menuTrigger, 'menu trigger');
  });

  it('Escape unwinds submenu, then menu, then dialog one layer per press', async () => {
    const { user } = renderWithUser(<DropdownMenuInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog');

    const menuTrigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(menuTrigger);
    const menu = await screen.findByRole('menu');
    expect(menu.parentElement).toBe(document.body);
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'Duplicate' }), 'Duplicate item'),
    );

    // Move to "Share" submenu trigger and open submenu with ArrowRight
    await user.keyboard('{ArrowDown}');
    const shareTrigger = screen.getByRole('menuitem', { name: 'Share' });
    expectFocusOn(shareTrigger, 'Share submenu trigger');

    await user.keyboard('{ArrowRight}');
    const copyLinkItem = await screen.findByRole('menuitem', { name: 'Copy link' });
    await waitFor(() => expectFocusOn(copyLinkItem, 'Copy link submenu item'));
    expect(screen.getAllByRole('menu')).toHaveLength(2);

    // 1st Escape: closes only the submenu, focus returns to Share trigger
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('menuitem', { name: 'Copy link' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('menu')).toBeInTheDocument();
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(shareTrigger, 'Share submenu trigger');

    // 2nd Escape: closes the parent menu, focus returns to menu trigger
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expectFocusOn(menuTrigger, 'menu trigger');

    // 3rd Escape: closes the dialog, focus returns to dialog opener
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expectFocusOn(opener, 'dialog opener');
  });

  it('Tab closes the menu and moves focus to the next focusable element inside the dialog', async () => {
    const { user } = renderWithUser(<DropdownMenuInDialogFixture />);

    await user.click(screen.getByRole('button', { name: 'Open dialog' }));
    await screen.findByRole('dialog');

    await user.click(screen.getByRole('button', { name: 'Actions' }));
    await screen.findByRole('menu');
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'Duplicate' }), 'Duplicate item'),
    );

    await user.tab();

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    const dialog = screen.getByRole('dialog');
    const doneButton = screen.getByRole('button', { name: 'Done' });
    expect(dialog).toBeInTheDocument();
    expectFocusOn(doneButton, 'Done button inside dialog');
  });

  it('Stacked dialogs: Escape closes only the top dialog and restores focus inside the parent dialog', async () => {
    const { user } = renderWithUser(<DropdownMenuInDialogFixture />);

    const opener = screen.getByRole('button', { name: 'Open dialog' });
    await user.click(opener);
    await screen.findByRole('dialog', { name: 'Project actions' });

    const menuTrigger = screen.getByRole('button', { name: 'Actions' });
    await user.click(menuTrigger);
    const menu = await screen.findByRole('menu');
    expect(menu.parentElement).toBe(document.body);
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'Duplicate' }), 'Duplicate item'),
    );

    // Navigate to "Delete project" (3rd item) and activate it to open stacked confirm dialog
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    await screen.findByRole('dialog', { name: 'Confirm deletion' });
    expect(screen.getAllByRole('dialog')).toHaveLength(2);

    // First Escape closes only the top dialog
    await user.keyboard('{Escape}');
    await waitFor(() =>
      expect(screen.queryByRole('dialog', { name: 'Confirm deletion' })).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('dialog', { name: 'Project actions' })).toBeInTheDocument();
    expectFocusOn(menuTrigger, 'menu trigger in parent dialog');

    // Second Escape closes the parent dialog and returns focus to opener
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expectFocusOn(opener, 'dialog opener');
  });
});
