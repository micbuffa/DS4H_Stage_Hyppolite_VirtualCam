import type { DecorVR, VRSessionPort, VRStatus } from '../ports/decorVR';

/** Prepare before the click: enter() must reach the native session request synchronously. */
export function createVRSession(port: VRSessionPort): DecorVR {
  let state: VRStatus = { phase: 'checking', message: 'Recherche du casque VR…' };
  let prepared = false, disposed = false, generation = 0;
  const listeners = new Set<(status: VRStatus) => void>();
  const set = (next: VRStatus) => {
    if (disposed) return;
    state = next; listeners.forEach(listener => listener({ ...state }));
  };
  const error = (cause: unknown) => set({ phase: 'error', message:
    cause instanceof Error && cause.name === 'NotAllowedError'
      ? 'Autorisation VR refusée. Autorisez la session puis réessayez.'
      : 'Impossible d’ouvrir la VR. Vérifiez le casque et réessayez.' });
  const stop = port.onEnded(() => {
    if (state.phase === 'entering') return;
    generation++;
    if (prepared) set({ phase: 'ready', message: 'Retour à l’atelier · votre décor est conservé.' });
  });
  const ready = port.prepare().then(result => {
    prepared = result.available;
    set(result.available
      ? { phase: 'ready', message: 'Casque prêt · cliquez sur VR pour entrer dans votre décor.' }
      : { phase: 'unsupported', message: result.message ?? 'Ouvrez cette page dans le navigateur du casque.' });
  }).catch(() => set({phase:'unsupported',message:'Préparation VR impossible. Vérifiez le casque puis rechargez l’atelier.'}));
  return {
    get status() { return { ...state }; }, ready,
    subscribe(listener) { listeners.add(listener); listener({ ...state }); return () => { listeners.delete(listener); }; },
    enter() {
      if (disposed || !prepared || !['ready', 'error'].includes(state.phase)) return Promise.resolve();
      const request = ++generation;
      set({ phase: 'entering', message: 'Ouverture de votre décor dans le casque…' });
      let entering: Promise<void>;
      try { entering = port.enter(); } catch (cause) { error(cause); return Promise.resolve(); }
      return entering.then(() => {
        if (disposed) return port.exit().catch(() => undefined);
        if (generation === request) set({ phase: 'active', message: 'VR active · joystick : téléporter · A : aide et retour à l’atelier.' });
      }).catch(cause => { if (generation === request) error(cause); });
    },
    exit() {
      if (disposed || state.phase !== 'active') return Promise.resolve();
      set({ phase: 'exiting', message: 'Retour à l’atelier…' });
      return port.exit().then(() => {
        if (state.phase === 'exiting') set({ phase: 'ready', message: 'Retour à l’atelier · votre décor est conservé.' });
      }).catch(cause => {
        set({ phase: 'active', message: 'La session reste ouverte. Quittez la VR avec le menu du casque.' });
        console.warn('Sortie VR impossible', cause);
      });
    },
    dispose() {
      if (disposed) return;
      disposed = true; generation++; stop(); listeners.clear();
      state = { phase: 'disposed', message: 'Atelier fermé.' }; port.dispose();
    },
  };
}
