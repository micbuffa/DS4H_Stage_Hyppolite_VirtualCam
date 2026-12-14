import type { DecorVR } from '../application/ports/decorVR';

export function attachVRControls(host: HTMLElement, vr: DecorVR, signal: AbortSignal): void {
  const button = host.querySelector<HTMLButtonElement>('#enter-vr')!;
  const hint = host.querySelector<HTMLElement>('#vr-status')!;
  const help=document.createElement('dialog');help.id='vr-help';help.setAttribute('aria-labelledby','vr-help-title');
  help.innerHTML='<h2 id="vr-help-title">Utiliser la VR avec un casque</h2><p id="vr-help-reason"></p><p>Sur cet ordinateur, vous pouvez créer et modifier les décors avec la souris. Pour les voir en immersion, ouvrez cet atelier dans le navigateur du casque Quest, puis cliquez sur VR.</p><details><summary>Connecter le Quest à ce PC par USB</summary><ol><li>Lancez l’atelier sur le PC et connectez le casque avec un câble USB de données.</li><li>Activez le mode développeur du Quest et acceptez le débogage USB.</li><li>Avec Android Platform Tools installé sur le PC, exécutez <code>adb devices</code>, puis <code id="vr-help-command"></code>.</li><li>Dans Meta Quest Browser, ouvrez <code id="vr-help-url"></code>, puis cliquez sur VR.</li></ol></details><p>Sans casque, une émulation WebXR permet des essais techniques sur PC ; ce navigateur ne la fournit pas automatiquement.</p><form method="dialog"><button class="primary">Continuer sur ordinateur</button></form>';
  const port=location.port||(location.protocol==='https:'?'443':'80');
  help.querySelector('#vr-help-command')!.textContent=`adb reverse tcp:${port} tcp:${port}`;
  const headsetURL=new URL(location.href);
  if(['127.0.0.1','localhost'].includes(headsetURL.hostname))headsetURL.hostname='localhost';
  help.querySelector('#vr-help-url')!.textContent=headsetURL.href;
  const address=document.createElement('p');address.append('Adresse à ouvrir dans le casque : ');
  const addressText=document.createElement('code');addressText.textContent=headsetURL.href;address.append(addressText);
  help.querySelector('details')!.before(address);
  if(!['127.0.0.1','localhost'].includes(location.hostname)){
    help.querySelector('details')!.hidden=true;
    address.append(' · Sur le même réseau Wi-Fi, cette adresse HTTPS peut être ouverte sans câble.');
  }
  host.append(help);
  const unsubscribe = vr.subscribe(state => {
    button.disabled = !['ready', 'active', 'error', 'unsupported'].includes(state.phase);
    button.textContent = state.phase === 'active' ? 'Quitter la VR' : state.phase === 'entering' ? 'Ouverture…' : state.phase==='unsupported'?'VR · connecter un casque':'◉ VR';
    if(state.phase==='unsupported')button.setAttribute('aria-haspopup','dialog');else button.removeAttribute('aria-haspopup');
    button.setAttribute('aria-pressed', String(state.phase === 'active'));
    button.title = state.message; hint.textContent = state.message;
    host.dataset.vr = state.phase;
  });
  button.addEventListener('click', () => {
    if(vr.status.phase==='unsupported'){
      help.querySelector('#vr-help-reason')!.textContent=vr.status.message;
      help.showModal();return;
    }
    void (vr.status.phase === 'active' ? vr.exit() : vr.enter());
  }, { signal });
  signal.addEventListener('abort', ()=>{unsubscribe();help.remove();}, { once: true });
}
