import { describe, it, expect } from 'vitest';
import { createPreset } from '../../packages/stage-kit/src/domain/decors/decorDocument';
import { createConcertAssetDocument } from '../../packages/stage-kit/src/assetComposition';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { createConcertEnvironmentAsset, parseConcertEnvironmentAsset,
  serializeConcertEnvironmentAsset, validateConcertEnvironmentAsset, type ConcertEnvironmentAsset } from '../../packages/stage-kit/src/concertEnvironmentAsset';

const stage = () => createConcertAssetDocument(createPreset('festival'), {
  name: 'Concert 1', thumbnail: 'concert-1.png', scope: 'stage', performers: true, audience: true,
});

describe('concert complet portable', () => {
  it('conserve décors, options, poses caméra et trois affectations dans un seul aller-retour JSON', () => {
    const cameras = createCameraPresets();
    cameras[1].pose.position = [-15, 5, 2]; cameras[1].fovDegrees = 61;
    const asset = createConcertEnvironmentAsset(stage(), cameras);
    asset.routing = [2, 2, null];
    const loaded = parseConcertEnvironmentAsset(serializeConcertEnvironmentAsset(asset));
    expect(loaded).toEqual(asset);
    expect(loaded.stage.content.objects.filter(object => object.kind === 'screen')).toHaveLength(3);
    expect(loaded.stage.include).toMatchObject({ stage: true, performers: true, audience: true });
    expect(loaded.cameras[1]).toMatchObject({ id: 2, fovDegrees: 61, pose: { position: [-15, 5, 2] } });
  });

  it('emploie les mêmes neuf caméras que la régie et copie les données sans conserver de références vivantes', () => {
    const source = stage(), cameras = createCameraPresets();
    const asset = createConcertEnvironmentAsset(source, cameras);
    expect(asset.routing).toEqual([1, 2, 3]); expect(asset.cameras).toHaveLength(9);
    source.content.objects[0].position[0] = 77; cameras[0].pose.position = [9, 9, 9];
    expect(asset.stage.content.objects[0].position[0]).not.toBe(77);
    expect(asset.cameras[0].pose.position).toEqual([0, 9, -21]);
  });

  it.each([
    (asset: ConcertEnvironmentAsset) => ({ ...asset, version: 2 }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, cameras: [] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, cameras: [...asset.cameras, asset.cameras[0]] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, cameras: [{ ...asset.cameras[0], pose: { ...asset.cameras[0].pose, rotation: [0, 0, 0, 0] } }] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, cameras: [{ ...asset.cameras[0], fovDegrees: 300 }] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, cameras: [{ ...asset.cameras[0], pose: null }] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, routing: [1, 99, 2] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, routing: [1, 2] }),
    (asset: ConcertEnvironmentAsset) => ({ ...asset, stage: { ...asset.stage, thumbnail: 'javascript:alert(1)' } }),
  ])('refuse une configuration corrompue avant le rendu', damage => {
    const asset = damage(createConcertEnvironmentAsset(stage()));
    expect(() => validateConcertEnvironmentAsset(asset)).toThrow();
  });

  it('refuse un simple JSON de décor à la place du contrat complet sans perdre silencieusement les caméras', () => {
    expect(() => parseConcertEnvironmentAsset(JSON.stringify(stage()))).toThrow(/concert/);
    expect(() => parseConcertEnvironmentAsset('invalid')).toThrow();
  });
});
