export interface NoticeAction { label: string; run(): void }

/** Persistent, visible feedback for actions whose result otherwise stays below the canvas. */
export function createActionNotice(host: HTMLElement, signal: AbortSignal) {
  const notice = document.createElement('section');
  notice.id = 'action-notice'; notice.hidden = true;
  notice.setAttribute('role', 'status'); notice.setAttribute('aria-live', 'polite');
  const heading = document.createElement('strong');
  const body = document.createElement('p');
  const actions = document.createElement('div'); actions.className = 'notice-actions';
  const dismiss = document.createElement('button'); dismiss.textContent = 'Fermer';
  dismiss.addEventListener('click', () => { notice.hidden = true; }, { signal });
  notice.append(heading, body, actions, dismiss); host.append(notice);
  signal.addEventListener('abort', () => notice.remove(), { once: true });
  return {
    show(title: string, text: string, options: { error?: boolean; actions?: NoticeAction[] } = {}) {
      heading.textContent = title; body.textContent = text;
      notice.dataset.state = options.error ? 'error' : 'success';
      notice.setAttribute('role', options.error ? 'alert' : 'status');
      actions.replaceChildren();
      for (const action of options.actions ?? []) {
        const button = document.createElement('button'); button.textContent = action.label;
        button.addEventListener('click', action.run, { signal }); actions.append(button);
      }
      notice.hidden = false;
    },
  };
}
