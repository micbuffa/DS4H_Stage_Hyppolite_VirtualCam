import { isProjectionCommand, runProjectionCommand } from '../../../domain/projection/projectionCommands';
import type { ProjectionFramingActions } from '../../../domain/projection/projectionCommands';
import type { ProjectionOutputActions } from '../../../application/commands/directorPanel';
import { isProjectionPending, isPublic } from '../../../domain/projection/projectionSession';
import type { ProjectionSession } from '../../../domain/projection/projectionSession';
import { physicalConnectionHelp } from '../../../domain/projection/projectionCapabilities';

/**
 * Keyboard-accessible companions of the spatial PROJECTION page: native buttons with labels and visible
 * focus, activated by click, Enter or Space. No global shortcut: input fields keep their keys.
 */
export function attachProjectionButtons(document: Document, actions: ProjectionFramingActions & { subscribe(listener: () => void): () => void }, outputs?: ProjectionOutputActions): () => void {
  const group = document.getElementById('projection-controls');
  if (!group) return () => undefined;
  const buttons = [...group.querySelectorAll<HTMLButtonElement>('button[data-projection-command]')];
  const click = (event: Event) => {
    const command = (event.currentTarget as HTMLButtonElement).dataset.projectionCommand ?? '';
    if (isProjectionCommand(command)) runProjectionCommand(actions, command);
  };
  const speed = buttons.find((button) => button.dataset.projectionCommand === 'speed');
  const refresh = () => {
    if (!speed) return;
    const slow = actions.snapshot().slow;
    speed.setAttribute('aria-pressed', String(slow));
    speed.textContent = slow ? 'Vitesse : lente' : 'Vitesse : normale';
  };
  buttons.forEach((button) => button.addEventListener('click', click));
  const next = document.querySelector<HTMLButtonElement>('[data-projection-output="next"]');
  const toggle = document.querySelector<HTMLButtonElement>('[data-projection-output="toggle"]');
  const status = document.getElementById('projection-output-status');
  const help = document.getElementById('projection-connection-help');
  if (help) help.textContent = physicalConnectionHelp;
  const onNext = () => { void outputs?.next(); };
  // Called directly from the click: the output window opens within the user's activation.
  const onToggle = () => { void outputs?.toggle(); };
  const refreshOutputs = () => {
    if (!outputs) return;
    const state = outputs.snapshot(), session = (actions.snapshot() as { session?: ProjectionSession }).session;
    const active = !!session && (isPublic(session) || isProjectionPending(session) || session.phase === 'interrupted');
    if (next) next.textContent = state.detecting ? 'Détection…' : `Sortie : ${state.selected.label.toLowerCase()}`;
    if (toggle) { toggle.textContent = active ? 'Arrêter la projection' : 'Projeter'; toggle.setAttribute('aria-pressed', String(active)); }
    if (status) status.textContent = state.availability?.message ?? 'Écrans externes non détectés : choisir « Sortie » pour lancer la détection.';
  };
  next?.addEventListener('click', onNext);
  toggle?.addEventListener('click', onToggle);
  const unsubscribe = actions.subscribe(() => { refresh(); refreshOutputs(); });
  const unsubscribeOutputs = outputs?.subscribe(refreshOutputs) ?? (() => undefined);
  refresh(); refreshOutputs();
  return () => {
    unsubscribe(); unsubscribeOutputs();
    next?.removeEventListener('click', onNext); toggle?.removeEventListener('click', onToggle);
    buttons.forEach((button) => button.removeEventListener('click', click));
  };
}
