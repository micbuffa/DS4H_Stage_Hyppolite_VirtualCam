import {afterEach,describe,it,expect,vi} from 'vitest';
import {createLocalStore} from '../../packages/stage-kit/src/browser/localStore';

afterEach(()=>vi.unstubAllGlobals());
describe('erreurs de sauvegarde locale',()=>{
 it('refuse les données invalides avant d’ouvrir le stockage',async()=>{
  const open=vi.fn();vi.stubGlobal('indexedDB',{open});
  const store=createLocalStore<unknown>('test',()=>{throw new Error('Données invalides');});
  await expect(async()=>store.put('concert',{})).rejects.toThrow('Données invalides');expect(open).not.toHaveBeenCalled();
 });
 it('explique un refus de stockage du navigateur',async()=>{
  vi.stubGlobal('indexedDB',{open:()=>{
   const request={onerror:()=>{},error:{message:'Access denied'}};queueMicrotask(()=>request.onerror());return request;
  }});
  await expect(createLocalStore('test',x=>x).get('concert')).rejects.toThrow('Stockage local indisponible');
 });
 it('explique une mise à niveau bloquée par un autre onglet',async()=>{
  vi.stubGlobal('indexedDB',{open:()=>{
   const request={onblocked:()=>{}};queueMicrotask(()=>request.onblocked());return request;
  }});
  await expect(createLocalStore('test',x=>x).list()).rejects.toThrow('Fermez les autres onglets');
 });
 it('rapporte un quota dépassé et ferme la base',async()=>{
  const close=vi.fn(),tx={error:{message:'QuotaExceededError'},onerror:()=>{},onabort:()=>{},oncomplete:()=>{},objectStore:()=>({put:()=>queueMicrotask(()=>tx.onerror())})};
  vi.stubGlobal('indexedDB',{open:()=>{
   const request={onsuccess:()=>{},result:{transaction:()=>tx,close}};queueMicrotask(()=>request.onsuccess());return request;
  }});
  await expect(createLocalStore('test',x=>x).put('concert',{})).rejects.toThrow('QuotaExceededError');expect(close).toHaveBeenCalledOnce();
 });
});
