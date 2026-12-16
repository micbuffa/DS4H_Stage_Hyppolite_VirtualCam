import { NullEngine } from '@babylonjs/core/Engines/nullEngine.js';
import { Scene } from '@babylonjs/core/scene.js';
import { Matrix, Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector.js';
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera.js';
import type { Page } from '@playwright/test';
import { galleryCommandIds, panelButtons, panelButtonsFor, panelPlacement } from '../../src/domain/direction/panelLayout';
import type { PanelButtonId } from '../../src/domain/direction/panelLayout';
import { observerView } from '../../src/domain/cameras/observerView';
import { overlayTransform, panelOverlay } from '../../src/domain/direction/panelOverlay';
import type { OverlayCenter } from '../../src/domain/direction/panelOverlay';
import { sliderFaceOffset, sliderFraction } from '../../src/domain/direction/panelSlider';
import type { PanelSliderId } from '../../src/domain/direction/panelSlider';

/** Default vertical FOV of the observation camera (BabylonJS ArcRotateCamera). */
const observerFov = 0.8;
/** CSS position of a key of the panel shown over the view (application layout). */
export function overlayButtonPosition(id: PanelButtonId, center: OverlayCenter = panelOverlay.center, width = 1280, height = 720, dx = 0, screens?: readonly number[]) {
  const aspect = width / height, { scale, position } = overlayTransform(center, observerFov, aspect);
  const button = (screens ? panelButtonsFor(screens) : panelButtons).find((entry) => entry.id === id)!;
  const x = position[0] + (button.x + dx) * scale, y = position[1] + button.y * scale, z = position[2] - 0.33 * scale, half = Math.tan(observerFov / 2);
  return { x: (x / (z * half * aspect) + 1) / 2 * width, y: (1 - y / (z * half)) / 2 * height };
}
/**
 * Where a panel key is on this page: over the view (opened first if needed) or in the concert (lab layout).
 * `screens`: the screens present when other code added some (their ÉCRANS CIBLES keys are narrower).
 */
export async function panelPoint(page: Page, id: PanelButtonId, dx = 0, screens?: readonly number[]) {
  const state = () => page.evaluate(() => {
    const canvas = document.querySelector<HTMLCanvasElement>('#renderCanvas') ?? document.querySelector('canvas')!;
    return { mode: canvas.dataset.directorPanel ?? 'world', open: canvas.dataset.panelOpen === 'true', center: canvas.dataset.panelCenter ?? null, width: canvas.clientWidth, height: canvas.clientHeight };
  });
  let current = await state();
  if (current.mode !== 'overlay') return panelButtonPosition(id, dx, screens);
  if (!current.open) { await page.locator('#director-panel-open').click(); current = await state(); }
  const center = current.center ? JSON.parse(current.center) as OverlayCenter : panelOverlay.center;
  return overlayButtonPosition(id, center, current.width, current.height, dx, screens);
}

export function panelButtonPosition(id: PanelButtonId, dx = 0, screens?: readonly number[]) {
  const engine = new NullEngine({ renderWidth: 1280, renderHeight: 720, textureSize: 512, deterministicLockstep: false, lockstepMaxSteps: 4 });
  const scene = new Scene(engine);
  try {
    const camera = new ArcRotateCamera('panel-test-observer', observerView.alpha, observerView.beta, observerView.radius, Vector3.FromArray(observerView.target), scene);
    const button = (screens ? panelButtonsFor(screens) : panelButtons).find((entry) => entry.id === id)!;
    const world = Vector3.TransformCoordinates(new Vector3(button.x + dx, button.y, -0.33), Matrix.Compose(Vector3.One(), Quaternion.RotationAxis(Vector3.Right(), panelPlacement.tilt), Vector3.FromArray(panelPlacement.position)));
    const position = Vector3.Project(world, Matrix.Identity(), camera.getViewMatrix().multiply(camera.getProjectionMatrix()), camera.viewport.toGlobal(1280, 720));
    return { x: position.x, y: position.y };
  } finally { scene.dispose(); engine.dispose(); }
}
/**
 * Presses a director command where the user finds it: on the 3D panel, or in the HTML effect gallery for the
 * passage commands (TRANSITIONS opens or closes that gallery; EFFET PRÉCÉDENT / SUIVANT stay reachable there
 * through the panel commands, the gallery itself choosing by card).
 */
export async function clickPanel(page: Page, id: PanelButtonId, screens?: readonly number[]) {
  if (id === 'transition-page') { await page.locator('#transition-gallery-open').dispatchEvent('click'); return; }
  if (id === 'transition-prev' || id === 'transition-next') {
    const modes = await page.locator('#transition-gallery [data-transition-mode]').evaluateAll((cards) => cards.map((card) => ({ mode: (card as HTMLElement).dataset.transitionMode!, on: card.getAttribute('aria-pressed') === 'true' })));
    // Nothing chosen: start from the cut, as the prepared passage does.
    const index = Math.max(0, modes.findIndex((card) => card.on));
    await page.locator(`#transition-gallery [data-transition-mode="${modes[(index + (id === 'transition-next' ? 1 : -1) + modes.length) % modes.length].mode}"]`).click();
    return;
  }
  if (galleryCommandIds.has(id)) {
    // A refused setting stays pressable (aria-disabled) to explain its reason, as on the 3D panel.
    const button = page.locator(`#transition-gallery [data-panel-command="${id}"]`);
    await button.waitFor({ state: 'visible' }); await button.click({ force: true }); return;
  }
  const point = await panelPoint(page, id, 0, screens); await page.mouse.click(point.x, point.y);
}
/** Drags a slider key (FOV, ZOOM) from `from` to the value `to`, in small steps as a hand would. */
export async function slidePanel(page: Page, id: PanelSliderId, to: number, from?: number) {
  const width = panelButtons.find((entry) => entry.id === id)!.width * 0.95;
  const at = (value: number) => panelPoint(page, id, sliderFaceOffset(sliderFraction(id, value), width));
  const start = await at(from ?? to), end = await at(to);
  await page.mouse.move(start.x, start.y); await page.mouse.down();
  await page.mouse.move(end.x, end.y, { steps: 12 }); await page.mouse.up();
}
/** Attaches the named effect to the selected camera from the gallery (opened if needed). */
export async function chooseEffect(page: Page, name: string) {
  if ((await page.locator('#transition-gallery-open').getAttribute('aria-expanded')) !== 'true') await clickPanel(page, 'transition-page');
  const card = page.locator(`#transition-gallery [data-transition-mode]`).filter({ has: page.locator('.effect-name', { hasText: new RegExp(`^${name}$`) }) });
  // A click on an already chosen effect would remove it.
  if ((await card.getAttribute('aria-pressed')) !== 'true') await card.click();
  await page.locator('#transition-status').filter({ hasText: `Effet choisi : ${name} ·` }).waitFor({ state: 'attached', timeout: 30_000 });
}
