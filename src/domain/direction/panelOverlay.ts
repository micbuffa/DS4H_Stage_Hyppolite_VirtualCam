import { panelPlacement } from './panelLayout';
import type { Position3 } from '../cameras/cameraDefinition';

/**
 * Director panel shown over the view (addition of 14 December 2026): in the application, the 3D panel follows the
 * observer like a window, hidden at start, opened by its header button and dragged anywhere by its case. Its
 * place is the centre of the panel in normalised view coordinates (−1…1, y up), independent of the window size.
 */
export interface OverlayCenter { readonly x: number; readonly y: number }

export const panelOverlay = {
  /** Distance in front of the observer, beyond its near plane; drawn over the scene in any case. */
  distance: 2,
  /** Panel height, as a share of the view height. */
  heightShare: 0.41,
  /** Default place: bottom right, where the panel stood in the observation view. */
  center: { x: 0.54, y: -0.55 } as OverlayCenter,
  /** Free margin kept around the panel, in normalised coordinates. */
  margin: 0.02,
} as const;

const ratio = panelPlacement.width / panelPlacement.height;
const finite = (value: number) => Number.isFinite(value);

/** Half size of the panel in normalised coordinates, for a view aspect (width / height). */
export function overlayHalfSize(aspect: number): { readonly width: number; readonly height: number } {
  if (!finite(aspect) || aspect <= 0) throw new Error('Format de vue invalide.');
  return { width: panelOverlay.heightShare * ratio / aspect, height: panelOverlay.heightShare };
}

/** Keeps the whole panel inside the view; a panel wider than the view stays centred. */
export function clampOverlay(center: OverlayCenter, aspect: number): OverlayCenter {
  const half = overlayHalfSize(aspect);
  const bound = (value: number, size: number) => {
    const limit = 1 - size - panelOverlay.margin;
    return limit <= 0 ? 0 : Math.max(-limit, Math.min(limit, value));
  };
  return { x: bound(finite(center.x) ? center.x : panelOverlay.center.x, half.width), y: bound(finite(center.y) ? center.y : panelOverlay.center.y, half.height) };
}

/** A drag of (dx, dy) CSS pixels on a view of (width, height) pixels; y grows downwards on screen. */
export function moveOverlay(center: OverlayCenter, dx: number, dy: number, width: number, height: number, aspect = width / height): OverlayCenter {
  if (!(width > 0 && height > 0)) return clampOverlay(center, aspect);
  return clampOverlay({ x: center.x + 2 * dx / width, y: center.y - 2 * dy / height }, aspect);
}

/** Uniform scale of the panel model, and its position in the observer's space, for a vertical FOV in radians. */
export function overlayTransform(center: OverlayCenter, fov: number, aspect: number): { readonly scale: number; readonly position: Position3 } {
  if (!finite(fov) || fov <= 0 || fov >= Math.PI) throw new Error('Champ de vision invalide.');
  const shown = clampOverlay(center, aspect), half = panelOverlay.distance * Math.tan(fov / 2);
  return {
    scale: 2 * half * panelOverlay.heightShare / panelPlacement.height,
    position: [shown.x * half * aspect, shown.y * half, panelOverlay.distance],
  };
}

export function parseOverlayCenter(text: string | null): OverlayCenter | null {
  try {
    const value = JSON.parse(text ?? 'null') as OverlayCenter | null;
    return value && finite(value.x) && finite(value.y) ? { x: value.x, y: value.y } : null;
  } catch { return null; }
}
