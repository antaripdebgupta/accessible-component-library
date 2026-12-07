# Focus Management — Shared Contract

Every component with open/close or navigable state follows one of two models:

## 1. Roving tabindex (Tabs, Accordion, Menu, RadioGroup, TreeView, DataTable rows)

One item has `tabIndex={0}`, the rest `-1`. Implemented via `useRovingTabIndex`
in `@acl/utils`. Arrow keys move focus + the roving index together.

## 2. Focus trap + restoration (Dialog, CommandPalette, DropdownMenu, Combobox popover)

Implemented via `useFocusTrap` (traps Tab/Shift+Tab inside) and returns
focus to the trigger on close via `returnFocusRef`. Escape closes only the
topmost layer via the shared stack in `useEscapeKey`.

## Decision table

| Component | Model                | Notes                             |
| --------- | -------------------- | --------------------------------- |
| Tabs      | Roving               | Automatic/manual activation modes |
| Dialog    | Trap                 | inert background, scroll lock     |
| Menu      | Trap + roving inside | Submenus stack                    |

## Dismissal order

All layered overlays register on the shared `useEscapeKey` stack in
`@accessly-ui/utils` so each `Escape` press dismisses only the topmost layer:

| Component / Layer | Dismiss trigger        | Layer closed first                                                                       | Focus lands on                                                    |
| ----------------- | ---------------------- | ---------------------------------------------------------------------------------------- | ----------------------------------------------------------------- |
| `Dialog`          | `Escape`               | Topmost open dialog (stacked dialogs unwind LIFO)                                        | Dialog opener (or fallback policy if removed)                     |
| `DropdownMenu`    | `Escape` / `Tab`       | Open menu (does not close enclosing Dialog)                                              | Menu trigger on `Escape`; next focusable inside Dialog on `Tab`   |
| `DropdownMenuSub` | `Escape` / `ArrowLeft` | Open submenu only (parent menu & Dialog stay open)                                       | Parent submenu trigger                                            |
| `Combobox`        | `Escape` / `Tab`       | Open listbox popup only (Dialog stays open)                                              | Combobox input on `Escape`; next focusable inside Dialog on `Tab` |
| `Tooltip`         | `Escape`               | Open tooltip only (WCAG 1.4.13 dismissible; Dialog stays open)                           | Tooltip trigger (unchanged)                                       |
| `Toast`           | Timer / Dismiss        | Independent of Escape stack; `Escape` closes an open Dialog and leaves the Toast visible | Focus never moves on toast appear or auto-dismiss                 |

## Fallback-focus policy (`restoreFocus`)

When a layered component (`Dialog`, `DropdownMenu`, `Combobox`) closes or
unmounts and its original opener is no longer connected to the DOM (for
example, a dialog trigger removed while open, or a `DataTable` row deleted
from its row actions menu), focus restoration follows a single shared rule
implemented by `restoreFocus` in `@accessly-ui/utils`:

1. Restore focus to the original opener if it is still connected and focusable.
2. Otherwise, restore focus to the optional `returnFocusTo` prop (element, ref, or getter function) if connected and focusable.
3. Otherwise, walk the opener's captured ancestor chain for the nearest connected tabbable ancestor (such as a `DataTable` scroll region) or landmark (`<main>`, `[role="region"]`, etc.) and focus it or its first focusable descendant.
4. Otherwise, fall back to the first focusable descendant in `<main>` / `[role="main"]`.
5. As a last resort, leave focus on `document.body`.
