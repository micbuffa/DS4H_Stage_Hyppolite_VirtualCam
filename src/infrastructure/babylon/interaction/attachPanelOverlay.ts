import '@babylonjs/core/Culling/ray';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { TransformNode } from '@babylonjs/core/Meshes/transformNode';
import { clampOverlay, moveOverlay, overlayTransform, panelOverlay, parseOverlayCenter } from '../../../domain/direction/panelOverlay';
import type { OverlayCenter } from '../../../domain/direction/panelOverlay';

/** Pixels before a press on the case becomes a drag. */
export const overlayDragThreshold = 5;
export const overlayStorageKey = 'virtual-concert-director-panel';

/**
 * Shows the 3D director panel over the view, like a window (addition of 14 December 2026): it follows the observer,
 * is drawn over the scene, opens and closes with the header button (closed at start; open when the page has no such
 * button), and is dragged anywhere by its case; a double click on the case puts it back in place. Must be attached
 * before the panel picking, which then ignores the presses it takes.
 */
export function attachPanelOverlay(canvas: HTMLCanvasElement, observer: Camera, root: TransformNode, storage: () => Storage, editing: (x: number, y: number) => boolean = () => false): () => void {
  const scene = observer.getScene(), engine = scene.getEngine(), document = canvas.ownerDocument, host = document.defaultView!;
  const toggle = document.getElementById('director-panel-open') as HTMLButtonElement | null;
  const meshes = root.getChildMeshes(false);
  root.parent = observer;
  root.rotation.set(0, 0, 0);
  for (const mesh of meshes) {
    // Drawn after the scene, its depth cleared: never hidden by the concert.
    mesh.renderingGroupId = 1;
    // Lit cases would darken as the observer turns: same tone from every angle.
    const material = mesh.material;
    if (material instanceof StandardMaterial && !material.emissiveTexture) { material.disableLighting = true; material.emissiveColor = material.diffuseColor.clone(); }
  }
  let stored: string | null = null;
  try { stored = storage().getItem(overlayStorageKey); } catch { /* Default place. */ }
  let center: OverlayCenter = parseOverlayCenter(stored) ?? panelOverlay.center;
  const aspect = () => engine.getAspectRatio(observer);
  const place = () => {
    const { scale, position } = overlayTransform(center, observer.fov, aspect());
    root.position.set(...position); root.scaling.setAll(scale);
    canvas.dataset.panelCenter = JSON.stringify(clampOverlay(center, aspect()));
  };
  const save = () => { try { storage().setItem(overlayStorageKey, JSON.stringify(clampOverlay(center, aspect()))); } catch { /* Private browsing: kept until reload. */ } };
  canvas.dataset.directorPanel = 'overlay';
  place();
  const frame = scene.onBeforeRenderObservable.add(place);

  let open = !toggle;
  const show = (next: boolean) => {
    open = next; root.setEnabled(next);
    canvas.dataset.panelOpen = String(next);
    toggle?.setAttribute('aria-expanded', String(next));
  };
  show(open);
  const flip = () => { show(!open); canvas.focus({ preventScroll: true }); };
  toggle?.addEventListener('click', flip);

  const onCase = (x: number, y: number) => {
    if (!open) return false;
    const hit = scene.pick(x, y, (mesh) => mesh.isEnabled() && mesh.isVisible && mesh.isPickable && mesh.metadata?.category === 'panel', false, observer);
    return !!hit?.hit && !hit.pickedMesh?.metadata?.buttonId;
  };
  let drag: { id: number; x: number; y: number; from: OverlayCenter; moved: boolean } | null = null;
  const pointer = scene.onPrePointerObservable.add((info) => {
    const event = info.event as PointerEvent;
    if (drag && event.pointerId === drag.id) {
      info.skipOnPointerObservable = true;
      const dx = event.clientX - drag.x, dy = event.clientY - drag.y;
      if (info.type === PointerEventTypes.POINTERMOVE && (drag.moved || Math.hypot(dx, dy) >= overlayDragThreshold)) {
        drag.moved = true; canvas.style.cursor = 'grabbing';
        const { width, height } = canvas.getBoundingClientRect();
        center = moveOverlay(drag.from, dx, dy, width, height, aspect()); place();
      }
      if (info.type === PointerEventTypes.POINTERUP) {
        if (drag.moved) save();
        drag = null; canvas.style.cursor = '';
        if (canvas.hasPointerCapture?.(event.pointerId)) canvas.releasePointerCapture(event.pointerId);
      }
      return;
    }
    if (info.skipOnPointerObservable || info.type !== PointerEventTypes.POINTERDOWN || event.button !== 0) return;
    // An editing arrow drawn over the panel is grabbed, not the case behind it.
    if (editing(info.localPosition.x, info.localPosition.y) || !onCase(info.localPosition.x, info.localPosition.y)) return;
    info.skipOnPointerObservable = true;
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, from: clampOverlay(center, aspect()), moved: false };
    try { canvas.setPointerCapture?.(event.pointerId); } catch { /* Pointer already released. */ }
  });
  const reset = (event: MouseEvent) => {
    const { left, top } = canvas.getBoundingClientRect();
    if (!onCase(event.clientX - left, event.clientY - top)) return;
    center = panelOverlay.center; place();
    try { storage().removeItem(overlayStorageKey); } catch { /* Nothing stored. */ }
  };
  const cancel = () => { drag = null; canvas.style.cursor = ''; };
  canvas.addEventListener('dblclick', reset);
  canvas.addEventListener('pointercancel', cancel);
  host.addEventListener('blur', cancel);
  return () => {
    cancel();
    scene.onPrePointerObservable.remove(pointer); scene.onBeforeRenderObservable.remove(frame);
    toggle?.removeEventListener('click', flip);
    canvas.removeEventListener('dblclick', reset); canvas.removeEventListener('pointercancel', cancel);
    host.removeEventListener('blur', cancel);
  };
}
