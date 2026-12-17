import { cp, lstat, mkdir, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath, URL } from 'node:url';
import console from 'node:console';

const root=await realpath(fileURLToPath(new URL('../',import.meta.url)));
const docs=await realpath(join(root,'docs'));
const target=resolve(root,'docs','site');
const marker=join(docs,'.aya-pages.json');
if(docs!==join(root,'docs')||target!==join(docs,'site'))throw new Error('Dossier de publication inattendu.');
await readFile(join(root,'dist','decors.html'));
const previous=await lstat(target).catch(()=>undefined);
if(previous){
  if(previous.isSymbolicLink()||await realpath(target)!==target)throw new Error('Le dossier de publication ne doit pas être un lien.');
  const ownership=JSON.parse(await readFile(marker,'utf8').catch(()=>'{"managed":false}'));
  if(ownership.managed!=='aya-pages-site')throw new Error('Dossier docs/site existant non géré : aucun fichier supprimé.');
  // Only this verified, generated directory is replaced; documentation stays untouched.
  await rm(target,{recursive:true,force:true});
}
await mkdir(target,{recursive:true});
await cp(join(root,'dist'),target,{recursive:true});
// Vite can mix Windows source endings and injected LF lines. Keep generated HTML stable.
for(const name of (await readdir(target)).filter(name=>name.endsWith('.html'))){
  const path=join(target,name),html=await readFile(path,'utf8');
  await writeFile(path,html.replace(/\r+\n/g,'\n').replace(/\r/g,'\n'));
}
await writeFile(join(docs,'.nojekyll'),'');
await writeFile(join(docs,'index.html'),'<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta http-equiv="refresh" content="0;url=./site/decors.html"><title>Atelier décors Aya</title></head><body><p><a href="./site/decors.html">Ouvrir l’atelier de décors Aya</a></p></body></html>\n');
await writeFile(marker,JSON.stringify({managed:'aya-pages-site',builtAt:new Date().toISOString(),entry:'site/decors.html'},null,2)+'\n');
console.log('Version Pages prête dans docs/site. Source GitHub Pages : aya-scene-et-decore /docs.');
