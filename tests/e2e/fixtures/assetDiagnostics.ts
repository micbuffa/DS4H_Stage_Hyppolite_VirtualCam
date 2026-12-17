import {EngineStore} from '@babylonjs/core/Engines/engineStore';
import type {SpotLight} from '@babylonjs/core/Lights/spotLight';
const diagnostics={
 lights(){const scene=EngineStore.Instances.flatMap(engine=>engine.scenes).find(value=>value.getMeshByName('vr-navigation-floor'));
  return scene?.lights.map(light=>({name:light.name,type:light.getClassName(),intensity:light.intensity,color:light.diffuse.toHexString().toLowerCase(),range:light.range,angle:(light as SpotLight).angle}));},
};
declare global{interface Window{__assetTest:typeof diagnostics}}
window.__assetTest=diagnostics;
await import('../../../src/decors');
