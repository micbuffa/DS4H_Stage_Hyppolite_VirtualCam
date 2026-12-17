import type {DecorObject} from '../domain/decors/decorDocument';
import {lightSettings} from '../../packages/stage-kit/src/domain/decors/lightDefinition';
import type {LightType} from '../../packages/stage-kit/src/domain/decors/lightDefinition';

/** Live previews commit once when a slider/color gesture ends, so undo restores the prior setting. */
export function attachLightControls(host:HTMLElement,selected:()=>DecorObject|undefined,
 change:(patch:Partial<DecorObject>,record?:boolean)=>void,signal:AbortSignal){
 const field=<T extends HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!;
 const update=(patch:Partial<ReturnType<typeof lightSettings>>,record=true)=>{
  const object=selected();if(object?.kind==='lamp')change({light:{...lightSettings(object.light),...patch}},record);
 };
 field<HTMLSelectElement>('light-type').addEventListener('change',()=>update({type:field<HTMLSelectElement>('light-type').value as LightType}),{signal});
 for(const [id,key]of [['light-range','range'],['light-angle','angle'],['light-exponent','exponent']] as const){
  for(const event of ['input','change'])field<HTMLInputElement>(id).addEventListener(event,()=>update({[key]:Number(field<HTMLInputElement>(id).value)},event==='change'),{signal});
 }
 for(const event of ['input','change']){
  field<HTMLInputElement>('intensity').addEventListener(event,()=>change({intensity:Number(field<HTMLInputElement>('intensity').value)},event==='change'),{signal});
  field<HTMLInputElement>('light-size').addEventListener(event,()=>{const size=Number(field<HTMLInputElement>('light-size').value);change({scale:[size,size,size]},event==='change');},{signal});
  field<HTMLInputElement>('light-ground-color').addEventListener(event,()=>update({groundColor:field<HTMLInputElement>('light-ground-color').value},event==='change'),{signal});
 }
 field<HTMLInputElement>('beam').addEventListener('change',()=>change({beam:field<HTMLInputElement>('beam').checked}),{signal});
 return {
  render(object?:DecorObject){
   field('light-controls').hidden=object?.kind!=='lamp';
   if(object?.kind!=='lamp')return;
   const settings=lightSettings(object.light);
   field<HTMLSelectElement>('light-type').value=settings.type;
   field<HTMLInputElement>('intensity').value=String(object.intensity);field('intensity-value').textContent=object.intensity.toFixed(1);
   field<HTMLInputElement>('light-size').value=String(object.scale[0]);field('light-size-value').textContent='× '+object.scale[0].toFixed(1);
   for(const [id,key,unit]of [['light-range','range',' m'],['light-angle','angle','°'],['light-exponent','exponent','']] as const){
    field<HTMLInputElement>(id).value=String(settings[key]);field(id+'-value').textContent=settings[key]+unit;
   }
   field<HTMLInputElement>('light-ground-color').value=settings.groundColor;
   field<HTMLInputElement>('beam').checked=object.beam;
   field('light-range-control').hidden=!['spot','point'].includes(settings.type);
   field('light-angle-control').hidden=settings.type!=='spot';field('light-exponent-control').hidden=settings.type!=='spot';
   field('light-beam-control').hidden=settings.type!=='spot';field('light-ground-control').hidden=settings.type!=='hemispheric';
  },
 };
}
