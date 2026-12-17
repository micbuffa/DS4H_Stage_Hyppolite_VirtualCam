import type { ConcertRuntime } from '../application/ports/concertRuntime';
import { createPreset } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { MAX_ASSET_BYTES } from '../../packages/stage-kit/src/domain/decors/textureDefinition';
import { parseConcertSource,sourceFromDocument } from '../domain/concert/concertSource';
import { validateStageAsset } from '../../packages/stage-kit/src/stageAsset';
import { concertWorkspace,currentConcertKey } from '../infrastructure/persistence/concertWorkspace';
import { serializeConcertEnvironmentAsset } from '../../packages/stage-kit/src/concertEnvironmentAsset';

/** Edit the decor in a child frame while the director keeps its cameras, routes and clock. */
export function attachDirectorConcertControls(host:HTMLElement,runtime:ConcertRuntime,ready:Promise<void>,signal:AbortSignal) {
  const edit=host.querySelector<HTMLButtonElement>('#edit-concert')!,file=host.querySelector<HTMLInputElement>('#concert-file')!;
  const status=host.querySelector<HTMLElement>('#concert-workspace-status')!;
  const exportButton=host.querySelector<HTMLButtonElement>('#export-concert-wam');
  let exporting=false;
  const dialog=host.querySelector<HTMLDialogElement>('#concert-editor-modal')!;
  const slot=dialog.querySelector<HTMLElement>('.concert-editor-slot')!;
  let frame:HTMLIFrameElement|undefined;
  const report=(text:string,error=false)=>{status.textContent=text;status.dataset.state=error?'error':'ready';};
  const caption=()=>report(runtime.currentConcert()?.name??'Concert du réalisateur · choisissez votre décor ou ouvrez l’atelier.');
  const save=async()=>{
    const source=runtime.currentConcert();if(!source)return;
    try{await concertWorkspace.put(currentConcertKey,source);}
    catch{report('Décor appliqué · sauvegarde locale indisponible. Exportez votre JSON pour le conserver.',true);}
  };
  dialog.addEventListener('close',()=>{frame?.remove();frame=undefined;runtime.setConcertEditing(false);},{signal});
  edit.addEventListener('click',()=>{
    if(exporting)return;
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
    if(exporting)return;
    const selected=file.files?.[0];if(!selected)return;
    const load=async()=>{
      if(selected.size>MAX_ASSET_BYTES)throw new Error('Fichier de concert trop volumineux.');
      runtime.setConcert(parseConcertSource(await selected.text()));caption();await save();
    };
    void load().catch(error=>report(error instanceof Error?error.message:'Import impossible.',true)).finally(()=>{file.value='';});
  },{signal});
  signal.addEventListener('abort',()=>{if(dialog.open)dialog.close();frame?.remove();},{once:true});
  exportButton?.addEventListener('click',()=>{
    if(exporting)return;exporting=true;edit.disabled=true;file.disabled=true;exportButton.disabled=true;
    report('Préparation du concert complet et de son imagette…');
    void runtime.exportConcert().then(asset=>{
      if(signal.aborted)return;
      const url=URL.createObjectURL(new Blob([serializeConcertEnvironmentAsset(asset)],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download=(asset.stage.name.replace(/[^\p{L}\p{N}_-]+/gu,'-').slice(0,60)||'concert')+'.concert.json';
      document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
      report('Concert exporté : décors, caméras, lumières et affectations.');
    }).catch(error=>{if(!signal.aborted)report(error instanceof Error?error.message:'Export impossible.',true);})
      .finally(()=>{exporting=false;if(!signal.aborted){edit.disabled=false;file.disabled=false;exportButton.disabled=false;}});
  },{signal});
  void ready.then(()=>{if(!signal.aborted){edit.disabled=false;file.disabled=false;if(exportButton)exportButton.disabled=false;caption();}}).catch(()=>undefined);
}
