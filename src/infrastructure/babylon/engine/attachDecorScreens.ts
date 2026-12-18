import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { ScreenId } from '../../../domain/direction/screenRouting';
import type { ScreenInfo, DirectorSnapshot } from '../../../application/commands/routingDirector';
import type { ScreenSurface } from '../models/screens/createScreens';
import type { DecorScreenChannel } from '../rendering/createDecorVideoOutputs';

export interface DecorScreensDependencies {
  /** The régie's own screens 1 to 3 (hidden while a decor is loaded): their materials feed decor screens 1 to 3. */
  readonly builtIn: readonly ScreenSurface[];
  /** Panel screen of each decor screen; empty without a decor. */
  readonly channels: () => readonly DecorScreenChannel[];
  readonly hasDecor: () => boolean;
  readonly renderer: { addScreen(screen: ScreenSurface): void; removeScreen(id: ScreenId): void };
  readonly director: { snapshot(): DirectorSnapshot; screenIds(): ScreenId[]; addScreen(screen: ScreenInfo): void; removeScreen(id: ScreenId): void };
  readonly addedScreens: { adoptAs(mesh: AbstractMesh, id: ScreenId, name: string): ScreenId | null; prime(id: ScreenId): void };
}

/**
 * Decor screens on the panel (17 December 2026, user's choice « tous indépendants »). With a decor holding n video
 * screens, the panel shows exactly screens 1…n, named « Écran n », each with its own route:
 * screens 1 to 3 reuse the régie's screens of the same number (their material is lent to the decor screen),
 * screens 4 to 6 are adopted like screens added by other code. The régie's screens beyond n leave the panel and
 * come back, with the image of the lowest screen on air, when a later decor needs them. Without a decor, or with a
 * decor that has no video screen, the panel shows the régie's three screens with their own names.
 * Call `sync()` after every change of decor.
 */
export function attachDecorScreens({ builtIn, channels, hasDecor, renderer, director, addedScreens }: DecorScreensDependencies) {
  const sync = () => {
    const video = hasDecor() ? channels().filter((entry) => entry.channel !== 0) : [];
    const count = video.length;
    for (const screen of builtIn) {
      const id = screen.definition.id, wanted = count === 0 || id <= count;
      const present = director.screenIds().includes(id);
      const name = count === 0 ? screen.definition.name : `Écran ${id}`;
      if (wanted && !present) {
        renderer.addScreen(screen); director.addScreen({ id, name }); addedScreens.prime(id);
      } else if (!wanted && present) {
        renderer.removeScreen(id); director.removeScreen(id);
      } else if (wanted && director.snapshot().screens?.find((entry) => entry.id === id)?.name !== name) {
        director.addScreen({ id, name }); // renamed, its route kept
      }
    }
    for (const entry of video) if (entry.channel > builtIn.length) addedScreens.adoptAs(entry.mesh, entry.channel, `Écran ${entry.channel}`);
  };
  return { sync };
}
