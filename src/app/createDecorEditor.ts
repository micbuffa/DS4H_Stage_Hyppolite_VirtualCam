import { createHistory } from '../domain/decors/history';
import { catalog, createPreset, duplicateObject, newObject, serializeDocument, validateDocument,decorLabel } from '../domain/decors/decorDocument';
import type { DecorDocument, DecorKind, DecorObject } from '../domain/decors/decorDocument';
import type { DecorTool } from '../application/ports/decorRenderer';
import { createDecorRuntime } from '../infrastructure/babylon/engine/createDecorRuntime';
import { attachDecorExtensions } from './attachDecorExtensions';
import { attachVRControls } from './attachVRControls';
import { attachConcertEditorBridge } from './attachConcertEditorBridge';
import {attachLightControls} from './attachLightControls';
import {renderSceneStatistics} from './renderSceneStatistics';

export function createDecorEditor(canvas: HTMLCanvasElement, host: HTMLElement) {
  let document=createPreset('festival'), selected:string|undefined, tool:DecorTool='move';
  const history=createHistory(document);
  const abort=new AbortController();
  const find=<T extends HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!;
  let notifyError: (message:string)=>void=()=>{};
  const message=(text:string,error=false)=>{const el=find('decor-status');el.textContent=text;el.dataset.state=error?'error':'ready';if(error)notifyError(text);};
  const protect=(fn:()=>void)=>{try{fn();}catch(e){runtime.sync(document);render();message(e instanceof Error?e.message:'Erreur inattendue.',true);}};
  const update=(next:DecorDocument,text?:string,record=true)=>{
    const valid=validateDocument(next);if(record)history.record(valid);
    document=valid;if(selected&&!document.objects.some(o=>o.id===selected))selected=undefined;runtime.sync(document);render();
    if(text)message(text);
  };
  const change=(patch:Partial<DecorObject>,record=true)=>{
    const next=structuredClone(document),obj=next.objects.find(o=>o.id===selected);
    if(!obj)throw new Error('Sélectionnez un décor.');
    Object.assign(obj,patch);update(next,undefined,record);
  };
  const lights=attachLightControls(host,()=>document.objects.find(o=>o.id===selected),change,abort.signal);
  const choose=(id:string|undefined)=>{selected=id;render();};
  function render() {
    find<HTMLButtonElement>('undo').disabled=!history.canUndo;find<HTMLButtonElement>('redo').disabled=!history.canRedo;
    const list=find<HTMLSelectElement>('objects');
    list.replaceChildren(...document.objects.map((o,i)=>new Option((i+1)+'. '+decorLabel(o),o.id)));
    list.value=selected??''; list.selectedIndex=selected?list.selectedIndex:-1;
    find('count').textContent=document.objects.length+' décors';
    find<HTMLSelectElement>('preset').value=document.preset;find<HTMLSelectElement>('floor').value=document.floor;
    const obj=document.objects.find(o=>o.id===selected);
    find('selection-name').textContent=obj?decorLabel(obj):'Aucun décor sélectionné';
    find<HTMLFieldSetElement>('properties').disabled=!obj;
    for(const [key,values]of Object.entries({position:obj?.position,rotation:obj?.rotation,scale:obj?.scale})) {
      for(let i=0;i<3;i++)find<HTMLInputElement>(key+i).value=String(Number(((values?.[i]??(key==='scale'?1:0))*(key==='rotation'?180/Math.PI:1)).toFixed(2)));
    }
    find<HTMLInputElement>('color').value=obj?.color??'#865bff';
    lights.render(obj);
    find('video-channel-controls').hidden=!obj||!['screen','cylinder_screen'].includes(obj.kind);
    // Since 17 December 2026 every video screen has its own key on the panel: 1, 2 or 3 all mean « vidéo ».
    find<HTMLSelectElement>('video-channel').value=obj?.videoChannel===undefined?'auto':obj.videoChannel===0?'0':'1';
    find<HTMLButtonElement>('duplicate').disabled=!obj;find<HTMLButtonElement>('delete').disabled=!obj;
    host.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.tool===tool)));
    runtime.select(selected,tool);
    extensions?.render();
  }
  const runtime=createDecorRuntime(canvas,{
    statistics:value=>renderSceneStatistics(host,value),
    select:choose,
    transform(id,value){selected=id;protect(()=>change(value));},
  });
  const extensions=attachDecorExtensions(host,{document:()=>document,selected:()=>selected,update,change,message,
    thumbnail:async asset=>{await runtime.ready;return runtime.captureThumbnail(asset);}},abort.signal);
  attachVRControls(host,runtime.vr,abort.signal);
  notifyError=extensions.notifyError;
  const listen=(id:string,event:string,fn:()=>void)=>find(id).addEventListener(event,()=>protect(fn),{signal:abort.signal});
  host.querySelectorAll<HTMLButtonElement>('[data-add]').forEach(button=>button.addEventListener('click',()=>protect(()=>{
    const next=structuredClone(document),o=newObject(button.dataset.add as DecorKind,crypto.randomUUID());
    next.objects.push(o);selected=o.id;update(next,catalog[o.kind]+' ajouté.');
  }),{signal:abort.signal}));
  host.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach(button=>button.addEventListener('click',()=>{
    tool=button.dataset.tool as DecorTool;render();
  },{signal:abort.signal}));
  const undo=()=>{const next=history.undo();if(next)update(next,'Modification annulée.',false);};
  const redo=()=>{const next=history.redo();if(next)update(next,'Modification rétablie.',false);};
  listen('undo','click',undo);listen('redo','click',redo);
  window.addEventListener('keydown',event=>{
    const target=event.target as HTMLElement|null;
    if(target?.closest('input,textarea,select,[contenteditable="true"]')||event.altKey||event.repeat)return;
    const key=event.key.toLowerCase();
    if((event.ctrlKey||event.metaKey)&&key==='z'){event.preventDefault();protect(()=>event.shiftKey?redo():undo());return;}
    if(event.ctrlKey||event.metaKey)return;
    const tools:Record<string,DecorTool>={g:'move',r:'rotate',s:'scale'};
    if(tools[key]){event.preventDefault();tool=tools[key];render();}
    if(key==='delete'&&selected){event.preventDefault();find<HTMLButtonElement>('delete').click();}
  },{signal:abort.signal});
  listen('objects','change',()=>choose(find<HTMLSelectElement>('objects').value));
  listen('preset','change',()=>{
    const preset=find<HTMLSelectElement>('preset').value as DecorDocument['preset'];
    // Changing the stage never deletes the user's objects.
    const next=structuredClone(document);next.preset=preset;
    const screens=next.objects.filter(o=>o.id.startsWith('screen-')||o.id.startsWith('auto-'));
    next.objects=next.objects.filter(o=>!screens.includes(o));
    next.objects.unshift(...createPreset(preset).objects.filter(o=>o.kind==='screen'||o.id.startsWith('auto-')));
    selected=undefined;update(next,'Configuration de scène actualisée ; les décors ajoutés sont conservés.');
  });
  listen('floor','change',()=>update({...document,floor:find<HTMLSelectElement>('floor').value as DecorDocument['floor']}));
  for(const key of ['position','rotation','scale'] as const)for(let i=0;i<3;i++)listen(key+i,'change',()=>{
    const values=[0,1,2].map(axis=>Number(find<HTMLInputElement>(key+axis).value)*(key==='rotation'?Math.PI/180:1)) as DecorObject['position'];
    change({[key]:values});
  });
  listen('color','change',()=>change({color:find<HTMLInputElement>('color').value}));
  listen('color','input',()=>change({color:find<HTMLInputElement>('color').value},false));
  listen('video-channel','change',()=>change({videoChannel:find<HTMLSelectElement>('video-channel').value==='auto'?undefined:Number(find<HTMLSelectElement>('video-channel').value) as 0|1|2|3}));
  listen('duplicate','click',()=>{
    const id=crypto.randomUUID(),next=duplicateObject(document,selected??'',id);selected=id;update(next,'Décor dupliqué.');
  });
  listen('delete','click',()=>{
    const next={...document,objects:document.objects.filter(o=>o.id!==selected)};selected=undefined;update(next,'Décor supprimé.');
  });
  listen('export','click',()=>{
    const url=URL.createObjectURL(new Blob([serializeDocument(document)],{type:'application/json'}));
    const a=window.document.createElement('a');a.href=url;a.download='aya-decors.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
    message('Projet atelier exporté avec ses paramètres et textures.');
  });
  listen('view','click',()=>runtime.resetView());
  window.addEventListener('pagehide',()=>{abort.abort();runtime.dispose();},{once:true,signal:abort.signal});
  update(document);
  attachConcertEditorBridge(host,()=>document,next=>update(next,'Décor de la régie chargé.'),message,runtime.ready,abort.signal);
  void runtime.ready.then(()=>message('Prêt · Cliquez sur un décor ou choisissez-le dans la liste.')).catch(e=>message(String(e),true));
  return {dispose(){abort.abort();runtime.dispose();}};
}
