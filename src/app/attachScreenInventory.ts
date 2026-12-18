import type {ConcertRuntime} from '../application/ports/concertRuntime';
import {physicalScreens} from '../domain/concert/physicalScreens';
import {concertWorkspace,currentConcertKey} from '../infrastructure/persistence/concertWorkspace';

/** Follow the decor's screens and their routes: each video screen of the decor is its own screen on the panel (17 December 2026). */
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
   const source=document.createElement('span');source.textContent=screen.channel===0?'Couleur / texture':screen.camera?'Pupitre · C'+screen.camera:'Pupitre · sans image';
   const select=document.createElement('select');select.dataset.screenId=screen.id;select.setAttribute('aria-label','Image de '+screen.label);select.disabled=!screen.editable;
   select.replaceChildren(new Option('Couleur / texture','0'),new Option('Vidéo · touche au pupitre','video'));select.value=screen.channel===0?'0':'video';
   item.append(caption,source,select);return item;
  }));
  if(!screens.length)status.textContent='Aucun écran dans ce décor. Ajoutez-en depuis l’atelier.';
  else status.textContent='Chaque écran vidéo a sa touche au pupitre.';
 };
 list.addEventListener('change',event=>{
  const select=event.target;if(!(select instanceof HTMLSelectElement))return;
  try{
   const concert=runtime.currentConcert(),object=concert?.content.objects.find(value=>value.id===select.dataset.screenId);if(!concert||!object)return;
   object.videoChannel=select.value==='0'?0:1;const applied=runtime.setConcert(concert);
   status.textContent='Écran enregistré.';
   void concertWorkspace.put(currentConcertKey,applied).catch(()=>{status.textContent='Affectation appliquée ; sauvegarde locale indisponible.';});
  }catch(error){signature='';render();status.textContent=error instanceof Error?error.message:'Affectation impossible.';}
 },{signal});
 const detach=runtime.subscribeConcert(render);render();signal.addEventListener('abort',detach,{once:true});
}
