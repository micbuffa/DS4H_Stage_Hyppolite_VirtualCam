import { availableTransitionModes, transitionNames } from './basicTransitions';

export type AvailableTransitionMode = typeof availableTransitionModes[number];
export type TransitionFamily = 'Essentiels' | 'Grilles' | 'Graphiques' | 'Trajet';

export interface TransitionCatalogEntry {
  readonly mode: AvailableTransitionMode;
  readonly name: string;
  readonly family: TransitionFamily;
  /** One sentence for the director: what the audience sees between camera A and camera B. */
  readonly description: string;
}

const details: Record<AvailableTransitionMode, Pick<TransitionCatalogEntry, 'family' | 'description'>> = {
  cut: { family: 'Essentiels', description: 'B remplace A instantanément.' },
  dissolve: { family: 'Essentiels', description: 'A s’efface pendant que B apparaît par transparence.' },
  'dip-black': { family: 'Essentiels', description: 'A descend au noir, puis B en sort.' },
  wipe: { family: 'Essentiels', description: 'B glisse depuis un bord et recouvre A.' },
  'rolling-cubes': { family: 'Grilles', description: 'Des blocs tournent d’un quart de tour pour montrer B.' },
  mosaic: { family: 'Grilles', description: 'B se révèle case par case, par petits fondus.' },
  'grid-morph': { family: 'Grilles', description: 'Chaque case se déforme pendant le remplacement.' },
  glitch: { family: 'Graphiques', description: 'Des bandes horizontales se décalent pendant le mélange.' },
  zoom: { family: 'Graphiques', description: 'Les images se rapprochent autour de leur centre.' },
  'luma-wipe': { family: 'Graphiques', description: 'B apparaît d’abord dans les zones claires d’un masque.' },
  split: { family: 'Graphiques', description: 'A et B côte à côte, puis B prend tout l’écran.' },
  'virtual-travel': { family: 'Trajet', description: 'Un point de vue se déplace en 3D de A jusqu’à B.' },
};

/** Every passage offered by the panel, in the order of EFFET SUIVANT. */
export const transitionCatalog: readonly TransitionCatalogEntry[] = availableTransitionModes.map((mode) => ({ mode, name: transitionNames[mode]!, ...details[mode] }));

export function isAvailableTransitionMode(value: unknown): value is AvailableTransitionMode {
  return typeof value === 'string' && (availableTransitionModes as readonly string[]).includes(value);
}
