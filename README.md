# Accessible Component Library

A production-grade, WCAG 2.2 AA component library built with React,
TypeScript, and Tailwind CSS — designed the way a real design-systems team
would build one: headless accessibility primitives, a styled consumer
layer, and a testing pipeline that combines automated and manual
verification.

## Components (22)

| Component  | Component  | Component      |
| ---------- | ---------- | -------------- |
| Accordion  | Alert      | Avatar         |
| Breadcrumb | Button     | Carousel       |
| Checkbox   | Combobox   | CommandPalette |
| DataTable  | Dialog     | DropdownMenu   |
| Input      | Pagination | Switch         |
| RadioGroup | Skeleton   | Toast          |
| Tabs       | Textarea   |                |
| Tooltip    | TreeView   |                |

Every component ships with headless primitives, styled React bindings,
Storybook stories with executable keyboard `play` tests, unit + Playwright
e2e coverage, and a colocated `.a11y.md` accessibility contract.

## Architecture

The library is split into four independently-versioned packages, layered
so each one has exactly one job:

```mermaid
flowchart BT
    utils["utils<br/><sub>shared hooks</sub>"]
    primitives["primitives<br/><sub>headless, unstyled, ARIA-correct</sub>"]
    react["react<br/><sub>styled, composable components</sub>"]
    tailwind["tailwind-preset<br/><sub>design tokens (CSS + JS)</sub>"]

    primitives --> react
    utils --> primitives
    utils --> react
    tailwind -- styling only --> react
```

- **`primitives`** owns all behavior: focus management, keyboard
  navigation, roving tabindex, ARIA state and relationships. It renders no
  styles and makes no markup assumptions — consumers can skin it with any
  CSS approach.
- **`react`** wraps `primitives` with styled, composable components
  (e.g. `Dialog` → `DialogHeader` / `DialogBody` / `DialogFooter`) rather
  than single do-everything props, and pulls its visual styling from
  `tailwind-preset`.
- **`tailwind-preset`** holds design tokens as a Tailwind v4 CSS preset
  plus a plain JS export, so non-Tailwind consumers can still use the
  tokens directly. Light/dark/system theming is handled via class-based
  selectors, synced to the OS by default and overridable per-app.
- **`utils`** holds the small cross-cutting hooks (`use-focus-trap`,
  `use-controllable-state`, `use-escape-key`, …) that both `primitives`
  and `react` depend on, kept separate so they're independently testable
  and reusable outside this library.

Dependency direction is strictly one-way — `utils → primitives → react`,
with `tailwind-preset` consumed only by `react` for styling — so
`primitives` never depends on anything styled, and can be adopted on its
own by teams building a fully custom design system on top of it.

## Packages

- `packages/utils` — shared hooks (focus trap, roving tabindex, controllable state)
- `packages/primitives` — headless, unstyled, ARIA-correct component logic
- `packages/react` — styled components built on the primitives
- `packages/tailwind-preset` — shared design tokens
- `apps/storybook` — component workshop and living documentation
- `e2e/playwright` — keyboard and accessibility-tree end-to-end tests

## Getting started

\`\`\`bash
pnpm install
pnpm dev # starts Storybook
\`\`\`

## Scripts

| Command          | Description                         |
| ---------------- | ----------------------------------- |
| `pnpm dev`       | Run Storybook locally               |
| `pnpm build`     | Build all packages                  |
| `pnpm lint`      | ESLint (incl. jsx-a11y)             |
| `pnpm typecheck` | TypeScript project references check |
| `pnpm test`      | Unit tests (Vitest + jest-axe)      |
| `pnpm test:e2e`  | Playwright E2E + axe-core audits    |
| `pnpm changeset` | Record a changeset for release      |

## Accessibility conformance

Every component targets WCAG 2.2 AA and is verified with axe-core
(automated), Playwright keyboard-navigation tests, and manual screen reader
testing (NVDA) for all components. See each component's `.a11y.md` file for its specific
accessibility contract, keyboard shortcuts, and known limitations, and
`docs/patterns/` for the shared focus-management and testing philosophy
that applies across the whole library.

### Composition testing

Dismissal order and fallback focus when components are nested or combined are
explicit, tested contracts in `packages/react/src/__composition__/` (run as
part of `pnpm test`). For example, with a `Combobox` inside a `Dialog`,
pressing `Escape` closes the combobox popup first, then the `Dialog` on the
next press, and returns focus to the dialog opener (or a defined fallback via
`returnFocusTo` / nearest focusable landmark if the opener was removed). See
`docs/patterns/focus-management.md` for the full dismissal-order table and
fallback-focus policy.

## Contributing

Run `pnpm changeset` when your PR changes public behavior. Accessibility
behavior changes (keyboard handling, ARIA attributes) are treated as at
least a minor version bump, even without a public API change.
