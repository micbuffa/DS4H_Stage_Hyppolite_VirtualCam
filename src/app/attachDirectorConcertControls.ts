import type { ConcertRuntime } from '../application/ports/concertRuntime';
import { createPreset } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { MAX_ASSET_BYTES } from '../../packages/stage-kit/src/domain/decors/textureDefinition';
import { parseConcertSource,sourceFromDocument } from '../domain/concert/concertSource';
import { validateStageAsset } from '../../packages/stage-kit/src/stageAsset';
import { concertWorkspace,currentConcertKey } from '../infrastructure/persistence/concertWorkspace';

/** Edit the decor in a child frame while the director keeps its cameras, routes and clock. */
export function attachDirectorConcertControls(host:HTMLElement,runtime:ConcertRuntime,ready:Promise<void>,signal:AbortSignal) {
  const edit=host.querySelector<HTMLButtonElement>('#edit-concert')!,file=host.querySelector<HTMLInputElement>('#concert-file')!;
  const status=host.querySelector<HTMLElement>('#concert-workspace-status')!;
  const dialog=host.querySelector<HTMLDialogElement>('#concert-editor-modal')!;
  const slot=dialog.querySelector<HTMLElement>('.concert-editor-slot')!;
  let frame:HTMLIFrameElement|undefined;
  // Short header (17 December 2026): the state is shown in the Atelier tooltip; only errors stay visible.
  const report=(text:string,error=false)=>{status.textContent=text;status.dataset.state=error?'error':'ready';edit.title=`Atelier de décors · ${text}`;};
  const caption=()=>report(runtime.currentConcert()?.name??'Concert du réalisateur · choisissez votre décor ou ouvrez l’atelier.');
  const save=async()=>{
    const source=runtime.currentConcert();if(!source)return;
    try{await concertWorkspace.put(currentConcertKey,source);}
    catch{report('Décor appliqué · sauvegarde locale indisponible. Exportez votre JSON pour le conserver.',true);}
  };
  dialog.addEventListener('close',()=>{frame?.remove();frame=undefined;runtime.setConcertEditing(false);},{signal});
  edit.addEventListener('click',()=>{
    try{
      runtime.setConcertEditing(true);
      frame=document.createElement('iframe');frame.title='Atelier du concert';frame.src=new URL('./decors.html',location.href).href;
      slot.replaceChildren(frame);dialog.showModal();
    }catch(error){runtime.setConcertEditing(false);report(error instanceof Error?error.message:'Atelier indisponible.',true);}
  },{signal});
  window.addEventListener('message',event=>{
    if(event.origin!==location.origin||!frame||event.source!==frame.contentWindow)return;
    try{
      if(event.data?.type==='aya:concert-ready'){
        frame.contentWindow!.postMessage({type:'aya:concert-source',source:runtime.currentConcert()??sourceFromDocument(createPreset('festival'))},location.origin);
      }else if(event.data?.type==='aya:concert-apply'){
        runtime.setConcert(validateStageAsset(event.data.source));caption();dialog.close();void save();
      }
    }catch(error){
      const message=error instanceof Error?error.message:'Décor invalide.';report(message,true);
      frame?.contentWindow?.postMessage({type:'aya:concert-error',message},location.origin);
    }
  },{signal});
  file.addEventListener('change',()=>{
    const selected=file.files?.[0];if(!selected)return;
    const load=async()=>{
      if(selected.size>MAX_ASSET_BYTES)throw new Error('Fichier de concert trop volumineux.');
      runtime.setConcert(parseConcertSource(await selected.text()));caption();await save();
    };
    void load().catch(error=>report(error instanceof Error?error.message:'Import impossible.',true)).finally(()=>{file.value='';});
  },{signal});
  signal.addEventListener('abort',()=>{if(dialog.open)dialog.close();frame?.remove();},{once:true});
  void ready.then(()=>{if(!signal.aborted){edit.disabled=false;file.disabled=false;caption();}}).catch(()=>undefined);
}
