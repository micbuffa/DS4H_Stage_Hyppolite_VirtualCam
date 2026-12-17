import { describe, it, expect, vi } from 'vitest';
import { createVRSession } from '../../src/application/commands/createVRSession';
import type { VRAvailability, VRSessionPort } from '../../src/application/ports/decorVR';

const deferred = <T>() => { let resolve!: (value:T)=>void, reject!: (cause:unknown)=>void;
  const promise = new Promise<T>((a,b)=>{resolve=a;reject=b;}); return {promise,resolve,reject}; };
function fixture(available=true) {
  let end = () => {};
  const port: VRSessionPort = {
    prepare: vi.fn(async () => ({available})), enter: vi.fn(async () => {}), exit: vi.fn(async () => {end();}),
    onEnded(listener) {end=listener;return vi.fn(()=>{end=()=>{};});}, dispose:vi.fn(),
  };
  return {port, end:()=>end()};
}
describe('session immersive de l’atelier',()=>{
  it('explique une préparation défaillante sans proposer une entrée qui ne peut pas fonctionner',async()=>{
    const f=fixture();f.port.prepare=async()=>{throw new Error('device lost');};
    const vr=createVRSession(f.port);await vr.ready;await vr.enter();
    expect(vr.status.phase).toBe('unsupported');expect(vr.status.message).toContain('rechargez');
    expect(f.port.enter).not.toHaveBeenCalled();vr.dispose();
  });
  it('atteint la demande native dans le clic, empêche une double entrée et gère le retour du casque',async()=>{
    const f=fixture(),pending=deferred<void>();f.port.enter=vi.fn(()=>pending.promise);
    const vr=createVRSession(f.port);await vr.ready;
    expect(vr.status.phase).toBe('ready');
    const request=vr.enter();expect(f.port.enter).toHaveBeenCalledOnce();expect(vr.status.phase).toBe('entering');
    await vr.enter();expect(f.port.enter).toHaveBeenCalledOnce();pending.resolve();await request;
    expect(vr.status.phase).toBe('active');f.end();expect(vr.status.phase).toBe('ready');vr.dispose();
  });
  it('explique l’absence de casque et ne demande jamais de session non disponible',async()=>{
    const f=fixture(false),vr=createVRSession(f.port);await vr.ready;await vr.enter();
    expect(vr.status.phase).toBe('unsupported');expect(f.port.enter).not.toHaveBeenCalled();vr.dispose();
  });
  it('permet de réessayer après un refus sans masquer le message par une notification de fin',async()=>{
    const f=fixture();f.port.enter=vi.fn(async()=>{f.end();throw new DOMException('refus','NotAllowedError');});
    const vr=createVRSession(f.port);await vr.ready;await vr.enter();
    expect(vr.status.phase).toBe('error');expect(vr.status.message).toContain('refusée');
    f.port.enter=vi.fn(async()=>{});await vr.enter();expect(vr.status.phase).toBe('active');vr.dispose();
  });
  it('ferme la session une seule fois et conserve un état actif en cas d’échec de sortie',async()=>{
    const f=fixture(),vr=createVRSession(f.port);await vr.ready;await vr.enter();
    f.port.exit=vi.fn(async()=>{throw new Error('device');});const warn=vi.spyOn(console,'warn').mockImplementation(()=>{});
    await vr.exit();expect(vr.status.phase).toBe('active');
    f.port.exit=vi.fn(async()=>{f.end();});await vr.exit();expect(vr.status.phase).toBe('ready');
    await vr.exit();expect(f.port.exit).toHaveBeenCalledOnce();warn.mockRestore();vr.dispose();
  });
  it('ignore une préparation tardive après destruction et ne rappelle plus l’interface',async()=>{
    const f=fixture(),pending=deferred<VRAvailability>();f.port.prepare=()=>pending.promise;
    const vr=createVRSession(f.port),listener=vi.fn();vr.subscribe(listener);vr.dispose();vr.dispose();
    pending.resolve({available:true});await vr.ready;expect(vr.status.phase).toBe('disposed');
    expect(listener).toHaveBeenCalledOnce();expect(f.port.dispose).toHaveBeenCalledOnce();await vr.enter();
    expect(f.port.enter).not.toHaveBeenCalled();
  });
  it('termine une session obtenue après fermeture de l’atelier',async()=>{
    const f=fixture(),pending=deferred<void>();f.port.enter=()=>pending.promise;
    const vr=createVRSession(f.port);await vr.ready;const request=vr.enter();vr.dispose();pending.resolve();await request;
    expect(f.port.exit).toHaveBeenCalledOnce();expect(vr.status.phase).toBe('disposed');
  });
  it('retire les abonnés et ne laisse pas un appelant modifier son état',async()=>{
    const f=fixture(),vr=createVRSession(f.port);await vr.ready;
    const listener=vi.fn(),off=vr.subscribe(listener);off();const state=vr.status;state.phase='active';
    expect(vr.status.phase).toBe('ready');await vr.enter();expect(listener).toHaveBeenCalledOnce();vr.dispose();
  });
});
