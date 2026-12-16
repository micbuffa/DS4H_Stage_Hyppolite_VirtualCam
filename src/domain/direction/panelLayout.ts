export type PanelButtonId = SequenceButtonId | `camera-${number}` | `screen-${number}` | 'all' | 'broadcast' | 'move' | 'rotate' | 'fov-slider' | 'aim' | 'reset' | 'aids' | 'pause' | 'home' | 'help' | 'transition-page' | 'transition-prev' | 'transition-next' | 'duration-minus' | 'duration-plus' | 'wipe-direction' | 'cancel-transition' | 'grid-size' | 'grid-strength' | 'seed-minus' | 'seed-plus' | 'preview-toggle' | 'preview-test' | 'preview-cancel' | 'travel-point' | 'travel-add' | 'travel-remove' | 'travel-axis' | 'travel-minus' | 'travel-plus' | 'travel-back' | 'travel-cancel' | 'projection-preview' | 'projection-page' | 'projection-output' | 'projection-start' | 'projection-receiver' | 'projection-reject' | ProjectionButtonId;
export type ProjectionButtonId = `projection-${ProjectionCommand}` | 'projection-zoom';
import type { ProjectionCommand } from '../projection/projectionCommands';
export interface PanelButtonDefinition { id: PanelButtonId; x: number; y: number; width: number; height: number }
export type SequenceButtonId = 'sequence-page' | 'sequence-mode' | 'sequence-order' | 'delay-minus' | 'delay-plus' | 'sequence-cancel';
/**
 * Passage commands live in the HTML effect gallery, not on the 3D panel: choice, duration, settings, sequence,
 * travel points and cancellation. `transition-page` opens or closes that gallery.
 */
export const galleryCommandIds: ReadonlySet<PanelButtonId> = new Set<PanelButtonId>(['transition-page', 'transition-prev', 'transition-next', 'duration-minus', 'duration-plus', 'wipe-direction', 'cancel-transition', 'grid-size', 'grid-strength', 'seed-minus', 'seed-plus', 'travel-point', 'travel-add', 'travel-remove', 'travel-axis', 'travel-minus', 'travel-plus', 'travel-back', 'travel-cancel', 'sequence-page', 'sequence-mode', 'sequence-order', 'delay-minus', 'delay-plus', 'sequence-cancel']);
export const panelPlacement = { position: [9.3, 3.6, -12] as const, tilt: 0.35, width: 13, height: 8.2 };
export const previewPlacement = { x: -13.3, screenY: 1.45, width: 3.8 } as const;
/** General projection preview, left of the T16 monitor; same board size. */
export const projectionPreviewPlacement = { x: -17.9, screenY: 1.45, width: 3.8 } as const;
/** Keys of the two optional side boards (off-air monitor and public image), absent from the application. */
export const sideBoardButtons: readonly PanelButtonId[] = ['preview-toggle', 'preview-test', 'preview-cancel', 'projection-preview', 'projection-output', 'projection-start', 'projection-receiver', 'projection-reject'];
/** Key of the editing grid (two columns, five rows). */
const editKey = (id: PanelButtonId, index: number): PanelButtonDefinition => ({ id, x: 1.05 + index % 2 * 3.15, y: 1.25 - Math.floor(index / 2) * 0.84, width: 2.95, height: 0.65 });
/** Key of the PROJECTION grid (three columns, four rows). */
const framingKey = (id: PanelButtonId, index: number): PanelButtonDefinition => ({ id, x: 0.6 + index % 3 * 2.05, y: 0.41 - Math.floor(index / 3) * 0.84, width: 1.9, height: 0.65 });
export const panelButtons: readonly PanelButtonDefinition[] = [
  ...Array.from({ length: 9 }, (_, index) => ({ id: `camera-${index + 1}` as PanelButtonId, x: -5 + index % 3 * 1.8, y: 2.15 - Math.floor(index / 3) * 1.4, width: 1.62, height: 1.22 })),
  ...Array.from({ length: 3 }, (_, index) => ({ id: `screen-${index + 1}` as PanelButtonId, x: 0.6 + index * 2.05, y: 2.3, width: 1.87, height: 0.85 })),
  ...(['all', 'broadcast', 'move', 'rotate', 'aim', 'reset', 'aids', 'pause'] as const).map(editKey),
  // FOV slider: the whole last row, under the keys, like a console fader.
  { id: 'fov-slider', x: 2.625, y: -2.11, width: 6.1, height: 0.65 },
  { id: 'home', x: -4.55, y: -3.55, width: 2.5, height: 0.65 },
  { id: 'help', x: -1.75, y: -3.55, width: 2.5, height: 0.65 },
  { id: 'transition-page', x: 4.2, y: 3.65, width: 3.05, height: 0.5 },
  { id: 'sequence-page', x: 1.05, y: 3.65, width: 2.95, height: 0.5 },
  ...(['sequence-mode', 'sequence-order', 'delay-minus', 'delay-plus', 'sequence-cancel'] as const).map((id, index) => ({ id, x: 1.05 + index % 2 * 3.15, y: 0.41 - Math.floor(index / 2) * 0.84, width: 2.95, height: 0.65 })),
  ...(['transition-prev', 'transition-next', 'duration-minus', 'duration-plus', 'wipe-direction', 'cancel-transition'] as const).map((id, index) => ({ id, x: 1.05 + index % 2 * 3.15, y: 0.41 - Math.floor(index / 2) * 0.84, width: 2.95, height: 0.65 })),
  ...(['grid-size', 'grid-strength', 'seed-minus', 'seed-plus'] as const).map((id, index) => ({ id, x: 1.05 + index % 2 * 3.15, y: 0.41 - Math.floor(index / 2) * 0.84, width: 2.95, height: 0.65 })),
  ...(['travel-point', 'travel-add', 'travel-remove', 'travel-axis', 'travel-minus', 'travel-plus', 'travel-back', 'travel-cancel'] as const).map((id, index) => ({ id, x: 1.05 + index % 2 * 3.15, y: 0.41 - Math.floor(index / 2) * 0.84, width: 2.95, height: 0.65 })),
  ...(['preview-toggle', 'preview-test', 'preview-cancel'] as const).map((id, index) => ({ id, x: previewPlacement.x, y: -0.9 - index * 0.85, width: previewPlacement.width, height: 0.65 })),
  { id: 'projection-preview', x: projectionPreviewPlacement.x, y: -0.9, width: projectionPreviewPlacement.width, height: 0.65 },
  { id: 'projection-output', x: projectionPreviewPlacement.x, y: -1.75, width: projectionPreviewPlacement.width, height: 0.65 },
  { id: 'projection-start', x: projectionPreviewPlacement.x, y: -2.6, width: projectionPreviewPlacement.width, height: 0.65 },
  // Receiver mode (T23): AUTORISER / NOUVEAU CODE and REFUSER, shown only with a receiver session or output.
  { id: 'projection-receiver', x: projectionPreviewPlacement.x - 0.975, y: -3.45, width: 1.85, height: 0.65 },
  { id: 'projection-reject', x: projectionPreviewPlacement.x + 0.975, y: -3.45, width: 1.85, height: 0.65 },
  // PROJECTION page: shares the tab slot of SÉQUENCE (never visible together) and a 3 × 4 grid replacing the edit controls.
  { id: 'projection-page', x: 1.05, y: 3.65, width: 2.95, height: 0.5 },
  ...(['orbit-left', 'orbit-right', 'general', 'orbit-up', 'orbit-down', 'speed'] as const).map((command, index) => framingKey(`projection-${command}`, index)),
  // The four CIBLE keys on one row, then the ZOOM slider on the whole last row, like the FOV slider of the editing page.
  // ZOOM − and ZOOM + stay keyboard commands.
  ...(['target-left', 'target-forward', 'target-back', 'target-right'] as const).map((command, index): PanelButtonDefinition => ({ id: `projection-${command}`, x: 0.36 + index * 1.527, y: -1.27, width: 1.42, height: 0.65 })),
  { id: 'projection-zoom', x: 2.65, y: -2.11, width: 6, height: 0.65 },
];
