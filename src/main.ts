import './style.css';
import { createApplication } from './app/createApplication';
import { createBrowserHost } from './app/browserHost';
import { attachDraggablePanel } from './infrastructure/browser/attachDraggablePanel';
import { createBabylonRuntime } from './infrastructure/babylon/engine/createBabylonRuntime';
import { attachDirectorConcertControls } from './app/attachDirectorConcertControls';
import { attachVRControls } from './app/attachVRControls';
import {attachScreenInventory} from './app/attachScreenInventory';
import './screen-inventory.css';
import { concertWorkspace,currentConcertKey } from './infrastructure/persistence/concertWorkspace';
import type { StageAsset } from '../packages/stage-kit/src/stageAsset';

const canvas=document.querySelector<HTMLCanvasElement>('#renderCanvas');
const status=document.querySelector<HTMLParagraphElement>('#status');
const feedStatus=document.querySelector<HTMLParagraphElement>('#feed-status');
const host=document.querySelector<HTMLElement>('#director-app');
if(!canvas||!status||!host)throw new Error('La vue du concert est absente.');
const abort=new AbortController();let app:ReturnType<typeof createApplication>|undefined,detachPanel=()=>{};
const failure=(error:unknown)=>{
  if(abort.signal.aborted)return;
  status!.textContent=error instanceof Error?error.message:'La vue 3D est indisponible.';status!.dataset.state='error';
  if(feedStatus)feedStatus.textContent='Flux indisponible · Rechargez la page.';
};
async function start(){
  let concert:StageAsset|undefined;
  try{concert=await concertWorkspace.get(currentConcertKey);}catch{
    host!.querySelector('#concert-workspace-status')!.textContent='Le décor enregistré est indisponible. Vous pouvez importer son JSON.';
  }
  if(abort.signal.aborted)return;
  const receiverService=import.meta.env.VITE_RECEIVER_SERVICE as string|undefined;
  // Created inside createApplication: an engine failure (no WebGL2) gets its French message.
  let created:ReturnType<typeof createBabylonRuntime>|undefined;
  app=createApplication(()=>(created=createBabylonRuntime(canvas!,undefined,{concert,...(receiverService?{receiverService}:{})})),createBrowserHost(window));
  const runtime=created!;
  const panel=document.querySelector<HTMLElement>('#state-panel');
  detachPanel=panel?attachDraggablePanel(panel,()=>window.localStorage):()=>{};
  attachDirectorConcertControls(host!,runtime,app.ready,abort.signal);
  attachScreenInventory(host!,runtime,abort.signal);
  attachVRControls(host!,runtime.vr,abort.signal);
  canvas!.focus({preventScroll:true});status!.textContent='Préparation des shaders et du rendu…';
  await app.ready;
  if(!abort.signal.aborted){status!.textContent='WebGL2 · Prêt à explorer';status!.dataset.state='ready';}
}
window.addEventListener('pagehide',event=>{if(!event.persisted){abort.abort();detachPanel();}},{signal:abort.signal});
void start().catch(failure);
import.meta.hot?.dispose(()=>{abort.abort();detachPanel();app?.dispose();});
