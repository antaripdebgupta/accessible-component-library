# Testing Philosophy

Layered, not redundant — each layer catches what the others can't:

1. **Unit (Vitest + RTL + jest-axe)** — fast, catches regressions in hook
   logic and basic ARIA wiring before anything else runs.
2. **Composition tests (`packages/react/src/__composition__/`)** — verify
   keyboard dismissal order, focus trapping, and fallback focus when multiple
   interactive components are combined (e.g. `Combobox`, `Tooltip`,
   `DropdownMenu`, and `Toast` with `Dialog`, and `DropdownMenu` + `Combobox`
   inside `DataTable` rows).
3. **Storybook play functions** — executable keyboard-interaction docs,
   double as living examples for consumers.
4. **Storybook a11y addon** — live axe-core feedback during development.
5. **Playwright e2e** — real browser engines, real keyboard events, real
   accessibility tree. Catches engine-specific bugs unit tests can't.
6. **Manual screen reader testing** — NVDA+Firefox, VoiceOver+Safari for
   the 5 most complex components. Automated tools catch ~30-50% of real
   issues; this catches the rest.

We do not treat automated 0-violations as proof of accessibility — it's
proof of the absence of _detectable_ violations. Manual testing findings
are recorded in each component's `.a11y.md`.
