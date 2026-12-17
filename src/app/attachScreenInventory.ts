import type {ConcertRuntime} from '../application/ports/concertRuntime';
import {physicalScreens} from '../domain/concert/physicalScreens';
import {concertWorkspace,currentConcertKey} from '../infrastructure/persistence/concertWorkspace';

/** Follow physical additions/deletions and route changes without inventing extra video outputs. */
export function attachScreenInventory(host:HTMLElement,runtime:ConcertRuntime,signal:AbortSignal){
 const list=host.querySelector<HTMLElement>('#concert-screen-list')!,count=host.querySelector<HTMLElement>('#concert-screen-count')!;
 const status=host.querySelector<HTMLElement>('#concert-screen-status')!;
 let signature='';
 const render=()=>{
  const screens=physicalScreens(runtime.currentConcert(),runtime.concertRouting()),next=JSON.stringify(screens);
  if(signature===next)return;signature=next;count.textContent=String(screens.length);
  list.replaceChildren(...screens.map(screen=>{
   const item=document.createElement('li');item.dataset.screenId=screen.id;
   const caption=document.createElement('strong');caption.textContent=screen.label+' · '+screen.kind;
   const source=document.createElement('span');source.textContent=screen.channel===0?'Couleur / texture':screen.camera?'Sortie '+screen.channel+' · C'+screen.camera:'Sortie '+screen.channel+' · préparation';
   const select=document.createElement('select');select.dataset.screenId=screen.id;select.setAttribute('aria-label','Sortie de '+screen.label);select.disabled=!screen.editable;
   select.replaceChildren(...[0,1,2,3].map(channel=>new Option(channel===0?'Couleur / texture':'Sortie vidéo '+channel,String(channel))));select.value=String(screen.channel);
   item.append(caption,source,select);return item;
  }));
  if(!screens.length)status.textContent='Aucun écran dans ce décor. Ajoutez-en depuis l’atelier.';
  else status.textContent='Plusieurs écrans peuvent partager une sortie. DIFFUSER choisit sa caméra.';
 };
 list.addEventListener('change',event=>{
  const select=event.target;if(!(select instanceof HTMLSelectElement))return;
  try{
   const concert=runtime.currentConcert(),object=concert?.content.objects.find(value=>value.id===select.dataset.screenId);if(!concert||!object)return;
   object.videoChannel=Number(select.value) as 0|1|2|3;const applied=runtime.setConcert(concert);
   status.textContent='Affectation de l’écran enregistrée.';
   void concertWorkspace.put(currentConcertKey,applied).catch(()=>{status.textContent='Affectation appliquée ; sauvegarde locale indisponible.';});
  }catch(error){signature='';render();status.textContent=error instanceof Error?error.message:'Affectation impossible.';}
 },{signal});
 const detach=runtime.subscribeConcert(render);render();signal.addEventListener('abort',detach,{once:true});
}
