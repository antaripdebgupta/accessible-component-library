import { useCallback, useMemo, useRef, useState } from 'react';
import { screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { DataTableColumn } from '@accessly-ui/primitives';
import { Button } from '../Button';
import { Combobox, ComboboxContent, ComboboxInput, ComboboxItem } from '../Combobox';
import { DataTable, DataTableBody, DataTableHeader } from '../DataTable';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '../DropdownMenu';
import { expectFocusOn, renderWithUser } from './helpers';

/**
 * Composition contract: DropdownMenu + Combobox inside DataTable rows
 *
 * | Situation                                             | Press     | Expected result                                                                     | Focus lands on                                       |
 * | ----------------------------------------------------- | --------- | ----------------------------------------------------------------------------------- | ---------------------------------------------------- |
 * | Row combobox popup open                               | Escape    | Closes the popup only                                                               | The combobox input in that row                       |
 * | Row actions menu open                                 | Escape    | Closes the menu only                                                                | That row's menu trigger                              |
 * | Row actions menu open, user picks "Delete"            | Enter     | Row removed; focus moves to next row's trigger (or previous if last, or table region) | Next row's trigger / previous row's trigger / region |
 * | Combobox selection changes data & table re-sorts      | Enter     | Edited row moves position; focus stays on the same combobox input, not `<body>`     | The same combobox input                              |
 * | Menu open in row 2, user presses ArrowDown            | ArrowDown | Roving focus stays inside the menu; table's arrow-key cell nav does NOT fire        | Menu items                                           |
 * | Sortable header activated while a popup is open       | Click/Enter| Popup closes (on blur/outside-click) and sort applies cleanly                      | Sort header button                                   |
 * | Tab through the table                                 | Tab       | Each row contributes a predictable, sequential set of tab stops (no competing traps)| Sequential: header -> row combobox -> row actions    |
 */

interface TaskRow {
  id: string;
  name: string;
  status: 'active' | 'blocked' | 'done';
}

const INITIAL_ROWS: TaskRow[] = [
  { id: 'row-1', name: 'Alpha', status: 'active' },
  { id: 'row-2', name: 'Beta', status: 'active' },
  { id: 'row-3', name: 'Gamma', status: 'blocked' },
  { id: 'row-4', name: 'Delta', status: 'done' },
  { id: 'row-5', name: 'Epsilon', status: 'done' },
];

function TaskTableFixture({
  initialRows = INITIAL_ROWS,
  defaultSort,
  useNextRowFallback = false,
}: {
  initialRows?: TaskRow[];
  defaultSort?: { columnId: string; direction: 'asc' | 'desc' };
  useNextRowFallback?: boolean;
}) {
  const [rows, setRows] = useState<TaskRow[]>(initialRows);
  const triggerRefs = useRef<Map<string, HTMLButtonElement | null>>(new Map());
  const rowsRef = useRef(rows);
  rowsRef.current = rows;

  const updateStatus = useCallback((id: string, nextStatus: string | string[]) => {
    if (typeof nextStatus !== 'string') return;
    setRows((prev) =>
      prev.map((row) =>
        row.id === id ? { ...row, status: nextStatus as TaskRow['status'] } : row,
      ),
    );
  }, []);

  const deleteRow = useCallback((id: string) => {
    setRows((prev) => prev.filter((row) => row.id !== id));
  }, []);

  const getFallbackForRow = useCallback((rowIndex: number) => {
    return () => {
      const remaining = rowsRef.current;
      if (remaining.length === 0) return null;
      const targetRow = remaining[Math.min(rowIndex, remaining.length - 1)];
      return targetRow ? (triggerRefs.current.get(targetRow.id) ?? null) : null;
    };
  }, []);

  const columns = useMemo<DataTableColumn<TaskRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Task',
        sortable: true,
        sortValue: (row) => row.name,
        cell: (row) => row.name,
      },
      {
        id: 'status',
        header: 'Status',
        sortable: true,
        sortValue: (row) => row.status,
        cell: (row) => (
          <Combobox
            id={`status-${row.id}`}
            value={row.status}
            onValueChange={(v) => updateStatus(row.id, v)}
          >
            <ComboboxInput placeholder={`Status for ${row.name}`} showClearButton={false} />
            <ComboboxContent>
              <ComboboxItem value="active">active</ComboboxItem>
              <ComboboxItem value="blocked">blocked</ComboboxItem>
              <ComboboxItem value="done">done</ComboboxItem>
            </ComboboxContent>
          </Combobox>
        ),
      },
      {
        id: 'actions',
        header: 'Actions',
        cell: (row, rowIndex) => (
          <DropdownMenu
            returnFocusTo={useNextRowFallback ? getFallbackForRow(rowIndex) : undefined}
          >
            <DropdownMenuTrigger>
              <Button
                ref={(node) => {
                  if (node) triggerRefs.current.set(row.id, node);
                  else triggerRefs.current.delete(row.id);
                }}
                aria-label={`Actions for ${row.name}`}
              >
                Actions
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => {}}>View {row.name}</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => {}}>Duplicate {row.name}</DropdownMenuItem>
              <DropdownMenuItem destructive onSelect={() => deleteRow(row.id)}>
                Delete {row.name}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
      },
    ],
    [deleteRow, getFallbackForRow, updateStatus, useNextRowFallback],
  );

  return (
    <DataTable
      caption="Tasks"
      data={rows}
      columns={columns}
      getRowId={(row) => row.id}
      defaultSort={defaultSort}
    >
      <DataTableHeader />
      <DataTableBody emptyMessage="No tasks remaining" />
    </DataTable>
  );
}

describe('Composition: DropdownMenu + Combobox inside DataTable rows', () => {
  it('Escape closes an open row combobox popup and keeps focus on that row combobox input', async () => {
    const { user } = renderWithUser(<TaskTableFixture />);

    const alphaInput = screen.getByPlaceholderText('Status for Alpha');
    await user.click(alphaInput);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expectFocusOn(alphaInput, 'Alpha status combobox input');
  });

  it('Escape closes an open row actions menu and returns focus to that row trigger', async () => {
    const { user } = renderWithUser(<TaskTableFixture />);

    const betaTrigger = screen.getByRole('button', { name: 'Actions for Beta' });
    await user.click(betaTrigger);
    await screen.findByRole('menu');
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'View Beta' }), 'View Beta item'),
    );

    await user.keyboard('{Escape}');

    await waitFor(() => expect(screen.queryByRole('menu')).not.toBeInTheDocument());
    expectFocusOn(betaTrigger, 'Actions for Beta trigger');
  });

  it('Deleting a row from its actions menu moves focus to the next row trigger via returnFocusTo', async () => {
    const { user } = renderWithUser(<TaskTableFixture useNextRowFallback />);

    const betaTrigger = screen.getByRole('button', { name: 'Actions for Beta' });
    await user.click(betaTrigger);
    await screen.findByRole('menu');
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'View Beta' }), 'View Beta item'),
    );

    // Move to "Delete Beta" and press Enter
    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Actions for Beta' })).not.toBeInTheDocument(),
    );

    expectFocusOn(
      screen.getByRole('button', { name: 'Actions for Gamma' }),
      'next row (Gamma) actions trigger',
    );
  });

  it('Deleting a row without returnFocusTo falls back to the table scroll region instead of document.body', async () => {
    const { user } = renderWithUser(<TaskTableFixture />);

    const betaTrigger = screen.getByRole('button', { name: 'Actions for Beta' });
    await user.click(betaTrigger);
    await screen.findByRole('menu');
    await waitFor(() =>
      expectFocusOn(screen.getByRole('menuitem', { name: 'View Beta' }), 'View Beta item'),
    );

    await user.keyboard('{ArrowDown}{ArrowDown}{Enter}');

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Actions for Beta' })).not.toBeInTheDocument(),
    );

    expectFocusOn(
      screen.getByRole('region', { name: 'Tasks' }),
      'Tasks table scroll region fallback',
    );
  });

  it('Combobox selection that causes the table to re-sort keeps focus on the edited row combobox input', async () => {
    const { user } = renderWithUser(
      <TaskTableFixture defaultSort={{ columnId: 'status', direction: 'asc' }} />,
    );

    // Alpha is currently "active" (sorted first). Change it to "done" so it moves toward the end.
    const alphaInput = screen.getByPlaceholderText('Status for Alpha');
    await user.click(alphaInput);
    await screen.findByRole('listbox');

    // Clear and pick "done"
    await user.clear(alphaInput);
    await user.type(alphaInput, 'done');
    await user.keyboard('{Enter}');

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());

    // Wait past DataTableBody's 120ms sort fade transition
    await waitFor(() => {
      const rows = screen.getAllByRole('row');
      // Header row + 5 data rows; Alpha should no longer be the first data row
      expect(within(rows[1]!).queryByText('Alpha')).not.toBeInTheDocument();
    });

    const alphaInputAfterSort = screen.getByPlaceholderText('Status for Alpha');
    expectFocusOn(alphaInputAfterSort, 'Alpha combobox input after table re-sort');
  });

  it('ArrowDown inside an open row actions menu navigates menu items without firing table cell navigation', async () => {
    const { user } = renderWithUser(<TaskTableFixture />);

    const betaTrigger = screen.getByRole('button', { name: 'Actions for Beta' });
    await user.click(betaTrigger);
    await screen.findByRole('menu');

    const viewBeta = screen.getByRole('menuitem', { name: 'View Beta' });
    const dupBeta = screen.getByRole('menuitem', { name: 'Duplicate Beta' });
    const delBeta = screen.getByRole('menuitem', { name: 'Delete Beta' });

    await waitFor(() => expectFocusOn(viewBeta, 'View Beta item'));

    await user.keyboard('{ArrowDown}');
    expectFocusOn(dupBeta, 'Duplicate Beta item');

    await user.keyboard('{ArrowDown}');
    expectFocusOn(delBeta, 'Delete Beta item');

    // Menu is still open and focus never jumped to another row's cell
    expect(screen.getByRole('menu')).toBeInTheDocument();
  });

  it('Activating a sortable header while a row combobox popup is open closes the popup and applies the sort', async () => {
    const { user } = renderWithUser(<TaskTableFixture />);

    const alphaInput = screen.getByPlaceholderText('Status for Alpha');
    await user.click(alphaInput);
    expect(await screen.findByRole('listbox')).toBeInTheDocument();

    const taskSortBtn = screen.getByRole('button', { name: 'Task' });
    await user.click(taskSortBtn);

    await waitFor(() => expect(screen.queryByRole('listbox')).not.toBeInTheDocument());
    expect(taskSortBtn.closest('th')).toHaveAttribute('aria-sort', 'ascending');
    expectFocusOn(taskSortBtn, 'Task sort header button');
  });

  it('Tabbing through the table visits header sort buttons and each row combobox + actions button sequentially', async () => {
    const { user } = renderWithUser(<TaskTableFixture initialRows={INITIAL_ROWS.slice(0, 2)} />);

    // 1. Table scroll region (tabIndex=0)
    await user.tab();
    expectFocusOn(screen.getByRole('region', { name: 'Tasks' }), 'Tasks table region');

    // 2. Sortable headers: Task, Status
    await user.tab();
    expectFocusOn(screen.getByRole('button', { name: 'Task' }), 'Task header sort button');
    await user.tab();
    expectFocusOn(screen.getByRole('button', { name: 'Status' }), 'Status header sort button');

    // 3. Row 1: Alpha combobox -> Actions for Alpha
    await user.tab();
    expectFocusOn(screen.getByPlaceholderText('Status for Alpha'), 'Alpha combobox');
    await user.tab();
    expectFocusOn(screen.getByRole('button', { name: 'Actions for Alpha' }), 'Actions for Alpha');

    // 4. Row 2: Beta combobox -> Actions for Beta
    await user.tab();
    expectFocusOn(screen.getByPlaceholderText('Status for Beta'), 'Beta combobox');
    await user.tab();
    expectFocusOn(screen.getByRole('button', { name: 'Actions for Beta' }), 'Actions for Beta');
  });
});
