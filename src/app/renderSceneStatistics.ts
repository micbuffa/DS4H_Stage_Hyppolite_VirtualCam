import type {SceneStatistics} from '../domain/decors/sceneStatistics';
const number=new Intl.NumberFormat('fr-FR');
export function renderSceneStatistics(host:HTMLElement,value:SceneStatistics){
 for(const [key,count]of Object.entries(value)){
  const output=host.querySelector<HTMLElement>('[data-scene-stat="'+key+'"]');if(!output)continue;
  output.dataset.value=String(count);
  const text=key==='dataBytes'?(count/1000).toFixed(1)+' ko':number.format(count);
  if(output.textContent!==text)output.textContent=text;
 }
}
