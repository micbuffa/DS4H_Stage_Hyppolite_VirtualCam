import { RenderTargetTexture } from '@babylonjs/core/Materials/Textures/renderTargetTexture';
import type { Camera } from '@babylonjs/core/Cameras/camera';
import type { Scene } from '@babylonjs/core/scene';
import { isFilmable } from '../../../domain/rendering/cameraFeed';

/** Size of the still used by the effect gallery thumbnails (16:9, light JPEG). */
export const shotSize = { width: 256, height: 144 } as const;
/** Frames to wait for the materials of the still before giving up. */
const readyFrames = 120;

/**
 * Still images of the numbered cameras for the effect gallery. Each request owns one temporary render target
 * with the same filmable list as the live feeds (no panel, aids or video surfaces), rendered once after the
 * current frame, read back, then released. Unlike BabylonJS screenshot tools, it never re-runs scene.render(),
 * so the frame observers (feeds, transitions, projection) are not triggered twice. Nothing runs between requests.
 */
export function createCameraShots(scene: Scene, cameraOf: (id: number) => Camera | undefined) {
  const afterFrame = () => new Promise<void>((resolve) => { scene.onAfterRenderObservable.addOnce(() => resolve()); });
  return {
    async capture(id: number): Promise<string> {
      const camera = cameraOf(id);
      if (!camera) throw new Error(`Caméra C${id} indisponible.`);
      const texture = new RenderTargetTexture(`gallery-shot-${id}`, { ...shotSize }, scene, { generateMipMaps: false, generateDepthBuffer: true });
      try {
        texture.activeCamera = camera;
        texture.renderParticles = false;
        texture.renderSprites = false;
        texture.clearColor = scene.clearColor.clone();
        texture.renderList = scene.meshes.filter((mesh) => isFilmable(mesh.metadata));
        let rendered = false;
        for (let frame = 0; frame < readyFrames && !rendered; frame++) {
          await afterFrame();
          if (texture.isReadyForRendering()) { texture.render(); rendered = true; }
        }
        if (!rendered) throw new Error(`Image de C${id} non prête.`);
        const pixels = await texture.readPixels();
        if (!pixels) throw new Error(`Lecture de l’image de C${id} impossible.`);
        return toJpeg(new Uint8Array(pixels.buffer, pixels.byteOffset, pixels.byteLength));
      } finally { texture.dispose(); }
    },
  };
}

/** RGBA rows read bottom-up from WebGL, written top-down into a small JPEG data URL. */
function toJpeg(rgba: Uint8Array): string {
  const { width, height } = shotSize;
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('Canvas 2D indisponible.');
  const image = context.createImageData(width, height), row = width * 4;
  for (let y = 0; y < height; y++) image.data.set(rgba.subarray((height - 1 - y) * row, (height - y) * row), y * row);
  context.putImageData(image, 0, 0);
  return canvas.toDataURL('image/jpeg', 0.8);
}
