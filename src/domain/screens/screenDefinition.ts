import { screenLimits } from '../direction/screenRouting';
import type { ScreenId } from '../direction/screenRouting';

/** The video surface lies this far in front of its screen's centre, towards the audience (−Z). */
export const screenSurfaceOffset = 0.24;

export interface ScreenDefinition {
  id: ScreenId;
  name: string;
  width: number;
  height: number;
  position: Readonly<{ x: number; y: number; z: number }>;
}

export function validateScreens(screens: readonly ScreenDefinition[]): void {
  const ids = new Set<number>();
  if (!screens.length || screens.length > screenLimits.max) throw new Error(`De 1 à ${screenLimits.max} écrans sont requis.`);
  for (const screen of screens) {
    if (!Number.isInteger(screen.id) || screen.id < 1 || screen.id > screenLimits.maxId || ids.has(screen.id)) throw new Error('Identifiant écran invalide ou dupliqué.');
    ids.add(screen.id);
    if (!screen.name.trim()) throw new Error('Chaque écran doit avoir un nom.');
    if (![screen.width, screen.height].every((value) => Number.isFinite(value) && value > 0)) throw new Error('Dimensions écran invalides.');
    if (Math.abs(screen.width / screen.height - 16 / 9) > 0.001) throw new Error('Le format écran doit être 16:9.');
    if (!Object.values(screen.position).every(Number.isFinite)) throw new Error('Position écran invalide.');
  }
}
