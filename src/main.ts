import './style.css';
import { createApplication } from './app/createApplication';
import { createBrowserHost } from './app/browserHost';
import { attachDraggablePanel } from './infrastructure/browser/attachDraggablePanel';
import { createBabylonRuntime } from './infrastructure/babylon/engine/createBabylonRuntime';

const canvas = document.querySelector<HTMLCanvasElement>('#renderCanvas');
const status = document.querySelector<HTMLParagraphElement>('#status');
const feedStatus = document.querySelector<HTMLParagraphElement>('#feed-status');
if (!canvas || !status) throw new Error('Le canvas ou la zone de statut est absent.');

try {
  // Receiver mode: the local service (`npm run receiver`) is only contacted when projecting to a device.
  const receiverService = import.meta.env.VITE_RECEIVER_SERVICE as string | undefined;
  const app = createApplication(() => createBabylonRuntime(canvas, undefined, receiverService ? { receiverService } : {}), createBrowserHost(window));
  const panel = document.querySelector<HTMLElement>('#state-panel');
  const detachPanel = panel ? attachDraggablePanel(panel, () => window.localStorage) : () => undefined;
  canvas.focus({ preventScroll: true });
  let detached = false;
  status.textContent = 'Préparation des shaders et du rendu…';
  app.ready.then(() => {
    if (detached) return;
    status.textContent = 'WebGL2 · Prêt à explorer';
    status.dataset.state = 'ready';
  }).catch((error: unknown) => {
    if (detached) return;
    status.textContent = error instanceof Error ? error.message : 'La préparation du rendu a échoué.';
    status.dataset.state = 'error';
    if (feedStatus) feedStatus.textContent = 'Flux indisponible · Rechargez la page.';
  });
  import.meta.hot?.dispose(() => { detached = true; detachPanel(); app.dispose(); });
} catch (error) {
  status.textContent = error instanceof Error ? error.message : 'La vue 3D est indisponible.';
  status.dataset.state = 'error';
  if (feedStatus) feedStatus.textContent = 'Flux indisponible · Rechargez la page.';
}
