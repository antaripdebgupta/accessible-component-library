import { describe, expect, it } from 'vitest';
import { captureFocusAncestors, restoreFocus } from './restore-focus';

describe('restoreFocus', () => {
  it('restores focus to the primary opener when it is still connected', () => {
    document.body.innerHTML = `<main><button id="opener">Open</button><button id="fallback">Fallback</button></main>`;
    const opener = document.getElementById('opener')!;
    const fallback = document.getElementById('fallback')!;

    restoreFocus(opener, { returnFocusTo: fallback });
    expect(document.activeElement).toBe(opener);
  });

  it('uses returnFocusTo when the primary opener is disconnected', () => {
    document.body.innerHTML = `<main><button id="opener">Open</button><button id="fallback">Fallback</button></main>`;
    const opener = document.getElementById('opener')!;
    const fallback = document.getElementById('fallback')!;
    const ancestors = captureFocusAncestors(opener);

    opener.remove();
    restoreFocus(opener, { returnFocusTo: fallback, ancestors });
    expect(document.activeElement).toBe(fallback);
  });

  it('supports RefObject and getter function for returnFocusTo', () => {
    document.body.innerHTML = `<main><button id="opener">Open</button><button id="target">Target</button></main>`;
    const opener = document.getElementById('opener')!;
    const target = document.getElementById('target')!;

    opener.remove();
    restoreFocus(opener, { returnFocusTo: { current: target } });
    expect(document.activeElement).toBe(target);

    target.blur();
    restoreFocus(opener, { returnFocusTo: () => target });
    expect(document.activeElement).toBe(target);
  });

  it('falls back to the nearest connected focusable ancestor when opener and returnFocusTo are unavailable', () => {
    document.body.innerHTML = `<div id="region" role="region" aria-label="Tasks" tabindex="0"><div id="row"><button id="opener">Actions</button></div></div>`;
    const opener = document.getElementById('opener')!;
    const row = document.getElementById('row')!;
    const region = document.getElementById('region')!;
    const ancestors = captureFocusAncestors(opener);

    row.remove();
    restoreFocus(opener, { ancestors });
    expect(document.activeElement).toBe(region);
  });

  it('falls back to the first focusable descendant in the nearest landmark when no ancestor is tabbable', () => {
    document.body.innerHTML = `<main><button id="first">First</button><button id="opener">Open</button></main>`;
    const opener = document.getElementById('opener')!;
    const first = document.getElementById('first')!;
    const ancestors = captureFocusAncestors(opener);

    opener.remove();
    restoreFocus(opener, { ancestors });
    expect(document.activeElement).toBe(first);
  });

  it('falls back to document.body when nothing else is focusable', () => {
    document.body.innerHTML = `<div><button id="opener">Open</button></div>`;
    const opener = document.getElementById('opener')!;
    const ancestors = captureFocusAncestors(opener);

    opener.remove();
    const result = restoreFocus(opener, { ancestors });
    expect(result).toBe(document.body);
  });
});
