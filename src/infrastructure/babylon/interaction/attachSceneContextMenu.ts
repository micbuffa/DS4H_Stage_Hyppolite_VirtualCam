import '@babylonjs/core/Culling/ray';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import { Matrix } from '@babylonjs/core/Maths/math.vector';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { projectionActive } from '../../../application/presentation/projectionMenuModel';
import { sceneMenu } from '../../../application/presentation/sceneMenuModel';
import type { SceneMenuItem, ScenePointing } from '../../../application/presentation/sceneMenuModel';
import type { CatalogResult } from '../../../application/commands/cameraCatalog';
import type { Position3 } from '../../../domain/cameras/cameraDefinition';
import { placementPosition } from '../../../domain/cameras/cameraPlacement';
import type { ProjectionSession } from '../../../domain/projection/projectionSession';
import { sameSource } from '../../../domain/projection/projectionSource';
import type { ProjectionSource } from '../../../domain/projection/projectionSource';

export interface SceneMenuProjection {
  snapshot(): { readonly session: ProjectionSession; readonly source: ProjectionSource };
  setSource(source: ProjectionSource): { readonly ok: boolean };
  stop(): void;
}
/** PROJETER of the selected SORTIE; called from the menu click, within the user's activation. */
export interface SceneMenuOutputs { toggle(): Promise<unknown> }
export interface SceneMenuCameras {
  additionRefusal(): string | null;
  removalRefusal(id: number): string | null;
  add(position: Position3): CatalogResult;
  remove(id: number): CatalogResult;
}

/** A right click shorter than this distance (CSS px) opens the menu; a longer drag stays a camera pan. */
export const contextClickTolerance = 5;

type MeshLike = Pick<AbstractMesh, 'metadata' | 'getClassName'>;
/** One intersection of the pointing ray, nearest first, with the surface normal at that point. */
export interface PointedHit { readonly mesh: MeshLike; readonly point: Position3; readonly normal: Position3 }
export interface ScenePointed extends ScenePointing {
  /** Surface where a new camera would stand in front; null for the open sky. */
  readonly hit: { readonly point: Position3; readonly normal: Position3 } | null;
}

const categoryOf = (mesh: MeshLike) => (mesh.metadata as { category?: unknown } | null)?.category;

/**
 * What the right click designates. Camera cases are régie aids: they are listed and looked through, so the place
 * behind them stays reachable for a new camera. The first concert surface ends the search. The 3D panel hides
 * everything behind it. Nothing under the pointer (sky) still allows adding a camera along the ray.
 */
export function scenePointingOf(hits: readonly PointedHit[]): ScenePointed {
  const cameras: { id: number }[] = [];
  for (const hit of hits) {
    const category = categoryOf(hit.mesh);
    if (category === 'camera-helper') {
      const id = (hit.mesh.metadata as { cameraId?: unknown }).cameraId;
      // The selection frustum is a thin line, not a case one means to right-click.
      if (typeof id === 'number' && hit.mesh.getClassName() !== 'LinesMesh' && !cameras.some((camera) => camera.id === id)) cameras.push({ id });
      continue;
    }
    if (category === 'panel') return { cameras, placeable: false, hit: null };
    return { cameras, placeable: true, hit: { point: hit.point, normal: hit.normal } };
  }
  return { cameras, placeable: true, hit: null };
}

const pickable = (mesh: AbstractMesh) => {
  const category = categoryOf(mesh);
  // Everything one can see and click; `scenePointingOf` decides what hides what.
  return mesh.isEnabled() && mesh.isVisible && (category === 'concert' || category === 'video-surface' || category === 'camera-helper' || category === 'panel');
};

/**
 * Right-click menu of the observation view (additions of 14 December 2026): project what a camera sees (C1
 * excepted), add a camera at the clicked place, remove a camera. A right drag keeps panning the observer. Native buttons, keyboard
 * navigation, Escape and outside clicks close it; nothing is captured globally.
 */
export function attachSceneContextMenu(canvas: HTMLCanvasElement, observer: Camera, projection: SceneMenuProjection, outputs: SceneMenuOutputs, cameras: SceneMenuCameras, report: (message: string, error: boolean) => void = () => undefined): () => void {
  const scene = observer.getScene();
  const document = canvas.ownerDocument, host = document.defaultView!;
  const menu = document.createElement('div');
  menu.className = 'projection-menu';
  menu.setAttribute('role', 'menu');
  menu.hidden = true;
  document.body.append(menu);
  let press: { id: number; x: number; y: number } | null = null;

  const close = (refocus = false) => {
    if (menu.hidden) return;
    menu.hidden = true; menu.replaceChildren();
    if (refocus) canvas.focus({ preventScroll: true });
  };
  const run = (item: SceneMenuItem, pointed: ScenePointed, ray: { origin: Position3; direction: Position3 }) => {
    close(true);
    switch (item.action) {
      case 'stop': projection.stop(); return;
      case 'project': {
        if (!item.target) return;
        const state = projection.snapshot();
        if (!sameSource(item.target, state.source) && !projection.setSource(item.target).ok) return;
        // Synchronous up to the window opening: still within the click's activation.
        if (!projectionActive(state.session)) void outputs.toggle();
        return;
      }
      case 'add-camera': {
        let position: Position3;
        try { position = placementPosition(ray, pointed.hit); } catch (error) { report(error instanceof Error ? error.message : 'Emplacement invalide.', true); return; }
        const result = cameras.add(position);
        report(result.ok ? `C${result.id} ajoutée.` : result.reason, !result.ok);
        return;
      }
      case 'remove-camera': {
        if (item.cameraId === null) return;
        const result = cameras.remove(item.cameraId);
        report(result.ok ? `C${result.id} supprimée.` : result.reason, !result.ok);
        return;
      }
      default:
    }
  };
  const open = (pointed: ScenePointed, ray: { origin: Position3; direction: Position3 }, clientX: number, clientY: number) => {
    const state = projection.snapshot();
    const model = sceneMenu({
      cameras: pointed.cameras.map(({ id }) => ({ id })),
      placeable: pointed.placeable,
    }, { session: state.session, source: state.source, additionRefusal: cameras.additionRefusal(), removalRefusal: (id) => cameras.removalRefusal(id) });
    if (!model.items.length) return;
    const buttons = model.items.map((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('role', 'menuitem');
      button.textContent = item.label;
      button.disabled = item.disabled;
      if (item.hint) button.title = item.hint;
      if (item.action) { button.dataset.sceneMenu = item.action; button.addEventListener('click', () => run(item, pointed, ray)); }
      return button;
    });
    menu.replaceChildren(...buttons);
    menu.setAttribute('aria-label', 'Scène');
    menu.hidden = false;
    // Kept inside the window, next to the pointer.
    const width = menu.offsetWidth, height = menu.offsetHeight;
    menu.style.left = `${Math.max(4, Math.min(clientX, host.innerWidth - width - 4))}px`;
    menu.style.top = `${Math.max(4, Math.min(clientY, host.innerHeight - height - 4))}px`;
    buttons.find((button) => !button.disabled)?.focus({ preventScroll: true });
  };

  const pointer = scene.onPrePointerObservable.add((info) => {
    const event = info.event as PointerEvent;
    if (info.type === PointerEventTypes.POINTERDOWN) {
      // The 3D panel consumes its own clicks (skip flag): no menu through it.
      press = event.button === 2 && !info.skipOnPointerObservable ? { id: event.pointerId, x: event.clientX, y: event.clientY } : null;
      return;
    }
    if (!press || event.pointerId !== press.id) return;
    const moved = Math.hypot(event.clientX - press.x, event.clientY - press.y) > contextClickTolerance;
    if (info.type === PointerEventTypes.POINTERMOVE) { if (moved) press = null; return; }
    if (info.type !== PointerEventTypes.POINTERUP) return;
    press = null;
    if (moved || event.button !== 2) return;
    const { x, y } = info.localPosition;
    const picking = scene.createPickingRay(x, y, Matrix.Identity(), observer);
    const ray = { origin: picking.origin.asArray() as unknown as Position3, direction: picking.direction.asArray() as unknown as Position3 };
    const hits = (scene.multiPick(x, y, pickable, observer) ?? [])
      .filter((hit) => hit.hit && hit.pickedMesh && hit.pickedPoint).sort((a, b) => a.distance - b.distance)
      .map((hit): PointedHit => ({
        mesh: hit.pickedMesh!, point: hit.pickedPoint!.asArray() as unknown as Position3,
        normal: (hit.getNormal(true, true)?.asArray() ?? [0, 1, 0]) as unknown as Position3,
      }));
    open(scenePointingOf(hits), ray, event.clientX, event.clientY);
  });
  // The browser's own menu would cover ours on the 3D view.
  const noNativeMenu = (event: Event) => event.preventDefault();
  const outside = (event: Event) => { if (!menu.contains(event.target as Node)) close(); };
  const keys = (event: KeyboardEvent) => {
    if (event.key === 'Escape') { event.preventDefault(); close(true); return; }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = [...menu.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const index = items.indexOf(document.activeElement as HTMLButtonElement);
    items[(index + (event.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
  };
  const dismiss = () => close();
  canvas.addEventListener('contextmenu', noNativeMenu);
  menu.addEventListener('keydown', keys);
  document.addEventListener('pointerdown', outside, true);
  canvas.addEventListener('wheel', dismiss, { passive: true });
  host.addEventListener('blur', dismiss);
  host.addEventListener('resize', dismiss);
  return () => {
    scene.onPrePointerObservable.remove(pointer);
    canvas.removeEventListener('contextmenu', noNativeMenu);
    menu.removeEventListener('keydown', keys);
    document.removeEventListener('pointerdown', outside, true);
    canvas.removeEventListener('wheel', dismiss);
    host.removeEventListener('blur', dismiss);
    host.removeEventListener('resize', dismiss);
    menu.remove();
  };
}
