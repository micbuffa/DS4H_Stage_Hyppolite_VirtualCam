import '@babylonjs/core/Culling/ray';
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { FramingDelta } from '../../../domain/projection/projectionMotion';

export interface ProjectionGestureActions {
  beginGesture(): void;
  endGesture(): void;
  cancelGesture(): unknown;
  interrupt(reason?: string | null): void;
  nudge(delta: FramingDelta): void;
  snapshot(): { gesture: boolean };
}

/** Pointer sensitivities: degrees or metres per CSS pixel, degrees of FOV per wheel pixel. */
export const projectionSensitivity = Object.freeze({ orbitDegreesPerPixel: 0.25, elevationDegreesPerPixel: 0.2, targetMetersPerPixel: 0.03, zoomDegreesPerWheelPixel: 0.02 });

/**
 * Gestures act only from the dedicated general preview: left drag orbits, right drag moves the target
 * on its horizontal plane, wheel/trackpad zooms. They never reach the observer, the panel or C1…C9 gizmos.
 */
export function attachProjectionControls(canvas: HTMLCanvasElement, observer: Camera, surface: AbstractMesh, actions: ProjectionGestureActions): () => void {
  const scene = observer.getScene();
  const document = canvas.ownerDocument, host = document.defaultView!;
  let gesture: { pointerId: number; mode: 'orbit' | 'target'; x: number; y: number } | null = null;
  let wheelOnPreview = false;
  const overPreview = (x: number, y: number) => scene.pick(x, y, (mesh) => mesh === surface && mesh.isEnabled() && mesh.isVisible, false, observer)?.pickedMesh === surface;

  const finish = (pointerId: number) => {
    gesture = null;
    if (canvas.hasPointerCapture?.(pointerId)) canvas.releasePointerCapture(pointerId);
  };
  const interrupt = (reason: string) => {
    const pointer = gesture?.pointerId;
    gesture = null;
    if (pointer !== undefined && canvas.hasPointerCapture?.(pointer)) canvas.releasePointerCapture(pointer);
    actions.interrupt(reason);
  };

  // insertFirst: decide before panel picking, camera picking and the observer's own inputs.
  const pointer = scene.onPrePointerObservable.add((info) => {
    const event = info.event as PointerEvent;
    const { x, y } = info.localPosition;
    if (info.type === PointerEventTypes.POINTERWHEEL) {
      if (!wheelOnPreview) return;
      info.skipOnPointerObservable = true;
      const wheel = info.event as WheelEvent;
      const pixels = wheel.deltaY * (wheel.deltaMode === 1 ? 16 : wheel.deltaMode === 2 ? canvas.clientHeight : 1);
      actions.nudge({ fov: pixels * projectionSensitivity.zoomDegreesPerWheelPixel });
      return;
    }
    if (gesture && event.pointerId === gesture.pointerId) {
      info.skipOnPointerObservable = true;
      if (info.type === PointerEventTypes.POINTERMOVE) {
        const dx = x - gesture.x, dy = y - gesture.y;
        gesture.x = x; gesture.y = y;
        if (dx || dy) actions.nudge(gesture.mode === 'orbit'
          ? { azimuth: dx * projectionSensitivity.orbitDegreesPerPixel, elevation: -dy * projectionSensitivity.elevationDegreesPerPixel }
          : { right: -dx * projectionSensitivity.targetMetersPerPixel, forward: dy * projectionSensitivity.targetMetersPerPixel });
      }
      if (info.type === PointerEventTypes.POINTERUP) { finish(event.pointerId); actions.endGesture(); }
      return;
    }
    if (info.skipOnPointerObservable || info.type !== PointerEventTypes.POINTERDOWN || gesture) return;
    if ((event.button !== 0 && event.button !== 2) || !overPreview(x, y)) return;
    info.skipOnPointerObservable = true;
    gesture = { pointerId: event.pointerId, mode: event.button === 0 ? 'orbit' : 'target', x, y };
    canvas.focus({ preventScroll: true });
    try { canvas.setPointerCapture?.(event.pointerId); } catch { /* Pointer may already have been cancelled. */ }
    actions.beginGesture();
  }, undefined, true);

  // Capture phase on the canvas runs before BabylonJS: decide whether this wheel belongs to the preview.
  const wheel = (event: WheelEvent) => {
    const rect = canvas.getBoundingClientRect();
    const scale = scene.getEngine().getRenderWidth() / Math.max(1, rect.width);
    wheelOnPreview = overPreview((event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale);
    if (wheelOnPreview) event.preventDefault();
  };
  const contextMenu = (event: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    const scale = scene.getEngine().getRenderWidth() / Math.max(1, rect.width);
    if (gesture || overPreview((event.clientX - rect.left) * scale, (event.clientY - rect.top) * scale)) event.preventDefault();
  };
  const key = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || !gesture) return;
    // Only during a preview gesture: Escape keeps its editing role otherwise.
    event.preventDefault(); event.stopImmediatePropagation();
    const pointerId = gesture.pointerId;
    finish(pointerId);
    actions.cancelGesture();
  };
  const blur = () => interrupt('Mouvement arrêté : perte du focus.');
  const cancel = (event: PointerEvent) => { if (gesture?.pointerId === event.pointerId) interrupt('Mouvement arrêté : geste interrompu.'); };
  const visibility = () => { if (document.hidden) interrupt('Mouvement arrêté : onglet masqué.'); };
  canvas.addEventListener('wheel', wheel, { capture: true, passive: false });
  canvas.addEventListener('contextmenu', contextMenu);
  canvas.addEventListener('pointercancel', cancel, true);
  canvas.addEventListener('lostpointercapture', cancel, true);
  host.addEventListener('keydown', key, true);
  host.addEventListener('blur', blur);
  document.addEventListener('visibilitychange', visibility);
  let disposed = false;
  return () => {
    if (disposed) return;
    disposed = true;
    if (gesture) finish(gesture.pointerId);
    scene.onPrePointerObservable.remove(pointer);
    canvas.removeEventListener('wheel', wheel, { capture: true });
    canvas.removeEventListener('contextmenu', contextMenu);
    canvas.removeEventListener('pointercancel', cancel, true);
    canvas.removeEventListener('lostpointercapture', cancel, true);
    host.removeEventListener('keydown', key, true);
    host.removeEventListener('blur', blur);
    document.removeEventListener('visibilitychange', visibility);
  };
}
