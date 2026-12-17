import { describe, expect, it, vi } from 'vitest';
import { NullEngine } from '@babylonjs/core/Engines/nullEngine';
import { Scene } from '@babylonjs/core/scene';
import { Ray } from '@babylonjs/core/Culling/ray';
import { Vector3 } from '@babylonjs/core/Maths/math.vector';
import { FreeCamera } from '@babylonjs/core/Cameras/freeCamera';
import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import { createNavigationWorld } from '../../src/infrastructure/babylon/xr/createNavigationWorld';
import { createStage } from '../../packages/stage-kit/src/infrastructure/babylon/models/stage/createStage';
import { createDecorObject } from '../../packages/stage-kit/src/infrastructure/babylon/models/decors/createDecorObject';
import { mergeStaticDecor } from '../../packages/stage-kit/src/infrastructure/babylon/models/decors/mergeStaticDecor';
import { newObject } from '../../src/domain/decors/decorDocument';
import { getStageLayout, stagePresets } from '../../packages/stage-kit/src/domain/decors/stagePresets';
import type { StagePreset } from '../../packages/stage-kit/src/domain/decors/stagePresets';
import { createBand } from '../../packages/stage-kit/src/infrastructure/babylon/models/musicians/createBand';
import { createDecorAudience } from '../../packages/stage-kit/src/infrastructure/babylon/models/audience/createDecorAudience';
import { createAudiencePositions, defaultAudience } from '../../packages/stage-kit/src/domain/decors/audienceDefinition';
import { worldAnchor } from '../../packages/stage-kit/src/domain/concert/bandLayout';

function fixture() {
  const engine = new NullEngine(), scene = new Scene(engine), world = createNavigationWorld(scene);
  const pick = (x: number, z: number) => scene.pickWithRay(new Ray(new Vector3(x, 8, z), Vector3.Down(), 10), mesh => world.floors.includes(mesh));
  return { scene, world, pick, dispose() { world.dispose(); scene.dispose(); engine.dispose(); } };
}
describe('surfaces et collisions du concert en VR', () => {
  it('refuse les musiciens, la batterie et les amplis après optimisation, puis libère leurs places',()=>{
    const f=fixture();
    try {
      const layout=getStageLayout('festival'),band=createBand(f.scene,layout);
      mergeStaticDecor(band.root);f.world.sync([band.root]);
      for(const musician of band.musicians){
        const [x,y,z]=musician.definition.position;
        expect(f.world.canLand(new Vector3(x,y+.004,z),1,1.65)).toBe(false);
      }
      const amp=worldAnchor(band.musicians[1].definition,[-.6,0,1.4]);
      expect(f.world.canLand(Vector3.FromArray(amp),1,1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(2,layout.height+.004,6.2),1,1.65)).toBe(true);
      band.dispose();f.world.sync([]);
      expect(f.world.canLand(new Vector3(0,layout.height+.004,6.2),1,1.65)).toBe(true);
    } finally {f.dispose();}
  });
  it.each(['rows','semicircle','scattered'] as const)('évite le public %s sans condamner les espaces libres',layout=>{
    const f=fixture();
    try {
      const definition={...defaultAudience,layout,count:1},audience=createDecorAudience(f.scene,definition);
      f.world.sync([audience.root]);
      const person=createAudiencePositions(definition)[0];
      expect(f.world.canLand(new Vector3(person.x,0,person.z),1,1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(person.x+1,0,person.z),1,1.65)).toBe(true);
      audience.dispose();f.world.sync([]);
      expect(f.world.canLand(new Vector3(person.x,0,person.z),1,1.65)).toBe(true);
    } finally {f.dispose();}
  });
  it('interdit le centre et le bord d’un écran cylindrique, même tourné et redimensionné',()=>{
    const f=fixture();
    try {
      const o=newObject('cylinder_screen','cylinder');o.position=[0,2,0];
      const screen=createDecorObject(f.scene,o);f.world.sync([screen.root]);
      expect(f.world.canLand(new Vector3(0,0,0),1,1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(2.9,0,0),1,1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(3.4,0,0),1,1.65)).toBe(true);
      o.position=[4,2,-4];o.rotation=[0,Math.PI/2,0];o.scale=[.5,1,1.5];
      screen.update(o);f.world.sync([screen.root]);
      expect(f.world.canLand(new Vector3(4,0,-4),1,1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(4,0,-1),1,1.65)).toBe(true);
      expect(screen.root.getChildMeshes().filter(mesh=>mesh.metadata?.xrNavigationHelper).every(mesh=>!mesh.isPickable&&mesh.visibility===0)).toBe(true);
    } finally {f.dispose();}
  });
  it('ne traite pas les joints décoratifs du plateau comme un obstacle à son propre sol', () => {
    const f=fixture();
    try {
      const stage=createStage(f.scene,getStageLayout('festival'));mergeStaticDecor(stage.root);f.world.sync([stage.root]);
      const blockers=new Set<AbstractMesh>();
      f.world.bind({addFloorMesh(){},removeFloorMesh(){},addBlockerMesh(mesh){blockers.add(mesh);},removeBlockerMesh(mesh){blockers.delete(mesh);}});
      const pick=f.scene.pickWithRay(new Ray(new Vector3(0,5,5.5),Vector3.Down(),8),mesh=>f.world.floors.includes(mesh)||blockers.has(mesh));
      expect(f.world.floors).toContain(pick?.pickedMesh);
      expect(pick?.pickedPoint?.y).toBeCloseTo(1.504,3);
    } finally {f.dispose();}
  });
  it('active les collisions BabylonJS pour un mouvement virtuel contre un écran solide', () => {
    const f = fixture();
    try {
      const object = newObject('screen','wall'); object.position = [0,1.5,3];
      const wall = createDecorObject(f.scene,object); f.world.sync([wall.root]);
      const camera = new FreeCamera('walker',new Vector3(0,1.65,0),f.scene);
      camera.checkCollisions=true;camera.ellipsoid.set(.18,.8,.18);camera.inertia=0;
      camera.cameraDirection.set(0,0,10);f.scene.render();
      expect(camera.position.z).toBeGreaterThan(0);expect(camera.position.z).toBeLessThan(2.7);
    } finally { f.dispose(); }
  });
  it.each(Object.keys(stagePresets) as StagePreset[])('atteint les marches et le plateau du modèle %s après optimisation', preset => {
    const f = fixture();
    try {
      const layout = getStageLayout(preset), stage = createStage(f.scene, layout);
      mergeStaticDecor(stage.root); f.world.sync([stage.root]);
      expect(f.pick(0, layout.centerZ)?.pickedPoint?.y).toBeCloseTo(layout.height, 2);
      const sculpted = !['festival', 'compact', 'runway'].includes(preset);
      const x = 0;
      for (let i = 0; i < 4; i++) {
        const frontZ = preset === 'runway' ? -20 : layout.centerZ - layout.depth / 2;
        const z = frontZ - (sculpted ? 2 : 1.75) + i * (sculpted ? .6 : .5);
        const hit = f.pick(x, z);
        expect(hit?.pickedPoint?.y).toBeCloseTo(layout.height * (i + 1) / 4, 2);
        expect(f.world.canLand(hit!.pickedPoint!, hit!.getNormal(true)!.y, 1.65)).toBe(true);
      }
      expect(f.world.canLand(new Vector3(0, 0, layout.centerZ), 1, 1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(0, layout.height + .004, layout.centerZ), 1, 1.65)).toBe(true);
    } finally { f.dispose(); }
  });
  it('conserve la silhouette circulaire et ne transforme pas son rectangle englobant en sol', () => {
    const f = fixture();
    try {
      const stage = createStage(f.scene, getStageLayout('arena')); f.world.sync([stage.root]);
      expect(f.pick(9, 1)?.pickedPoint?.y).toBeCloseTo(0);
      expect(f.pick(0, 10)?.pickedPoint?.y).toBeCloseTo(1.5, 2);
    } finally { f.dispose(); }
  });
  it('suit un escalier déplacé, tourné et redimensionné, puis retire ses destinations à la suppression', () => {
    const f = fixture();
    try {
      const o = newObject('stairs', 'steps'); o.position = [3, 0, -5];
      const stairs = createDecorObject(f.scene, o); f.world.sync([stairs.root]);
      expect(f.pick(3, -5)?.pickedPoint?.y).toBeCloseTo(.375, 2);
      o.position = [-4, 0, -8]; o.rotation = [0, Math.PI / 2, 0]; o.scale = [1.5, 2, 1];
      stairs.update(o); f.world.sync([stairs.root]);
      expect(f.pick(-4, -8)?.pickedPoint?.y).toBeCloseTo(.758, 3);
      expect(f.pick(3, -5)?.pickedPoint?.y).toBeCloseTo(0);
      const target = { addFloorMesh: vi.fn(), removeFloorMesh: vi.fn(), addBlockerMesh: vi.fn(), removeBlockerMesh: vi.fn() };
      f.world.bind(target); expect(target.addFloorMesh).toHaveBeenCalledTimes(5);
      stairs.dispose(); f.world.sync([]);
      expect(f.world.floors).toHaveLength(1); expect(target.removeFloorMesh).toHaveBeenCalledTimes(4);
      expect(f.pick(-4, -8)?.pickedPoint?.y).toBeCloseTo(0);
    } finally { f.dispose(); }
  });
  it('bloque une arrivée au milieu d’une enceinte et libère tous ses maillages auxiliaires', () => {
    const f = fixture();
    try {
      const o = newObject('speaker', 'speaker'); o.position = [0, 0, 0];
      const speaker = createDecorObject(f.scene, o); f.world.sync([speaker.root]);
      expect(f.world.canLand(new Vector3(0, 0, 0), 1, 1.65)).toBe(false);
      expect(f.world.canLand(new Vector3(0, 0, -2), 1, 1.65)).toBe(true);
      const before = f.scene.meshes.length; f.world.dispose(); f.world.dispose();
      expect(f.scene.meshes.length).toBe(before - 1);
      expect(speaker.root.getChildMeshes().every(mesh => !mesh.checkCollisions)).toBe(true);
    } finally { f.dispose(); }
  });
});
