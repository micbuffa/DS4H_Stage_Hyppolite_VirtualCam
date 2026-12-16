import type { Scene } from '@babylonjs/core/scene';
import { CreatePlane } from '@babylonjs/core/Meshes/Builders/planeBuilder';
import { AdvancedDynamicTexture } from '@babylonjs/gui/2D/advancedDynamicTexture';
import { StackPanel } from '@babylonjs/gui/2D/controls/stackPanel';
import { TextBlock } from '@babylonjs/gui/2D/controls/textBlock';
import { Button } from '@babylonjs/gui/2D/controls/button';

/** Spatial controls, since the HTML editor is outside the immersive view. */
export function createVRPanel(scene: Scene, quit: () => void, options:{title?:string;returnLabel?:string;editable?:boolean}={}) {
  const mesh = CreatePlane('vr-atelier-controls', { width: 1.65, height: .85 }, scene);
  mesh.metadata = { vrUI: true };
  const texture = AdvancedDynamicTexture.CreateForMesh(mesh, 1024, 512);
  const stack = new StackPanel(); stack.background = '#152235'; texture.addControl(stack);
  const title = new TextBlock('vr-title', options.title??'ATELIER AYA'); title.height = '76px'; title.fontSize = 42; title.color = '#ddf7c5'; stack.addControl(title);
  const instructions = options.editable?'Gâchette : saisir · Relâcher : poser\nJoystick même main : distance\nGrip maintenu : tourner en Y\nAutre main : téléportation · A : fermer':'Joystick avant : viser puis relâcher\nGâchette : identifier · A : fermer\nAjouter / supprimer : retour à l’atelier';
  const help = new TextBlock('vr-help', instructions);
  help.height = options.editable?'140px':'115px'; help.fontSize = 30; help.color = '#ffffff'; stack.addControl(help);
  const idle=options.editable?'Décors manipulables · ajout sur ordinateur':'Mode visite · édition sur ordinateur';
  const selected = new TextBlock('vr-selection', idle);
  selected.height = '85px'; selected.fontSize = 30; selected.color = '#c9daed'; stack.addControl(selected);
  const button = Button.CreateSimpleButton('vr-return', options.returnLabel??'Retour à l’atelier');
  button.width = .87; button.height = '100px'; button.fontSize = 36; button.color = '#14301e'; button.background = '#d4f4b3';
  button.onPointerClickObservable.add(quit); stack.addControl(button); mesh.setEnabled(false);
  return {
    mesh,
    select(name?: string) { selected.text = name ? 'Objet : ' + name : idle; },
    navigation(valid?: boolean) {
      help.text = valid === undefined ? instructions : valid
        ? 'Destination libre · relâchez le joystick\nSol, marches et plateau accessibles'
        : 'Destination occupée · visez ailleurs\nRouge : déplacement impossible';
    },
    dispose() { texture.dispose(); mesh.material?.dispose(); mesh.dispose(); },
  };
}
