import type { WebXRInput } from '@babylonjs/core/XR/webXRInput';
import type { WebXRInputSource } from '@babylonjs/core/XR/webXRInputSource';
import type { WebXRAbstractMotionController } from '@babylonjs/core/XR/motionController/webXRAbstractMotionController';

/** Quest A only: touching, holding and releasing must never repeatedly toggle the panel. */
export function bindVRPanelButton(input: Pick<WebXRInput, 'controllers' | 'onControllerAddedObservable' | 'onControllerRemovedObservable'>, toggle: () => void) {
  const bindings = new Map<WebXRInputSource, () => void>();
  const detach = (source: WebXRInputSource) => { bindings.get(source)?.(); bindings.delete(source); };
  const attach = (source: WebXRInputSource) => {
    if (source.inputSource.handedness !== 'right' || bindings.has(source)) return;
    let removeButton = () => {};
    const bind = (motion: WebXRAbstractMotionController) => {
      removeButton();
      const button = motion.getComponent('a-button');
      if (!button) { removeButton = () => {}; return; }
      const observer = button.onButtonStateChangedObservable.add(component => {
        if (component.changes.pressed?.current === true) toggle();
      });
      removeButton = () => { button.onButtonStateChangedObservable.remove(observer); };
    };
    const observer = source.onMotionControllerInitObservable.add(bind);
    if (source.motionController) bind(source.motionController);
    bindings.set(source, () => { removeButton(); source.onMotionControllerInitObservable.remove(observer); });
  };
  input.controllers.forEach(attach);
  const added = input.onControllerAddedObservable.add(attach);
  const removed = input.onControllerRemovedObservable.add(detach);
  return () => {
    input.onControllerAddedObservable.remove(added); input.onControllerRemovedObservable.remove(removed);
    for (const source of bindings.keys()) detach(source);
  };
}
