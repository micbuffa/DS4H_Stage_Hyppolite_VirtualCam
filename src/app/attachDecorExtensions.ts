import { createConcertAssetDocument,insertConcertAsset } from '../../packages/stage-kit/src/assetComposition';
import type { ExportScope } from '../../packages/stage-kit/src/assetComposition';
import { parseStageAsset,serializeStageAsset,validateStageAsset } from '../../packages/stage-kit/src/stageAsset';
import type { StageAsset } from '../../packages/stage-kit/src/stageAsset';
import { validateDocument,parseDocument,catalog } from '../domain/decors/decorDocument';
import type { DecorDocument,DecorObject } from '../domain/decors/decorDocument';
import { defaultAudience } from '../../packages/stage-kit/src/domain/decors/audienceDefinition';
import { MAX_ASSET_BYTES } from '../../packages/stage-kit/src/domain/decors/textureDefinition';
import { createCreativeKit } from '../../packages/stage-kit/src/domain/decors/creativeKits';
import type { creativeKits } from '../../packages/stage-kit/src/domain/decors/creativeKits';
import { createLocalStore } from '../../packages/stage-kit/src/browser/localStore';
import { loadDecor } from '../infrastructure/persistence/decorStorage';
import { importTexture,decodeTexture } from '../infrastructure/persistence/importTexture';
import {attachEnvironmentControls} from './attachEnvironmentControls';
import { createActionNotice } from './createActionNotice';
import { serializeDocument } from '../domain/decors/decorDocument';
import {attachProjectLibrary} from './attachProjectLibrary';

interface EditorAccess {
  document():DecorDocument; selected():string|undefined;
  update(document:DecorDocument,message?:string):void; change(patch:Partial<DecorObject>):void;
  message(message:string,error?:boolean):void; thumbnail(asset:StageAsset):Promise<string>;
}
export function attachDecorExtensions(host:HTMLElement,access:EditorAccess,signal:AbortSignal) {
  const environment=attachEnvironmentControls(host,access,signal);
  const find=<T extends HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!;
  const projects=createLocalStore('aya-concert-projects',validateDocument);
  const library=createLocalStore('aya-concert-library',validateStageAsset);
  const notice=createActionNotice(host,signal);
  const namedProjects=attachProjectLibrary(host,access,signal);
  let members:Set<string>|undefined;
  const run=(task:()=>Promise<unknown>)=>{void task().catch(error=>access.message(error instanceof Error?error.message:String(error),true));};
  const on=(id:string,event:string,fn:()=>void)=>find(id).addEventListener(event,fn,{signal});
  const scope=()=>find<HTMLSelectElement>('export-scope').value as ExportScope;
  const download=(text:string,name:string)=>{
    const url=URL.createObjectURL(new Blob([text],{type:'application/json'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=name;anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
  };
  async function buildAsset() {
    const document=structuredClone(access.document());
    if(scope()==='assembly'&&members)document.objects=document.objects.filter(o=>members!.has(o.id));
    const asset=createConcertAssetDocument(document,{name:find<HTMLInputElement>('stage-name').value,thumbnail:'thumbnail.png',scope:scope(),
      selectedId:access.selected(),performers:find<HTMLInputElement>('include-performers').checked,audience:find<HTMLInputElement>('include-audience').checked});
    asset.thumbnail=await access.thumbnail(asset);return asset;
  }
  function applyAsset(asset:StageAsset) {
    const next=insertConcertAsset(access.document(),asset,()=>crypto.randomUUID(),[0,0,10]);
    access.update(next,asset.kind==='decor'||asset.kind==='assembly'?'Modèle ajouté avec de nouveaux identifiants.':'Modèle chargé.');
  }
  async function refreshLibrary(){
    const cards=find('asset-library');cards.replaceChildren();
    for(const {key,value:asset} of(await library.list()).reverse()){
      const card=document.createElement('div');card.className='asset-card';
      const load=document.createElement('button');load.className='asset-load';load.title='Charger '+asset.name;
      const image=document.createElement('img');image.src=asset.thumbnail;image.alt='';image.loading='lazy';
      const label=document.createElement('span');label.textContent=asset.name;load.append(image,label);
      load.addEventListener('click',()=>run(async()=>{for(const t of asset.content.textures??[])await decodeTexture(t.dataUrl);applyAsset(asset);}),{signal});
      const remove=document.createElement('button');remove.textContent='×';remove.className='asset-remove';remove.setAttribute('aria-label','Supprimer le modèle '+asset.name);
      remove.addEventListener('click',()=>run(async()=>{await library.remove(key);await refreshLibrary();}),{signal});
      card.append(load,remove);cards.append(card);
    }
    if(!cards.children.length)cards.textContent='Enregistrez un décor ou un assemblage pour le réutiliser ici.';
  }
  for(const id of['export-stage','save-asset'])on(id,'click',()=>run(async()=>{
    const button=find<HTMLButtonElement>(id);button.disabled=true;
    try{
      const asset=await buildAsset();
      if(id==='export-stage'){download(serializeStageAsset(asset),'aya-'+(asset.kind??'stage')+'.json');access.message('Modèle autonome exporté avec son imagette et ses textures.');}
      else{
        if((await library.list()).length>=32)throw new Error('Bibliothèque pleine (32 modèles). Supprimez un ancien modèle.');
        await library.put(crypto.randomUUID(),asset);await refreshLibrary();access.message('Modèle conservé dans la bibliothèque de cet ordinateur.');
      }
    }finally{button.disabled=false;}
  }));
  on('save','click',()=>{
    const button=find<HTMLButtonElement>('save');if(button.disabled)return;
    const snapshot=structuredClone(access.document());
    const projectName=find<HTMLInputElement>('project-name').value;
    button.disabled=true;button.textContent='Enregistrement…';
    notice.show('Enregistrement en cours','Conservation du projet dans ce navigateur…');
    void projects.put('current',snapshot).then(()=>namedProjects.save(snapshot,projectName)).then(()=>{
      if(signal.aborted)return;
      access.message('Projet et textures enregistrés sur cet ordinateur.');
      notice.show('✓ Projet enregistré',
        'La sauvegarde est conservée dans ce navigateur. Cliquez sur Restaurer pour la retrouver. Pour garder un fichier sur votre ordinateur, téléchargez une copie JSON.',
        {actions:[{label:'Télécharger une copie JSON',run:()=>download(serializeDocument(snapshot),'aya-projet.json')}]});
    }).catch(error=>{
      if(signal.aborted)return;
      const message=error instanceof Error?error.message:String(error);access.message(message,true);
      notice.show('Sauvegarde locale impossible',message+' Vous pouvez conserver votre travail dans un fichier JSON.',
        {error:true,actions:[{label:'Télécharger mon projet JSON',run:()=>download(serializeDocument(snapshot),'aya-projet.json')}]});
    }).finally(()=>{button.disabled=false;button.textContent='Enregistrer';});
  });
  on('restore','click',()=>run(async()=>{access.update((await projects.get('current'))??loadDecor(localStorage),'Projet restauré.');}));
  on('import','change',()=>run(async()=>{
    const input=find<HTMLInputElement>('import'),file=input.files?.[0];if(!file)return;
    try{
      if(file.size>MAX_ASSET_BYTES)throw new Error('Fichier trop volumineux (8 Mo maximum).');
      const text=await file.text();
      if((JSON.parse(text) as {format?:string}).format==='aya-concert-project'){await namedProjects.importText(text);}
      else if((JSON.parse(text) as {format?:string}).format==='wam-stage'){
        const asset=parseStageAsset(text);for(const t of asset.content.textures??[])await decodeTexture(t.dataUrl);applyAsset(asset);
      }else{const next=parseDocument(text);for(const t of next.textures??[])await decodeTexture(t.dataUrl);access.update(next,'Projet importé.');}
    }finally{input.value='';}
  }));
  for(const id of['audience-layout','audience-count','audience-radius','audience-spacing','audience-color'])on(id,'change',()=>{
    try{access.update({...access.document(),audience:{layout:find<HTMLSelectElement>('audience-layout').value as 'rows',count:Number(find<HTMLInputElement>('audience-count').value),
      radius:Number(find<HTMLInputElement>('audience-radius').value),spacing:Number(find<HTMLInputElement>('audience-spacing').value),color:find<HTMLInputElement>('audience-color').value}},'Public actualisé.');}
    catch(error){access.message(String(error),true);render();}
  });
  for(const [id,floor] of[['object-texture-file',false],['floor-texture-file',true]] as const)on(id,'change',()=>run(async()=>{
    const input=find<HTMLInputElement>(id),file=input.files?.[0],targetId=access.selected();if(!file)return;
    try{
      if(!floor&&!targetId)throw new Error('Sélectionnez un décor.');
      const texture=await importTexture(file),next=structuredClone(access.document());
      const existing=next.textures?.find(t=>t.dataUrl===texture.dataUrl);const used=existing??texture;
      if(!existing)next.textures=[...(next.textures??[]),texture];
      if(floor)next.floorTextureId=used.id;
      else{const object=next.objects.find(o=>o.id===targetId);if(!object)throw new Error('Le décor sélectionné a été supprimé.');object.textureId=used.id;}
      access.update(next,'Texture importée et optimisée à 512 px.');
    }finally{input.value='';}
  }));
  on('object-texture','change',()=>{try{access.change({textureId:find<HTMLSelectElement>('object-texture').value||undefined});}catch(e){access.message(String(e),true);}});
  on('floor-texture','change',()=>access.update({...access.document(),floorTextureId:find<HTMLSelectElement>('floor-texture').value||undefined}));
  for(const id of['texture-u','texture-v'])on(id,'change',()=>{try{access.change({textureRepeat:[Number(find<HTMLInputElement>('texture-u').value),Number(find<HTMLInputElement>('texture-v').value)]});}catch(e){access.message(String(e),true);render();}});
  host.querySelectorAll<HTMLButtonElement>('[data-kit]').forEach(button=>button.addEventListener('click',()=>{
    try{applyAsset(createCreativeKit(button.dataset.kit as keyof typeof creativeKits));}catch(e){access.message(String(e),true);}
  },{signal}));
  on('assembly-members','change',()=>{members=new Set([...find('assembly-members').querySelectorAll<HTMLInputElement>('input:checked')].map(e=>e.value));});
  on('export-scope','change',()=>render());
  function render(){
    environment.render();
    const document=access.document(),selected=document.objects.find(o=>o.id===access.selected()),audience=document.audience??defaultAudience;
    for(const [id,value] of Object.entries({'audience-layout':audience.layout,'audience-count':audience.count,'audience-radius':audience.radius,'audience-spacing':audience.spacing,'audience-color':audience.color}))find<HTMLInputElement>(id).value=String(value);
    for(const [id,value] of [['object-texture',selected?.textureId],['floor-texture',document.floorTextureId]] as const){
      const select=find<HTMLSelectElement>(id);select.replaceChildren(new Option('Couleur unie',''),...(document.textures??[]).map(t=>new Option(t.name,t.id)));select.value=value??'';
    }
    find<HTMLInputElement>('texture-u').value=String(selected?.textureRepeat?.[0]??1);find<HTMLInputElement>('texture-v').value=String(selected?.textureRepeat?.[1]??1);
    find('assembly-members').hidden=scope()!=='assembly';find<HTMLInputElement>('include-performers').disabled=scope()!=='stage';find<HTMLInputElement>('include-audience').disabled=scope()!=='stage';
    const list=find('assembly-members');list.replaceChildren();
    document.objects.forEach((object,i)=>{const label=window.document.createElement('label'),input=window.document.createElement('input');input.type='checkbox';input.value=object.id;input.checked=!members||members.has(object.id);label.append(input,' '+(i+1)+'. '+catalog[object.kind]);list.append(label);});
  }
  run(refreshLibrary);
  return {render,notifyError(message:string){notice.show('Une action n’a pas abouti',message,{error:true});}};
}
