import type { DecorDocument } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { validateStageAsset } from '../../packages/stage-kit/src/stageAsset';
import { sourceFromDocument } from '../domain/concert/concertSource';
import { concertWorkspace,currentConcertKey } from '../infrastructure/persistence/concertWorkspace';

/** Same editor standalone or inside the director's dialog; only its own parent may initialise it. */
export function attachConcertEditorBridge(host:HTMLElement,read:()=>DecorDocument,load:(doc:DecorDocument)=>void,
  message:(text:string,error?:boolean)=>void,ready:Promise<void>,signal:AbortSignal) {
  const button=host.querySelector<HTMLButtonElement>('#open-director');if(!button)return;
  const embedded=window.parent!==window;
  const name=host.querySelector<HTMLInputElement>('#stage-name');
  let include={performers:true,audience:true};
  button.textContent=embedded?'Appliquer à la régie':'Régie sur ce décor';
  window.addEventListener('message',event=>{
    if(!embedded||event.origin!==location.origin||event.source!==window.parent)return;
    try{
      if(event.data?.type==='aya:concert-source'){
        const source=validateStageAsset(event.data.source);load(source.content);include={...source.include};
        if(name)name.value=source.name;
        for(const [key,value] of Object.entries(include)){
          const field=host.querySelector<HTMLInputElement>('#include-'+key);if(field)field.checked=value;
        }
        button.disabled=false;
      }else if(event.data?.type==='aya:concert-error'){
        message(String(event.data.message).slice(0,500),true);button.disabled=false;
      }
    }catch(error){message(error instanceof Error?error.message:'Décor invalide.',true);button.disabled=false;}
  },{signal});
  button.addEventListener('click',()=>{
    const run=async()=>{
      button.disabled=true;
      if(embedded)include={performers:host.querySelector<HTMLInputElement>('#include-performers')?.checked??include.performers,
        audience:host.querySelector<HTMLInputElement>('#include-audience')?.checked??include.audience};
      const source=sourceFromDocument(read(),name?.value.trim()||'Concert Aya',include);
      if(embedded)window.parent.postMessage({type:'aya:concert-apply',source},location.origin);
      else {await concertWorkspace.put(currentConcertKey,source);location.assign(new URL('./index.html',location.href));}
    };
    void run().catch(error=>{message(error instanceof Error?error.message:'Impossible de transmettre le concert.',true);button.disabled=false;});
  },{signal});
  if(embedded)void ready.then(()=>{
    if(!signal.aborted)window.parent.postMessage({type:'aya:concert-ready'},location.origin);
  }).catch(()=>undefined);
}
