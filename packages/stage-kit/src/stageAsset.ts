import { validateDocument } from './domain/decors/decorDocument';
import type { DecorDocument } from './domain/decors/decorDocument';

export interface StageAsset {
  format: 'wam-stage';
  version: 1;
  name: string;
  thumbnail: string;
  include: { performers: boolean; audience: boolean };
  content: DecorDocument;
}

export function validateStageAsset(value: unknown): StageAsset {
  if (!value || typeof value !== 'object') throw new Error('Stage invalide.');
  const a = value as StageAsset;
  if (a.format !== 'wam-stage' || a.version !== 1) throw new Error('Version de stage non prise en charge.');
  if (typeof a.name !== 'string' || !a.name.trim() || a.name.length > 120) throw new Error('Nom de stage invalide.');
  // A self-contained PNG/JPEG or a local asset path; never executable URLs.
  if (typeof a.thumbnail !== 'string' || a.thumbnail.length > 2000000 ||
      !(/^(data:image\/(png|jpeg);base64,[A-Za-z0-9+/=]+)$/.test(a.thumbnail) ||
        /^(\.?\.?\/|\/)?[a-zA-Z0-9_./-]+\.(png|jpe?g|webp)$/.test(a.thumbnail))) {
    throw new Error('Imagette invalide (image locale, PNG ou JPEG).');
  }
  if (!a.include || typeof a.include.performers !== 'boolean' || typeof a.include.audience !== 'boolean') {
    throw new Error('Options de stage invalides.');
  }
  return { format: 'wam-stage', version: 1, name: a.name.trim(), thumbnail: a.thumbnail,
    include: { ...a.include }, content: validateDocument(a.content) };
}

export function createStageAssetDocument(content: DecorDocument, thumbnail: string,
  name = 'Stage Aya', include = { performers: true, audience: false }): StageAsset {
  return validateStageAsset({ format: 'wam-stage', version: 1, name, thumbnail, include, content });
}

export function parseStageAsset(text: string): StageAsset {
  if (text.length > 2200000) throw new Error('Stage trop volumineuse.');
  return validateStageAsset(JSON.parse(text));
}

export function serializeStageAsset(asset: StageAsset): string {
  return JSON.stringify(validateStageAsset(asset), null, 2);
}
