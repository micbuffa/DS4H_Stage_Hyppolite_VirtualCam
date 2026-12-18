import type { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh';
import type { Scene } from '@babylonjs/core/scene';
import type { CameraId } from '../../../domain/cameras/cameraDefinition';
import type { ScreenId } from '../../../domain/direction/screenRouting';
import { addedScreenMark, nextScreenId } from '../../../domain/screens/addedScreen';
import type { ScreenInfo, DirectorSnapshot } from '../../../application/commands/routingDirector';
import type { TransitionInput } from '../../../domain/direction/transitionDefinition';
import type { ScreenSurface } from '../models/screens/createScreens';
import { adoptScreenSurface } from '../models/screens/adoptScreenSurface';

export interface AddedScreensDependencies {
  readonly scene: Scene;
  /** Surfaces of the built-in screens: never adopted twice. */
  readonly builtIn: readonly AbstractMesh[];
  readonly renderer: { addScreen(screen: ScreenSurface): void; removeScreen(id: ScreenId): void };
  readonly director: {
    snapshot(): DirectorSnapshot;
    screenIds(): ScreenId[];
    addScreen(screen: ScreenInfo): void;
    removeScreen(id: ScreenId): void;
    assign(camera: number, targets: readonly number[], settings?: TransitionInput): Promise<void>;
    subscribe(listener: (state: DirectorSnapshot) => void): () => void;
  };
  /** Short notice on the panel. */
  readonly announce?: (message: string, error?: boolean) => void;
}

/** Frames during which a new mesh may still receive its mark (metadata is often set after creation). */
export const markWaitFrames = 300;

/**
 * Screens added by other code (16 December 2026). Any mesh of the scene marked as a video surface
 * (`metadata.category === 'video-surface'`, optional `screenId` and `screenName`) becomes a concert screen:
 * routed by DIFFUSER and the effects, in the sequence orders, on the panel (ÉCRANS CIBLES and routes) and in the
 * projection. It first shows the image of the lowest screen on air. Disposing the mesh removes the screen.
 */
export function attachAddedScreens({ scene, builtIn, renderer, director, announce }: AddedScreensDependencies) {
  const known = new Set<AbstractMesh>(builtIn);
  const adopted = new Map<ScreenId, { mesh: AbstractMesh; release(): void; disposed: ReturnType<AbstractMesh['onDisposeObservable']['addOnce']> }>();
  const watching = new Map<AbstractMesh, number>();
  /** Screens still waiting for their first image (the director was busy when they arrived). */
  const waiting = new Set<ScreenId>();
  let disposed = false;

  const feed = () => {
    if (disposed || !waiting.size) return;
    const state = director.snapshot();
    const busy = state.pending !== null || state.qualityPending || ['preparing', 'transitioning', 'presenting'].includes(state.transition?.phase ?? 'idle');
    if (busy) return;
    const screens = director.screenIds().filter((id) => !waiting.has(id));
    const source = screens.map((id) => state.routes[id]).find((camera): camera is CameraId => camera !== null && camera !== undefined) ?? null;
    const targets = [...waiting].filter((id) => id in state.routes);
    waiting.clear();
    if (source === null || !targets.length) return;
    void director.assign(source, targets, { mode: 'cut' }).catch(() => undefined);
  };

  const remove = (id: ScreenId, notice = true) => {
    const entry = adopted.get(id);
    if (!entry) return;
    adopted.delete(id); waiting.delete(id); known.delete(entry.mesh);
    entry.mesh.onDisposeObservable.remove(entry.disposed);
    renderer.removeScreen(id); director.removeScreen(id); entry.release();
    if (notice && !disposed) announce?.(`Écran ${id} retiré.`);
  };

  /** Adopts a marked mesh (or one given by the decor binding); null when not a screen, already known or over the limit. */
  const adopt = (mesh: AbstractMesh, forced?: { id: ScreenId; name: string }): ScreenId | null => {
    if (disposed || known.has(mesh) || mesh.isDisposed()) return null;
    const mark = forced ?? addedScreenMark(mesh.metadata);
    if (!mark) return null;
    known.add(mesh); watching.delete(mesh);
    let id: ScreenId;
    try { id = nextScreenId(director.screenIds(), mark.id); }
    catch (error) { announce?.(`${error instanceof Error ? error.message : 'Écran refusé.'} « ${mesh.name} » n’est pas branché.`, true); return null; }
    const name = mark.name ?? `Écran ${id}`, surface = adoptScreenSurface(scene, mesh, id, name);
    try { renderer.addScreen(surface); }
    catch (error) { surface.release(); announce?.(error instanceof Error ? error.message : 'Écran refusé.', true); return null; }
    director.addScreen({ id, name });
    const observer = mesh.onDisposeObservable.addOnce(() => remove(id));
    adopted.set(id, { mesh, release: surface.release, disposed: observer });
    announce?.(`Écran ${id} ajouté : prêt pour la diffusion.`);
    waiting.add(id); feed();
    return id;
  };

  const added = scene.onNewMeshAddedObservable.add((mesh) => { if (!known.has(mesh)) watching.set(mesh, 0); });
  // Each frame: newly created meshes may get their mark a little later than their creation.
  const frame = scene.onBeforeRenderObservable.add(() => {
    for (const [mesh, frames] of watching) {
      if (mesh.isDisposed() || frames >= markWaitFrames) watching.delete(mesh);
      else if (adopt(mesh) === null && watching.has(mesh)) watching.set(mesh, frames + 1);
    }
  });
  const unsubscribe = director.subscribe(feed);
  // Meshes made before this attachment.
  for (const mesh of [...scene.meshes]) adopt(mesh);

  return {
    /** Marks and adopts a mesh at once (same rule as the automatic detection). */
    add(mesh: AbstractMesh, name?: string): ScreenId | null {
      mesh.metadata = { ...(typeof mesh.metadata === 'object' && mesh.metadata !== null ? mesh.metadata : {}), category: 'video-surface', ...(name ? { screenName: name } : {}) };
      return adopt(mesh);
    },
    /** A decor screen numbered by the decor binding (screens 4 to 6, 17 December 2026). */
    adoptAs: (mesh: AbstractMesh, id: ScreenId, name: string) => adopt(mesh, { id, name }),
    /** A screen given back to the panel: it shows the image of the lowest screen on air as soon as the régie is free. */
    prime(id: ScreenId) { if (disposed) return; waiting.add(id); feed(); },
    remove: (id: ScreenId) => remove(id),
    added: () => [...adopted.keys()],
    dispose() {
      if (disposed) return;
      unsubscribe();
      scene.onNewMeshAddedObservable.remove(added);
      scene.onBeforeRenderObservable.remove(frame);
      for (const id of [...adopted.keys()]) remove(id, false);
      disposed = true;
      watching.clear();
    },
  };
}
