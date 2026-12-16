import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture';
import { Texture } from '@babylonjs/core/Materials/Textures/texture';
import type { BaseTexture } from '@babylonjs/core/Materials/Textures/baseTexture';
import type { Scene } from '@babylonjs/core/scene';
import { sliderTrack } from '../../../domain/direction/panelSlider';
export interface PanelLabelStyle { lines: string[]; background: string; color: string; border?: string; large?: boolean; maxCharacters?: number; /** Draws a slider whose thumb is at this fraction (0–1); the lines go on its left. */ slider?: number; accent?: string }
export interface PanelLabel { texture: BaseTexture; draw(style: PanelLabelStyle): void }

export function createPanelLabel(scene: Scene, name: string, width: number, height: number): PanelLabel {
  const texture = new DynamicTexture(name, { width, height }, scene, false, Texture.BILINEAR_SAMPLINGMODE);
  const context = texture.getContext() as CanvasRenderingContext2D;
  return { texture, draw(style) {
    context.fillStyle = style.background; context.fillRect(0, 0, width, height);
    if (style.border) { context.strokeStyle = style.border; context.lineWidth = 6; context.strokeRect(3, 3, width - 6, height - 6); }
    context.fillStyle = style.color; context.textAlign = 'center';
    if (style.slider !== undefined) { drawSlider(context, width, height, style); texture.update(true); return; }
    const lines = style.lines.flatMap((line) => line.split('\n')).flatMap((line) => {
      if (!style.maxCharacters) return [line];
      const wrapped: string[] = [''];
      for (const word of line.split(' ')) {
        if (wrapped.at(-1)!.length + word.length > style.maxCharacters) wrapped.push(word);
        else wrapped[wrapped.length - 1] += `${wrapped.at(-1) ? ' ' : ''}${word}`;
      }
      return wrapped;
    });
    const size = Math.min(height / (lines.length + 0.6), width / Math.max(1, ...lines.map((line) => line.length)) * 1.6);
    const lineHeight = Math.min(height / lines.length, size * 1.3);
    context.font = `${style.large ? 700 : 500} ${Math.floor(size)}px Arial`;
    context.textBaseline = 'middle';
    if (style.large) {
      context.font = `700 ${Math.floor(height * 0.48)}px Arial`;
      context.fillText(lines[0], width / 2, lines.length > 1 ? height * 0.3 : height * 0.5, width - 16);
      context.font = `600 ${Math.floor(height * 0.18)}px Arial`;
      lines.slice(1).forEach((line, index) => context.fillText(line, width / 2, height * (0.65 + index * 0.21), width - 16));
    } else lines.forEach((line, index) => context.fillText(line, width / 2, height / 2 + (index - (lines.length - 1) / 2) * lineHeight, width - 16));
    texture.update(true);
  } };
}

/** Name and value on the left, then a track with its filled part and a round thumb. */
function drawSlider(context: CanvasRenderingContext2D, width: number, height: number, style: PanelLabelStyle): void {
  const fraction = Math.min(1, Math.max(0, style.slider ?? 0));
  const start = width * sliderTrack.start, end = width * sliderTrack.end, y = height / 2, thumb = height * 0.27;
  const lines = style.lines.filter(Boolean);
  context.textBaseline = 'middle';
  lines.forEach((line, index) => {
    context.font = `${index === 0 ? 700 : 500} ${Math.floor(height * (lines.length > 1 ? 0.36 : 0.5))}px Arial`;
    context.fillText(line, start / 2, lines.length > 1 ? height * (0.3 + index * 0.42) : y, start - 20);
  });
  context.lineCap = 'round';
  context.lineWidth = height * 0.14;
  context.strokeStyle = '#0d1820';
  context.beginPath(); context.moveTo(start, y); context.lineTo(end, y); context.stroke();
  const x = start + fraction * (end - start);
  context.strokeStyle = style.accent ?? '#6ee7c4';
  context.beginPath(); context.moveTo(start, y); context.lineTo(x, y); context.stroke();
  context.fillStyle = style.color;
  context.beginPath(); context.arc(x, y, thumb, 0, Math.PI * 2); context.fill();
  context.lineWidth = 4; context.strokeStyle = style.accent ?? '#6ee7c4'; context.stroke();
}
