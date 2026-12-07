import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

let storyIndex: any = null;
for (let i = 0; i < 15; i++) {
  try {
    const res = await fetch('http://127.0.0.1:6006/index.json').catch(() =>
      fetch('http://localhost:6006/index.json'),
    );
    if (res.ok) {
      storyIndex = await res.json();
      break;
    }
  } catch {
    await new Promise((r) => setTimeout(r, 1000));
  }
}

const storyIds = storyIndex ? Object.keys(storyIndex.entries ?? storyIndex.stories) : [];

for (const id of storyIds) {
  test(`axe: ${id}`, async ({ page }) => {
    // Disable CSS transitions so axe doesn't sample mid-fade opacity values
    // (e.g. Accordion collapse in WebKit) as false-positive contrast violations.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto(`/iframe.html?id=${id}`);
    await page.waitForTimeout(250);
    await page.evaluate(() =>
      Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))),
    );
    const results = await new AxeBuilder({ page })
      .include('#storybook-root')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
      .analyze();
    expect(results.violations, id).toEqual([]);
  });
}
