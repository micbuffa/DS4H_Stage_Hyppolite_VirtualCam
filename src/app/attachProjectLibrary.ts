import {createLocalStore} from '../../packages/stage-kit/src/browser/localStore';
import {createProjectDocument,parseProjectDocument,serializeProjectDocument,validateProjectDocument} from '../../packages/stage-kit/src/projectDocument';
import type {ConcertProjectDocument} from '../../packages/stage-kit/src/projectDocument';
import type {DecorDocument} from '../domain/decors/decorDocument';
import {MAX_DOCUMENT_BYTES} from '../../packages/stage-kit/src/domain/decors/textureDefinition';
import {decodeTexture} from '../infrastructure/persistence/importTexture';

interface Access{document():DecorDocument;update(document:DecorDocument,message?:string):void;message(text:string,error?:boolean):void}
export function attachProjectLibrary(host:HTMLElement,access:Access,signal:AbortSignal){
 const field=<T extends HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!;
 const name=field<HTMLInputElement>('project-name'),list=field<HTMLSelectElement>('project-list'),status=field('project-status');
 const store=createLocalStore('aya-named-concert-projects',validateProjectDocument);
 const run=(task:()=>Promise<unknown>)=>{void task().catch(error=>{status.textContent=error instanceof Error?error.message:String(error);access.message(status.textContent,true);});};
 const key=(value:string)=>value.normalize('NFKC').trim().toLowerCase();
 const refresh=async(selected?:string)=>{
  const projects=(await store.list()).sort((a,b)=>a.value.name.localeCompare(b.value.name));
  list.replaceChildren(new Option('Choisir un projet…',''),...projects.map(project=>new Option(project.value.name,project.key)));
  list.value=selected??'';field<HTMLButtonElement>('load-project').disabled=!list.value;
 };
 const apply=async(project:ConcertProjectDocument)=>{
  const valid=validateProjectDocument(project);for(const texture of valid.document.textures??[])await decodeTexture(texture.dataUrl);
  access.update(valid.document,'Projet « '+valid.name+' » chargé.');name.value=valid.name;status.textContent='Configuration complète chargée : décors, public, textures, lumières et ambiance.';
 };
 list.addEventListener('change',()=>{field<HTMLButtonElement>('load-project').disabled=!list.value;},{signal});
 field('load-project').addEventListener('click',()=>run(async()=>{const project=await store.get(list.value);if(!project)throw new Error('Projet introuvable.');await apply(project);}),{signal});
 field('download-project').addEventListener('click',()=>run(async()=>{
  const project=createProjectDocument(access.document(),name.value),url=URL.createObjectURL(new Blob([serializeProjectDocument(project)],{type:'application/json'}));
  const anchor=document.createElement('a');anchor.href=url;anchor.download='aya-projet-complet.json';anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  status.textContent='Projet complet téléchargé : '+project.name;
 }),{signal});
 field('load-project-file').addEventListener('change',()=>run(async()=>{
  const input=field<HTMLInputElement>('load-project-file'),file=input.files?.[0];if(!file)return;
  try{if(file.size>MAX_DOCUMENT_BYTES)throw new Error('Projet trop volumineux.');await apply(parseProjectDocument(await file.text()));}
  finally{input.value='';}
 }),{signal});
 void refresh().catch(()=>{status.textContent='Bibliothèque locale indisponible ; les fichiers JSON restent utilisables.';});
 return {
  async save(document:DecorDocument,projectName=name.value){
   const project=createProjectDocument(document,projectName),id=key(project.name),saved=await store.list();
   if(saved.length>=16&&!saved.some(project=>project.key===id))throw new Error('16 projets maximum : réutilisez un nom existant.');
   await store.put(id,project);await refresh(id);status.textContent='Projet conservé dans ce navigateur : '+project.name;
  },
  importText:async(text:string)=>apply(parseProjectDocument(text)),
 };
}
