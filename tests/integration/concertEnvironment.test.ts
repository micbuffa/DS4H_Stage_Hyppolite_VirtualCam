import {describe,it,expect} from 'vitest';
import {NullEngine} from '@babylonjs/core/Engines/nullEngine';
import {Scene} from '@babylonjs/core/scene';
import {createConcertEnvironment} from '../../packages/stage-kit/src/infrastructure/babylon/environment/createConcertEnvironment';
import {defaultEnvironment} from '../../packages/stage-kit/src/domain/decors/environmentDefinition';
import {ownedMaterials} from '../helpers/sceneMaterials';
describe('environnement de concert',()=>{
  it('assure une lumière de remplissage dans les trois modes et se libère entièrement',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),original=scene.clearColor.clone();
    const environment=createConcertEnvironment(scene);
    for(const mode of ['day','sunset','night'] as const){
      environment.update({...defaultEnvironment,mode,ground:'garden'});
      expect(environment.ambient.intensity).toBeGreaterThan(.8);
      expect(environment.sunlight.intensity).toBeGreaterThan(.3);
      expect(scene.getMeshByName('concert-terrain')).not.toBeNull();
    }
    environment.dispose();environment.dispose();
    expect(scene.meshes).toHaveLength(0);expect(scene.lights).toHaveLength(0);expect(ownedMaterials(scene)).toHaveLength(0);
    expect(scene.clearColor.equals(original)).toBe(true);scene.dispose();engine.dispose();
  });
  it('ne multiplie pas le terrain lors d’un changement de luminosité',()=>{
    const engine=new NullEngine(),scene=new Scene(engine),environment=createConcertEnvironment(scene);
    const count=scene.meshes.length;
    environment.update({...defaultEnvironment,brightness:1.6});expect(scene.meshes).toHaveLength(count);
    environment.update({...defaultEnvironment,ground:'none'});expect(scene.getMeshByName('concert-terrain')).toBeNull();
    environment.dispose();scene.dispose();engine.dispose();
  });
});
