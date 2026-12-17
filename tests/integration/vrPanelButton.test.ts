import { describe, expect, it, vi } from 'vitest';
import { Observable } from '@babylonjs/core/Misc/observable';
import { WebXRControllerComponent } from '@babylonjs/core/XR/motionController/webXRControllerComponent';
import type { WebXRAbstractMotionController } from '@babylonjs/core/XR/motionController/webXRAbstractMotionController';
import type { WebXRInputSource } from '@babylonjs/core/XR/webXRInputSource';
import { bindVRPanelButton } from '../../src/infrastructure/babylon/xr/bindVRPanelButton';

function fixture(ready=true, handedness: XRHandedness='right', available=true) {
  const button=new WebXRControllerComponent('a-button','button',0);
  const motion={getComponent:(id:string)=>id==='a-button'&&available?button:undefined} as WebXRAbstractMotionController;
  const source={inputSource:{handedness},motionController:ready?motion:undefined,
    onMotionControllerInitObservable:new Observable<WebXRAbstractMotionController>()} as WebXRInputSource;
  const input={controllers:[source],onControllerAddedObservable:new Observable<WebXRInputSource>(),onControllerRemovedObservable:new Observable<WebXRInputSource>()};
  const toggle=vi.fn(),dispose=bindVRPanelButton(input,toggle);
  const update=(pressed:boolean,touched=pressed,value=pressed?1:0)=>button.update({buttons:[{pressed,touched,value}],axes:[]});
  return {button,motion,source,input,toggle,dispose,update};
}
describe('bouton A du panneau provisoire',()=>{
  it('réagit à chaque appui, sans basculer au toucher, au maintien ou au relâchement',()=>{
    const f=fixture();
    f.update(false,true,.1);expect(f.toggle).not.toHaveBeenCalled();
    f.update(true);f.update(true);f.update(false);expect(f.toggle).toHaveBeenCalledTimes(1);
    f.update(true);expect(f.toggle).toHaveBeenCalledTimes(2);f.dispose();
  });
  it('attend un profil chargé tardivement et ne double pas les abonnements',()=>{
    const f=fixture(false);
    f.update(true);expect(f.toggle).not.toHaveBeenCalled();f.update(false);
    f.source.onMotionControllerInitObservable.notifyObservers(f.motion);
    f.input.onControllerAddedObservable.notifyObservers(f.source);
    f.source.onMotionControllerInitObservable.notifyObservers(f.motion);
    f.update(true);expect(f.toggle).toHaveBeenCalledTimes(1);f.dispose();
  });
  it.each([['left',true],['right',false]] as const)('ignore une main %s ou un profil sans A', (hand,available)=>{
    const f=fixture(true,hand,available);f.update(true);expect(f.toggle).not.toHaveBeenCalled();f.dispose();
  });
  it('retire les observateurs à la déconnexion et à la destruction',()=>{
    const f=fixture();f.input.onControllerRemovedObservable.notifyObservers(f.source);
    f.update(true);expect(f.toggle).not.toHaveBeenCalled();f.update(false);
    f.input.onControllerAddedObservable.notifyObservers(f.source);f.update(true);expect(f.toggle).toHaveBeenCalledTimes(1);
    f.dispose();f.dispose();f.update(false);f.update(true);expect(f.toggle).toHaveBeenCalledTimes(1);
    expect(f.button.onButtonStateChangedObservable.hasObservers()).toBe(false);
    expect(f.source.onMotionControllerInitObservable.hasObservers()).toBe(false);
    expect(f.input.onControllerAddedObservable.hasObservers()).toBe(false);
  });
});
