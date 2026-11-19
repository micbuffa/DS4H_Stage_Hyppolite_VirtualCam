import { describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { PointerEventTypes, PointerInfoPre } from '@babylonjs/core/Events/pointerEvents';
import type { PickingInfo } from '@babylonjs/core/Collisions/pickingInfo';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import type { Observer } from '@babylonjs/core/Misc/observable';
import { createObserver } from '../../src/infrastructure/babylon/cameras/createObserver';
import { attachProjectionControls, projectionSensitivity } from '../../src/infrastructure/babylon/interaction/attachProjectionControls';

function fixture() {
  const engine = new NullEngine(); const scene = new Scene(engine);
  const observer = createObserver(scene);
  const surface = CreatePlane('projection-preview-surface', {}, scene);
  const host = new EventTarget();
  const document = Object.assign(new EventTarget(), { defaultView: host, hidden: false });
  const captured = new Set<number>();
  const canvas = Object.assign(new EventTarget(), {
    ownerDocument: document, clientHeight: 720, focus: vi.fn(),
    setPointerCapture: (id: number) => captured.add(id), releasePointerCapture: (id: number) => captured.delete(id), hasPointerCapture: (id: number) => captured.has(id),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: engine.getRenderWidth(), height: engine.getRenderHeight() }),
  });
  let onPreview = true;
  vi.spyOn(scene, 'pick').mockImplementation(() => ({ pickedMesh: onPreview ? surface : null }) as unknown as PickingInfo);
  const actions = { beginGesture: vi.fn(), endGesture: vi.fn(), cancelGesture: vi.fn(), interrupt: vi.fn(), nudge: vi.fn(), snapshot: () => ({ gesture: false }) };
  // A later observer stands for panel picking and the observer camera: it must see the skip flag.
  const downstream = vi.fn();
  const later: Observer<PointerInfoPre> = scene.onPrePointerObservable.add((info) => { if (!info.skipOnPointerObservable) downstream(info.type); })!;
  const detach = attachProjectionControls(canvas as unknown as HTMLCanvasElement, observer, surface, actions);
  const send = (type: number, event: Partial<PointerEvent | WheelEvent>, x = 400, y = 300) => {
    const info = new PointerInfoPre(type, { pointerId: 1, button: 0, ...event } as PointerEvent, x, y);
    scene.onPrePointerObservable.notifyObservers(info, type);
    return info;
  };
  return {
    scene, canvas, host, document, surface, actions, downstream, captured, send, detach, setOnPreview: (value: boolean) => { onPreview = value; },
    dispose: () => { detach(); scene.onPrePointerObservable.remove(later); scene.dispose(); engine.dispose(); },
  };
}

describe('projection preview gestures', () => {
  it('orbits with a left drag and consumes it before the panel and observer', () => {
    const f = fixture();
    try {
      expect(f.send(PointerEventTypes.POINTERDOWN, { button: 0 }).skipOnPointerObservable).toBe(true);
      expect(f.actions.beginGesture).toHaveBeenCalledOnce();
      expect(f.captured.has(1)).toBe(true);
      f.send(PointerEventTypes.POINTERMOVE, {}, 440, 280);
      expect(f.actions.nudge).toHaveBeenLastCalledWith({ azimuth: 40 * projectionSensitivity.orbitDegreesPerPixel, elevation: 20 * projectionSensitivity.elevationDegreesPerPixel });
      f.send(PointerEventTypes.POINTERUP, {}, 440, 280);
      expect(f.actions.endGesture).toHaveBeenCalledOnce();
      expect(f.captured.size).toBe(0);
      expect(f.downstream).not.toHaveBeenCalled();
    } finally { f.dispose(); }
  });

  it('moves the target with a right drag and blocks the context menu over the preview', () => {
    const f = fixture();
    try {
      f.send(PointerEventTypes.POINTERDOWN, { button: 2 });
      f.send(PointerEventTypes.POINTERMOVE, { button: 2 }, 410, 290);
      expect(f.actions.nudge).toHaveBeenLastCalledWith({ right: -10 * projectionSensitivity.targetMetersPerPixel, forward: -10 * projectionSensitivity.targetMetersPerPixel });
      const menu = new Event('contextmenu', { cancelable: true }) as MouseEvent;
      Object.assign(menu, { clientX: 400, clientY: 300 });
      f.canvas.dispatchEvent(menu);
      expect(menu.defaultPrevented).toBe(true);
    } finally { f.dispose(); }
  });

  it('ignores pointers outside the preview, other buttons and concurrent pointers', () => {
    const f = fixture();
    try {
      f.setOnPreview(false);
      expect(f.send(PointerEventTypes.POINTERDOWN, { button: 0 }).skipOnPointerObservable).toBe(false);
      f.setOnPreview(true);
      expect(f.send(PointerEventTypes.POINTERDOWN, { button: 1 }).skipOnPointerObservable).toBe(false);
      expect(f.actions.beginGesture).not.toHaveBeenCalled();
      f.send(PointerEventTypes.POINTERDOWN, { button: 0, pointerId: 1 });
      expect(f.send(PointerEventTypes.POINTERDOWN, { button: 0, pointerId: 2 }).skipOnPointerObservable).toBe(false);
      expect(f.actions.beginGesture).toHaveBeenCalledOnce();
      expect(f.downstream).toHaveBeenCalledTimes(3);
    } finally { f.dispose(); }
  });

  it('zooms with the wheel only over the preview, and prevents page scrolling there', () => {
    const f = fixture();
    try {
      const wheel = (deltaY: number, deltaMode = 0) => {
        const event = Object.assign(new Event('wheel', { cancelable: true }), { clientX: 400, clientY: 300, deltaY, deltaMode }) as WheelEvent;
        f.canvas.dispatchEvent(event);
        return { event, info: f.send(PointerEventTypes.POINTERWHEEL, { deltaY, deltaMode } as Partial<WheelEvent>) };
      };
      const down = wheel(-100);
      expect(down.event.defaultPrevented).toBe(true);
      expect(down.info.skipOnPointerObservable).toBe(true);
      expect(f.actions.nudge).toHaveBeenLastCalledWith({ fov: -100 * projectionSensitivity.zoomDegreesPerWheelPixel });
      wheel(3, 1);
      expect(f.actions.nudge).toHaveBeenLastCalledWith({ fov: 48 * projectionSensitivity.zoomDegreesPerWheelPixel });
      f.setOnPreview(false);
      const outside = wheel(100);
      expect(outside.event.defaultPrevented).toBe(false);
      expect(outside.info.skipOnPointerObservable).toBe(false);
      expect(f.actions.nudge).toHaveBeenCalledTimes(2);
    } finally { f.dispose(); }
  });

  it('cancels with Escape only during a gesture, without leaking the key to the editor', () => {
    const f = fixture();
    try {
      const editor = vi.fn(); f.host.addEventListener('keydown', editor);
      const escape = () => { const event = Object.assign(new Event('keydown', { cancelable: true }), { key: 'Escape' }); f.host.dispatchEvent(event); return event; };
      escape();
      expect(f.actions.cancelGesture).not.toHaveBeenCalled();
      expect(editor).toHaveBeenCalledOnce();
      f.send(PointerEventTypes.POINTERDOWN, { button: 0 });
      const during = escape();
      expect(during.defaultPrevented).toBe(true);
      expect(f.actions.cancelGesture).toHaveBeenCalledOnce();
      expect(editor).toHaveBeenCalledOnce();
      expect(f.captured.size).toBe(0);
      // After Escape, further moves of that pointer no longer drive the camera.
      f.send(PointerEventTypes.POINTERMOVE, {}, 500, 300);
      expect(f.actions.nudge).not.toHaveBeenCalled();
    } finally { f.dispose(); }
  });

  it.each([
    ['blur', 'Mouvement arrêté : perte du focus.'],
    ['pointercancel', 'Mouvement arrêté : geste interrompu.'],
    ['hidden', 'Mouvement arrêté : onglet masqué.'],
  ])('stops input and inertia immediately on %s', (kind, reason) => {
    const f = fixture();
    try {
      f.send(PointerEventTypes.POINTERDOWN, { button: 0 });
      if (kind === 'blur') f.host.dispatchEvent(new Event('blur'));
      if (kind === 'pointercancel') f.canvas.dispatchEvent(Object.assign(new Event('pointercancel'), { pointerId: 1 }));
      if (kind === 'hidden') { f.document.hidden = true; f.document.dispatchEvent(new Event('visibilitychange')); }
      expect(f.actions.interrupt).toHaveBeenCalledWith(reason);
      expect(f.captured.size).toBe(0);
      f.send(PointerEventTypes.POINTERMOVE, {}, 500, 300);
      expect(f.actions.nudge).not.toHaveBeenCalled();
    } finally { f.dispose(); }
  });

  it('detaches every listener once', () => {
    const f = fixture();
    try {
      f.send(PointerEventTypes.POINTERDOWN, { button: 0 });
      f.detach(); f.detach();
      expect(f.scene.onPrePointerObservable.observers.filter((o) => !o._willBeUnregistered)).toHaveLength(1);
      expect(f.captured.size).toBe(0);
      f.host.dispatchEvent(new Event('blur'));
      expect(f.actions.interrupt).not.toHaveBeenCalled();
      expect(f.send(PointerEventTypes.POINTERDOWN, { button: 0 }).skipOnPointerObservable).toBe(false);
    } finally { f.dispose(); }
  });
});
