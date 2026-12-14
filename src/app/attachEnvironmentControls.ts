import {environmentOf} from '../../packages/stage-kit/src/domain/decors/environmentDefinition';
import type {EnvironmentDefinition} from '../../packages/stage-kit/src/domain/decors/environmentDefinition';
import type {DecorDocument} from '../domain/decors/decorDocument';
export function attachEnvironmentControls(host:HTMLElement,access:{document():DecorDocument;update(doc:DecorDocument,message?:string):void},signal:AbortSignal){
  const find=<T extends HTMLElement>(id:string)=>host.querySelector<T>('#'+id)!;
  const update=(patch:Partial<EnvironmentDefinition>)=>access.update({...access.document(),environment:{...environmentOf(access.document().environment),...patch}},'Ambiance et éclairage actualisés.');
  host.querySelectorAll<HTMLButtonElement>('[data-environment]').forEach(button=>button.addEventListener('click',()=>update({mode:button.dataset.environment as EnvironmentDefinition['mode']}),{signal}));
  find<HTMLSelectElement>('ground-kind').addEventListener('change',()=>update({ground:find<HTMLSelectElement>('ground-kind').value as EnvironmentDefinition['ground']}),{signal});
  find<HTMLInputElement>('environment-brightness').addEventListener('change',()=>update({brightness:Number(find<HTMLInputElement>('environment-brightness').value)}),{signal});
  find<HTMLSelectElement>('quality-profile').addEventListener('change',()=>update({quality:find<HTMLSelectElement>('quality-profile').value as EnvironmentDefinition['quality']}),{signal});
  return {render(){
    const environment=environmentOf(access.document().environment);
    host.querySelectorAll<HTMLButtonElement>('[data-environment]').forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.environment===environment.mode)));
    find<HTMLSelectElement>('ground-kind').value=environment.ground;find<HTMLInputElement>('environment-brightness').value=String(environment.brightness);
    find('brightness-label').textContent=Math.round(environment.brightness*100)+' %';find<HTMLSelectElement>('quality-profile').value=environment.quality;
    host.dataset.environment=environment.mode;
  }};
}
