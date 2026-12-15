import type { MovementStorage, RecorderSnapshot } from '../../../application/commands/cameraRecorder';

export interface MovementListActions {
  snapshot(): RecorderSnapshot;
  subscribe(listener: () => void): () => void;
  accept(): void;
  refuse(): void;
  stopRecording(): void;
  apply(name: string): void;
  broadcast(name: string): Promise<void>;
  stopPlayback(): void;
  remove(name: string): void;
  report(error: unknown): void;
}

/** Versioned, local to this browser; nothing is sent anywhere. */
export function createMovementStorage(host: Pick<Window, 'localStorage'>, key = 'virtual-concert-movements'): MovementStorage {
  return { load: () => host.localStorage.getItem(key), save: (text) => host.localStorage.setItem(key, text) };
}

/** Recording question, and the dropdown of recorded movements under « Pupitre de régie » (folded until opened). */
export function attachMovementList(doc: Document, actions: MovementListActions): () => void {
  const prompt = doc.getElementById('movement-prompt'), question = doc.getElementById('movement-question');
  const section = doc.getElementById('movement-list'), rows = section?.querySelector<HTMLElement>('[data-movements="rows"]');
  const status = section?.querySelector<HTMLElement>('[data-movements="status"]'), stop = section?.querySelector<HTMLButtonElement>('[data-movements="stop"]');
  const count = section?.querySelector<HTMLElement>('[data-movements="count"]');
  if (!prompt || !question || !section || !rows || !status || !stop) return () => undefined;
  const run = (command: () => void | Promise<void>) => { void (async () => { try { await command(); } catch (error) { actions.report(error); } })(); };
  const accept = () => run(() => actions.accept()), refuse = () => run(() => actions.refuse());
  const halt = () => run(() => { if (actions.snapshot().recording) actions.stopRecording(); else actions.stopPlayback(); });
  const yes = prompt.querySelector('[data-movement="accept"]'), no = prompt.querySelector('[data-movement="refuse"]');
  yes?.addEventListener('click', accept); no?.addEventListener('click', refuse); stop.addEventListener('click', halt);
  const click = (event: Event) => {
    const button = (event.target as Element).closest<HTMLButtonElement>('button[data-movement-command]'), name = button?.dataset.movementName;
    if (!button || !name) return;
    if (button.dataset.movementCommand === 'apply') run(() => actions.apply(name));
    else if (button.dataset.movementCommand === 'broadcast') run(() => actions.broadcast(name));
    else run(() => actions.remove(name));
  };
  rows.addEventListener('click', click);
  let listed = '';
  const refresh = () => {
    const state = actions.snapshot();
    prompt.hidden = state.prompt === null;
    question.textContent = `Enregistrer le mouvement de C${state.prompt ?? state.selectedId} ?`;
    section.hidden = !state.movements.length && !state.recording && !state.notice;
    status.textContent = state.notice ?? ''; status.dataset.state = state.error ? 'error' : 'ready';
    stop.hidden = !state.recording && !state.playing;
    stop.textContent = state.recording ? 'Arrêter l’enregistrement' : 'Arrêter le mouvement';
    section.dataset.recording = String(!!state.recording);
    // The folded list still shows how many movements it holds, and REC while recording.
    if (count) count.textContent = state.recording ? 'REC' : String(state.movements.length);
    // Rebuild rows only when their content changes, so keyboard focus is kept.
    const key = `${state.selectedId}|${state.movements.map((movement) => movement.name).join()}`;
    if (key === listed) return;
    listed = key;
    rows.replaceChildren(...state.movements.map((movement) => {
      const row = doc.createElement('li');
      const text = doc.createElement('span'), name = doc.createElement('b'), detail = doc.createElement('small');
      name.textContent = movement.name;
      detail.textContent = ` C${movement.camera} · ${(movement.durationMs / 1000).toFixed(1).replace('.', ',')} s`;
      text.append(name, detail);
      const button = (command: string, label: string, title: string) => {
        const element = doc.createElement('button');
        element.type = 'button'; element.textContent = label; element.title = title; element.setAttribute('aria-label', title);
        element.dataset.movementCommand = command; element.dataset.movementName = movement.name;
        return element;
      };
      row.append(text, button('apply', `▶ C${state.selectedId}`, `Appliquer ${movement.name} à C${state.selectedId}`),
        button('broadcast', 'Diffuser', `Diffuser C${state.selectedId} sur les écrans cibles avec ${movement.name}`), button('remove', '×', `Supprimer ${movement.name}`));
      return row;
    }));
  };
  const unsubscribe = actions.subscribe(refresh);
  refresh();
  return () => {
    unsubscribe(); yes?.removeEventListener('click', accept); no?.removeEventListener('click', refuse);
    stop.removeEventListener('click', halt); rows.removeEventListener('click', click);
    prompt.hidden = true; section.hidden = true; rows.replaceChildren();
  };
}
