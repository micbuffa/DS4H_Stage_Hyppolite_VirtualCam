import { expect, it } from 'vitest';
import { clampPanel, parsePanelPosition } from '../../src/infrastructure/browser/attachDraggablePanel';

const area = { width: 1280, height: 720 }, panel = { width: 300, height: 200 };

it('keeps the whole panel on screen', () => {
  expect(clampPanel({ left: 400, top: 100 }, panel, area)).toEqual({ left: 400, top: 100 });
  expect(clampPanel({ left: -50, top: -50 }, panel, area)).toEqual({ left: 8, top: 8 });
  expect(clampPanel({ left: 5000, top: 5000 }, panel, area)).toEqual({ left: 972, top: 512 });
  expect(clampPanel({ left: 100, top: 100 }, { width: 2000, height: 900 }, area)).toEqual({ left: 8, top: 8 });
});

it('ignores a missing or damaged stored position', () => {
  expect(parsePanelPosition('{"left":10,"top":20}')).toEqual({ left: 10, top: 20 });
  for (const text of [null, '', '{', '5', '{"left":"a","top":1}', '{"left":1}']) expect(parsePanelPosition(text)).toBeNull();
});
