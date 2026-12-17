import type {StageAsset} from '../../../packages/stage-kit/src/stageAsset';
import {videoChannel} from '../../../packages/stage-kit/src/domain/decors/videoChannel';
import {defaultScreenIds as screenIds} from '../direction/screenRouting';
import type {RoutingTable} from '../direction/screenRouting';
/** Physical screens and programme outputs are distinct: any number of surfaces may share a feed. */
export function physicalScreens(source:StageAsset|undefined,routes:RoutingTable){
 if(!source)return screenIds.map(channel=>({id:'logical-'+channel,label:'Écran '+channel,kind:'Plat',channel,camera:routes[channel],editable:false}));
 return source.content.objects.filter(object=>['screen','cylinder_screen'].includes(object.kind)).map((object,index)=>{
  const channel=videoChannel(object,index);
  return {id:object.id,label:'Écran '+(index+1),kind:object.kind==='cylinder_screen'?'Cylindrique':'Plat',channel,camera:channel===0?null:routes[channel],editable:true};
 });
}
