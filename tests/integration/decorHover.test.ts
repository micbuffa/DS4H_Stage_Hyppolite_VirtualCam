import {it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {TransformNode} from '@babylonjs/core/Meshes/transformNode';
import {CreateBox} from '@babylonjs/core/Meshes/Builders/boxBuilder';
import {createDecorHover} from '../../src/infrastructure/babylon/xr/createDecorHover';
it('prévisualise le survol sans changer la sélection et retire les cadres au départ/suppression',()=>{
 const engine=new NullEngine(),scene=new Scene(engine),hover=createDecorHover();
 const a=new TransformNode('a',scene),b=new TransformNode('b',scene);
 const ma=CreateBox('a-child',{},scene),mb=CreateBox('b-child',{},scene);ma.parent=a;mb.parent=b;ma.metadata={decorId:'a'};mb.metadata={decorId:'b'};
 try{
  hover.sync([{id:'a',root:a},{id:'b',root:b}]);hover.select('a');hover.point(mb);
  expect(ma.showBoundingBox).toBe(true);expect(mb.showBoundingBox).toBe(true);
  hover.clear();expect(ma.showBoundingBox).toBe(true);expect(mb.showBoundingBox).toBe(false);
  hover.select(undefined);hover.point(mb);hover.sync([{id:'a',root:a}]);expect(ma.showBoundingBox).toBe(false);expect(mb.showBoundingBox).toBe(false);
  hover.dispose();hover.dispose();
 }finally{scene.dispose();engine.dispose();}
});
