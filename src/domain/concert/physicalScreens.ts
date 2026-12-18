import type {StageAsset} from '../../../packages/stage-kit/src/stageAsset';
import {defaultScreenIds as screenIds} from '../direction/screenRouting';
import type {RoutingTable} from '../direction/screenRouting';
import {decorScreenSlots, isDecorScreen} from './decorScreens';
/**
 * Screens listed under « Écrans du décor ». Without a decor: the three demonstration screens. With a decor
 * (17 December 2026, « tous indépendants »): video screen n of the decor is panel screen n, with its own route;
 * `channel` is that panel screen, 0 for a colour/texture screen.
 */
export function physicalScreens(source:StageAsset|undefined,routes:RoutingTable){
 if(!source)return screenIds.map(channel=>({id:'logical-'+channel,label:'Écran '+channel,kind:'Plat',channel,camera:routes[channel]??null,editable:false}));
 const screens=source.content.objects.filter(isDecorScreen),slots=decorScreenSlots(screens);
 return screens.map((object,index)=>{
  const channel=slots[index];
  return {id:object.id,label:channel?'Écran '+channel:'Écran décoratif',kind:object.kind==='cylinder_screen'?'Cylindrique':'Plat',channel,camera:channel===0?null:routes[channel]??null,editable:true};
 });
}
