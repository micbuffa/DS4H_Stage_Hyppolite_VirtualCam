import type { ProjectionSnapshot } from '../commands/projectionController';

/** Two status lines of the dedicated preview board: what is framed, and what the public sees. */
export function projectionLabel(projection?: ProjectionSnapshot): string {
  if (!projection) return 'Projection indisponible\nLocal uniquement';
  const { session, witness, framing, previewReady, notice } = projection;
  const second = notice ?? session.reason ?? witness;
  if (!session.preview) return `Aperçu général désactivé\n${second}`;
  if (!previewReady) return `Préparation de la vue générale…\n${second}`;
  return `Vue générale · FOV ${Math.round(framing.fovDegrees)}°\n${second}`;
}
