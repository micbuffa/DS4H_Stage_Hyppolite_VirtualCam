import { isProjectionCommand, runProjectionCommand } from '../../../domain/projection/projectionCommands';
import type { ProjectionFramingActions } from '../../../domain/projection/projectionCommands';

/**
 * Keyboard-accessible companions of the spatial PROJECTION page: native buttons with labels and visible
 * focus, activated by click, Enter or Space. No global shortcut: input fields keep their keys.
 */
export function attachProjectionButtons(document: Document, actions: ProjectionFramingActions & { subscribe(listener: () => void): () => void }): () => void {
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
  const unsubscribe = actions.subscribe(refresh);
  refresh();
  return () => { unsubscribe(); buttons.forEach((button) => button.removeEventListener('click', click)); };
}
