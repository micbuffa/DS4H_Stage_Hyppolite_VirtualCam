import { describe, expect, it, vi } from 'vitest';
import { attachHelpDismiss } from '../../src/infrastructure/browser/attachHelpDismiss';

/** Fake window: capture listeners only, as the adapter uses them; timers run on demand. */
function setup(open = true) {
  const listeners = new Map<string, ((event: Event) => void)[]>();
  const timers: (() => void)[] = [];
  const insideHelp = { id: 'inside' }, outside = { id: 'outside' };
  const host = {
    addEventListener: (type: string, listener: (event: Event) => void) => listeners.set(type, [...(listeners.get(type) ?? []), listener]),
    removeEventListener: (type: string, listener: (event: Event) => void) => listeners.set(type, (listeners.get(type) ?? []).filter((entry) => entry !== listener)),
    setTimeout: (run: () => void) => { timers.push(run); return timers.length; },
  };
  const help = { contains: (node: unknown) => node === insideHelp };
  const document = { defaultView: host, getElementById: (id: string) => id === 'help-text' ? help : null } as unknown as Document;
  let visible = open;
  const close = vi.fn(() => { visible = false; });
  const detach = attachHelpDismiss(document, () => visible, close);
  const fire = (type: string, target: unknown = outside, pointerId = 1) => {
    const event = { type, target, pointerId, preventDefault: vi.fn(), stopImmediatePropagation: vi.fn() };
    for (const listener of listeners.get(type) ?? []) listener(event as unknown as Event);
    return event;
  };
  return { fire, close, detach, timers, insideHelp, listeners, reopen: () => { visible = true; } };
}

describe('help closed by one click outside it', () => {
  it('closes the open help and consumes the whole closing click', () => {
    const f = setup();
    const down = f.fire('pointerdown');
    expect(f.close).toHaveBeenCalledOnce();
    expect(down.stopImmediatePropagation).toHaveBeenCalled();
    for (const type of ['pointerup', 'mousedown', 'mouseup', 'click']) expect(f.fire(type).stopImmediatePropagation).toHaveBeenCalled();
    // The next click is an ordinary one again.
    f.timers.forEach((run) => run());
    expect(f.fire('click').stopImmediatePropagation).not.toHaveBeenCalled();
  });

  it('keeps the help open for a click inside its text, and ignores clicks while it is closed', () => {
    const f = setup();
    expect(f.fire('pointerdown', f.insideHelp).stopImmediatePropagation).not.toHaveBeenCalled();
    expect(f.close).not.toHaveBeenCalled();
    const closed = setup(false);
    expect(closed.fire('pointerdown').stopImmediatePropagation).not.toHaveBeenCalled();
    expect(closed.close).not.toHaveBeenCalled();
  });

  it('stops listening once detached', () => {
    const f = setup();
    f.detach();
    expect([...f.listeners.values()].every((entries) => entries.length === 0)).toBe(true);
    f.fire('pointerdown');
    expect(f.close).not.toHaveBeenCalled();
  });
});
