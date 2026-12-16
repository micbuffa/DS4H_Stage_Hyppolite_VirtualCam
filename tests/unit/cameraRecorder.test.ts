import { describe, expect, it, vi } from 'vitest';
import { CameraRegistry } from '../../src/domain/cameras/cameraRegistry';
import { createCameraPresets } from '../../src/domain/cameras/cameraPresets';
import { lookAtRotation } from '../../src/domain/cameras/cameraDefinition';
import type { CameraId, Position3 } from '../../src/domain/cameras/cameraDefinition';
import { createMovement, movementPreview, movementPreviewCycle, movementPreviewFrame, movementPreviewViews, movementSample, movementView, nextMovementName, parseMovements, serializeMovements, validateMovement } from '../../src/domain/cameras/cameraMovement';
import { CameraEditor } from '../../src/application/commands/cameraEditor';
import { CameraRecorder } from '../../src/application/commands/cameraRecorder';
import { movementCardSize } from '../../src/infrastructure/browser/movements/attachMovementList';

const presets = createCameraPresets();
const view = (position: Position3, target: Position3, fovDegrees = 50) => ({ pose: { position, rotation: lookAtRotation(position, target) }, fovDegrees });
/** Two metres forward (+Z), one metre up, a turn and a zoom, in one second. */
const start = view([0, 4, -10], [0, 4, 0]), end = view([0, 5, -8], [4, 5, 0], 40);
const movement = createMovement('movement_1', 1, [0, 250, 500, 750, 1000].map((time) => {
  const t = time / 1000;
  return movementSample(5000 + time, view([0, 4 + t, -10 + 2 * t], [4 * t, 4 + t, 0], 50 - 10 * t));
}))!;
const rollOf = ([x, y, z, w]: readonly number[]) => 2 * (x * y + w * z);

describe('recorded movement', () => {
  it('replays exactly on its own starting view', () => {
    expect(movement).toMatchObject({ name: 'movement_1', camera: 1, durationMs: 1000 });
    for (const [time, expected] of [[0, start], [1000, end], [5000, end]] as const) {
      const result = movementView(movement, start, time);
      result.pose.position.forEach((value, i) => expect(value).toBeCloseTo(expected.pose.position[i], 5));
      expect(Math.abs(result.pose.rotation.reduce((sum, value, i) => sum + value * expected.pose.rotation[i], 0))).toBeCloseTo(1, 5);
      expect(result.fovDegrees).toBeCloseTo(expected.fovDegrees, 5);
    }
  });

  it('follows the heading of another camera, stays level and bounded', () => {
    // A camera looking towards −Z: "forward" becomes −Z.
    const other = view([3, 6, 5], [3, 6, -10], 30), result = movementView(movement, other, 1000);
    [3, 7, 3].forEach((value, i) => expect(result.pose.position[i]).toBeCloseTo(value, 5));
    expect(result.fovDegrees).toBeCloseTo(20, 5);
    for (const camera of presets) for (const time of [0, 300, 1000]) expect(Math.abs(rollOf(movementView(movement, camera, time).pose.rotation))).toBeLessThan(1e-5);
    const bounded = movementView(movement, view([0, 25, 24], [0, 25, 25], 22), 1000);
    expect(bounded.pose.position[1]).toBe(25); expect(bounded.pose.position[2]).toBe(25); expect(bounded.fovDegrees).toBe(20);
    expect(() => movementView(movement, other, Number.NaN)).toThrow('non fini');
  });

  it('shortens waits, keeps both ends and ignores a still camera', () => {
    const slow = createMovement('movement_2', 1, [movementSample(0, start), movementSample(9000, end), movementSample(30_000, start)])!;
    expect(slow.durationMs).toBe(1000);
    expect(createMovement('movement_3', 1, [movementSample(0, start), movementSample(500, start)])).toBeNull();
    expect(createMovement('movement_3', 1, [movementSample(0, start), movementSample(1, { ...start, fovDegrees: 45 })])!.durationMs).toBe(500);
    const dense = createMovement('movement_4', 1, Array.from({ length: 601 }, (_, i) => movementSample(i * 10, view([0, 4 + i / 1000, -10], [0, 4, 0]))))!;
    expect(dense.samples.length).toBeLessThanOrEqual(122);
    expect(dense.durationMs).toBe(6000);
  });

  it('numbers, saves and reloads movements, skipping only damaged ones', () => {
    expect(nextMovementName([])).toBe('movement_1');
    expect(nextMovementName([{ ...movement, name: 'movement_7' }])).toBe('movement_8');
    const restored = parseMovements(serializeMovements([movement]));
    expect(restored[0].samples).toHaveLength(movement.samples.length);
    const data = { version: 1, movements: [{ ...movement, samples: [] }, movement, movement, { name: '<b>' }, null] };
    expect(parseMovements(JSON.stringify(data))).toHaveLength(1);
    for (const text of [null, '', '{', '{"version":2}', '[]', 'null']) expect(parseMovements(text)).toEqual([]);
    expect(() => validateMovement({ ...movement, name: 'autre' })).toThrow('Nom');
  });

  it('previews what the recording camera filmed, first and last views included, as a looping flip-book', () => {
    const views = movementPreviewViews(movement);
    expect(views).toHaveLength(movementPreview.frames);
    for (const [result, expected] of [[views[0], start], [views.at(-1)!, end]] as const) {
      result.pose.position.forEach((value, i) => expect(value).toBeCloseTo(expected.pose.position[i], 5));
      expect(result.fovDegrees).toBeCloseTo(expected.fovDegrees, 5);
    }
    const heights = views.map((entry) => entry.pose.position[1]);
    heights.slice(1).forEach((height, i) => expect(height).toBeGreaterThan(heights[i]));
    expect(movementPreviewViews(movement, 2)).toHaveLength(2);
    for (const frames of [0, 1, 2.5]) expect(() => movementPreviewViews(movement, frames)).toThrow('Aperçu');

    expect(movementPreviewCycle({ durationMs: 300 })).toBe(movementPreview.minCycleMs);
    expect(movementPreviewCycle({ durationMs: 3500 })).toBe(3500);
    expect(movementPreviewCycle({ durationMs: 60_000 })).toBe(movementPreview.maxCycleMs);
    const shown = [0, 999, 1000, 1999, 2000, 2500, -500, Number.NaN].map((elapsed) => movementPreviewFrame(movement, elapsed, 4));
    expect(shown).toEqual([0, 1, 2, 3, 0, 1, 3, 0]);
    // Cards shrink as movements are added, down to the size of the effect cards.
    expect([1, 2, 3, 4, 9, 50].map(movementCardSize)).toEqual(['large', 'large', 'medium', 'small', 'small', 'small']);
  });
});

function fixture(stored: string | null = null) {
  const cameras = new CameraRegistry(presets);
  cameras.select(4);
  let now = 0;
  const locked = new Set<CameraId>(), reference: { current?: CameraRecorder } = {};
  const editor = new CameraEditor(cameras, { suspend: vi.fn(), resume: vi.fn() }, (id) => locked.has(id) || !!reference.current?.isPlaying(id));
  const storage = { load: () => stored, save: vi.fn<(text: string) => void>() }, broadcast = vi.fn(async () => undefined);
  const recorder = reference.current = new CameraRecorder({ cameras, editor, storage, now: () => now, isLocked: (id) => locked.has(id), broadcast });
  const camera = (id: number) => cameras.snapshot().cameras.find((entry) => entry.id === id)!;
  const drag = (steps: number, dx: number) => {
    editor.begin();
    for (let i = 0; i < steps; i++) { now += 100; const c = editor.selected(), [x, y, z] = c.pose.position; editor.preview({ ...c.pose, position: [x + dx, y, z] }); }
  };
  const play = (ms: number) => { for (let t = 0; t <= ms; t += 20) { now += 20; recorder.tick(now); } };
  const record = () => { editor.setMode('move'); recorder.accept(); drag(10, 0.1); editor.finish(); editor.escape(); };
  return { cameras, editor, recorder, storage, broadcast, locked, camera, drag, play, record, advance: (ms: number) => { now += ms; recorder.tick(now); }, dispose: () => { recorder.dispose(); editor.dispose(); } };
}

describe('recording and montage', () => {
  it('asks when DÉPLACER or ORIENTER is pressed, and records every event only after a yes', () => {
    const f = fixture();
    expect(f.recorder.snapshot().prompt).toBeNull();
    f.editor.setMode('move'); expect(f.recorder.snapshot()).toMatchObject({ prompt: 4, recording: null });
    f.recorder.refuse(); f.drag(5, 0.1); f.editor.finish(); f.editor.escape();
    expect(f.recorder.snapshot().movements).toEqual([]);
    f.editor.setMode('rotate'); expect(f.recorder.snapshot().prompt).toBe(4);
    // Movements made before answering are kept.
    f.editor.adjustFov(-5); f.recorder.accept(); expect(f.recorder.snapshot()).toMatchObject({ prompt: null, recording: 4 });
    f.editor.setMode('move'); expect(f.recorder.snapshot().prompt).toBeNull();
    f.drag(5, 0.1); f.editor.finish(); f.recorder.stopRecording();
    const [only] = f.recorder.snapshot().movements;
    expect(only).toMatchObject({ name: 'movement_1', camera: 4 });
    expect(only.samples[0].fovDegrees - only.samples.at(-1)!.fovDegrees).toBeCloseTo(5);
    expect(only.samples.at(-1)!.position[0] - only.samples[0].position[0]).toBeCloseTo(0.5);
    expect(f.storage.save).toHaveBeenCalledOnce();
    f.dispose();
  });

  it('ends by itself once the camera stops moving, not before nor during a held drag', () => {
    const f = fixture(); f.editor.setMode('move'); f.recorder.accept();
    // Not started: waiting is unlimited.
    f.play(5000); expect(f.recorder.snapshot().recording).toBe(4);
    // A still but held handle is not the end.
    f.drag(5, 0.1); f.play(4000); expect(f.recorder.snapshot().recording).toBe(4);
    f.editor.finish(); f.play(1200); expect(f.recorder.snapshot().recording).toBe(4);
    // A rotation, an aim or a FOV change within the delay continues the same recording.
    f.editor.setMode('rotate'); f.editor.adjustFov(5); f.play(1200); expect(f.recorder.snapshot().recording).toBe(4);
    f.drag(5, 0.1); f.editor.finish(); f.play(1600);
    expect(f.recorder.snapshot()).toMatchObject({ recording: null, prompt: null, notice: 'movement_1 enregistré.' });
    expect(f.recorder.snapshot().movements).toHaveLength(1); expect(f.editor.snapshot().mode).toBeNull();
    // The tool ended with the recording; the next press asks again.
    f.editor.setMode('move'); expect(f.recorder.snapshot().prompt).toBe(4);
    // A cancelled first gesture does not start the delay.
    f.recorder.accept(); f.drag(3, 0.1); f.editor.cancel(); f.play(3000); expect(f.recorder.snapshot().recording).toBe(4);
    f.drag(3, 0.1); f.editor.finish(); f.play(1600); expect(f.recorder.snapshot().movements.map((entry) => entry.name)).toEqual(['movement_1', 'movement_2']);
    f.dispose();
  });

  it('drops cancelled gestures and still cameras, and stops on Escape or a camera change', () => {
    const f = fixture();
    f.editor.setMode('move'); f.recorder.accept(); f.drag(5, 0.1); f.editor.cancel(); f.editor.escape();
    expect(f.recorder.snapshot()).toMatchObject({ movements: [], notice: 'Aucun mouvement de C4 à enregistrer.' });
    f.editor.setMode('move'); f.recorder.accept(); f.drag(5, 0.1); f.editor.finish(); f.cameras.select(7);
    expect(f.recorder.snapshot().movements.map((entry) => entry.name)).toEqual(['movement_1']);
    expect(f.recorder.snapshot()).toMatchObject({ recording: null, prompt: 7 });
    f.dispose();
  });

  it.each(presets.map((camera) => camera.id))('asks, records and replays on C%i', (id) => {
    const f = fixture(); f.cameras.select(id); f.editor.setMode('move');
    expect(f.recorder.snapshot().prompt).toBe(id);
    f.recorder.accept(); f.drag(10, 0.1); f.editor.finish(); f.editor.setMode('rotate'); f.editor.adjustFov(id === 8 ? -5 : 5); f.editor.escape();
    expect(f.recorder.snapshot().movements).toMatchObject([{ name: 'movement_1', camera: id }]);
    for (const other of presets) {
      f.cameras.select(other.id); const before = f.camera(other.id);
      f.recorder.apply('movement_1'); f.play(3000);
      expect(f.recorder.snapshot().notice).toBe(`movement_1 terminé sur C${other.id}.`);
      expect(Math.hypot(...f.camera(other.id).pose.position.map((value, i) => value - (other.id === id ? presets[id - 1] : before).pose.position[i]))).toBeCloseTo(1, 3);
    }
    f.dispose();
  });

  it('explains why a busy camera cannot be recorded', () => {
    const f = fixture(); f.locked.add(4); f.editor.setMode('move');
    expect(f.recorder.snapshot()).toMatchObject({ prompt: null, error: true, notice: 'C4 est occupée : enregistrement possible à la fin du passage.' });
    f.dispose();
  });

  it('numbers successive recordings', () => {
    const f = fixture(); f.record(); f.record(); f.record();
    expect(f.recorder.snapshot().movements.map((entry) => entry.name)).toEqual(['movement_1', 'movement_2', 'movement_3']);
    f.dispose();
  });

  it('applies a movement to another camera without touching the recorded one, and locks it meanwhile', () => {
    const f = fixture(); f.record(); f.cameras.select(5);
    const c4 = f.camera(4), c5 = f.camera(5);
    f.recorder.apply('movement_1');
    expect(f.recorder.snapshot().playing).toEqual({ name: 'movement_1', camera: 5 });
    expect(f.editor.snapshot().locked).toBe(true);
    expect(() => f.recorder.apply('movement_1')).toThrow('déjà');
    f.play(2000);
    expect(f.recorder.snapshot()).toMatchObject({ playing: null, notice: 'movement_1 terminé sur C5.' });
    expect(Math.hypot(...f.camera(5).pose.position.map((value, i) => value - c5.pose.position[i]))).toBeCloseTo(1, 4);
    expect(f.camera(4)).toEqual(c4);
    expect(f.editor.snapshot().locked).toBe(false);
    f.dispose();
  });

  it('repeats exactly the same movement at every launch, never continuing from the previous end', () => {
    const f = fixture(); const first = f.camera(4); f.record(); const last = f.camera(4);
    const [recorded] = f.recorder.snapshot().movements;
    for (let run = 0; run < 3; run++) {
      f.recorder.apply('movement_1');
      // Back to the recorded start at once, then the recorded views.
      f.camera(4).pose.position.forEach((value, i) => expect(value).toBeCloseTo(first.pose.position[i], 5));
      f.play(recorded.durationMs + 100);
      f.camera(4).pose.position.forEach((value, i) => expect(value).toBeCloseTo(last.pose.position[i], 5));
    }
    f.cameras.select(5); const own = f.camera(5); let end: readonly number[] | undefined;
    for (let run = 0; run < 3; run++) {
      f.recorder.apply('movement_1');
      f.camera(5).pose.position.forEach((value, i) => expect(value).toBeCloseTo(own.pose.position[i], 5));
      if (run === 1) { f.play(300); f.recorder.stopPlayback(); f.recorder.apply('movement_1'); f.camera(5).pose.position.forEach((value, i) => expect(value).toBeCloseTo(own.pose.position[i], 5)); }
      f.play(recorded.durationMs + 100);
      if (end) f.camera(5).pose.position.forEach((value, i) => expect(value).toBeCloseTo(end![i], 5));
      end = f.camera(5).pose.position;
    }
    // Moved by hand: its new place becomes the start.
    f.cameras.updatePose(5, { ...f.camera(5).pose, position: [1, 8, -5] }); f.recorder.apply('movement_1');
    [1, 8, -5].forEach((value, i) => expect(f.camera(5).pose.position[i]).toBeCloseTo(value, 5));
    f.dispose();
  });

  it('broadcasts first, then plays; refuses locked cameras and stops when a passage locks the camera', async () => {
    const f = fixture(); f.record();
    await f.recorder.broadcast('movement_1');
    expect(f.broadcast).toHaveBeenCalledOnce(); expect(f.recorder.snapshot().playing?.camera).toBe(4);
    f.play(200); f.locked.add(4); f.play(40);
    expect(f.recorder.snapshot()).toMatchObject({ playing: null, notice: 'movement_1 arrêté : C4 participe à un passage.' });
    expect(() => f.recorder.apply('movement_1')).toThrow('passage');
    f.locked.clear(); f.broadcast.mockRejectedValueOnce(new Error('C4 indisponible.')); const kept = f.camera(4);
    await expect(f.recorder.broadcast('movement_1')).rejects.toThrow('indisponible');
    expect(f.camera(4)).toEqual(kept);
    expect(f.recorder.snapshot().playing).toBeNull();
    f.dispose();
  });

  it('never catches up hidden time, stops on demand, limits the length and survives storage errors', () => {
    const f = fixture(); f.record();
    f.recorder.apply('movement_1'); f.recorder.tick(10_000); f.recorder.tick(90_000);
    expect(f.recorder.snapshot().playing).not.toBeNull();
    f.recorder.stopPlayback(); expect(f.recorder.snapshot().playing).toBeNull();
    f.storage.save.mockImplementation(() => { throw new Error('quota'); });
    f.recorder.remove('movement_1'); expect(f.recorder.snapshot()).toMatchObject({ movements: [], error: true });
    f.editor.setMode('move'); f.recorder.accept(); f.drag(3, 0.1); f.editor.finish(); f.advance(121_000);
    expect(f.recorder.snapshot().recording).toBeNull(); expect(f.recorder.snapshot().movements).toHaveLength(1);
    f.dispose();
    const restored = fixture(serializeMovements([movement]));
    expect(restored.recorder.snapshot().movements[0].name).toBe('movement_1');
    restored.dispose();
  });
});
