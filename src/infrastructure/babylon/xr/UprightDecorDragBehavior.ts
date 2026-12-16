import {SixDofDragBehavior} from '@babylonjs/core/Behaviors/Meshes/sixDofDragBehavior';
import {Quaternion,Vector3} from '@babylonjs/core/Maths/math.vector';

/** Extend native dragging targets; retain Babylon's pointer tracking and locomotion. */
export class UprightDecorDragBehavior extends SixDofDragBehavior {
 protected override _targetDrag(position:Vector3){
  // Babylon's near-drag path rotates regardless of rotateWithMotionController.
  // Keep native position tracking while orientation is controlled explicitly by grip.
  super._targetDrag(position,Quaternion.Identity());
 }
 shiftTarget(delta:Vector3){this._startingPosition.addInPlace(delta);this._targetPosition.addInPlace(delta);}
 turn(delta:number){
  this._targetOrientation.copyFrom(Quaternion.RotationAxis(Vector3.Up(),delta).multiply(this._targetOrientation));
  this._startingOrientation.copyFrom(this._targetOrientation);
 }
}
