import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  chooseRecordingType, formatElapsed, maxRecordingMs, recordButtonLabel, recorderVisible, recordingFileName,
} from '../../src/domain/projection/projectionRecording';
import { createProjectionRecorder, recorderMessages } from '../../src/infrastructure/browser/projection/createProjectionRecorder';
import type { GeneralFrame } from '../../src/infrastructure/babylon/rendering/createGeneralView';

describe('projection recording rules', () => {
  it('names the file by local date and time, sortable and safe on every file system', () => {
    expect(recordingFileName(new Date(2026, 11, 15, 9, 5, 3), 'webm')).toBe('projection-2026-12-15_09-05-03.webm');
    expect(recordingFileName(new Date(2026, 0, 2, 23, 59, 59), 'mp4')).toBe('projection-2026-01-02_23-59-59.mp4');
    expect(() => recordingFileName(new Date(Number.NaN), 'webm')).toThrow('invalide');
  });

  it('formats the elapsed time and the short button labels', () => {
    expect([0, 7_900, 750_000, 3_723_000, -5, Number.NaN].map(formatElapsed)).toEqual(['0:00', '0:07', '12:30', '1:02:03', '0:00', '0:00']);
    expect(recordButtonLabel('idle', 0)).toBe('● Enregistrer');
    expect(recordButtonLabel('recording', 65_000)).toBe('■ 1:05');
    expect(recordButtonLabel('saving', 65_000)).toBe('Sauvegarde…');
    expect(maxRecordingMs).toBe(1_800_000);
  });

  it('picks the best video format the browser can encode', () => {
    expect(chooseRecordingType(() => true)).toEqual({ mimeType: 'video/webm;codecs=vp9', extension: 'webm' });
    expect(chooseRecordingType((type) => type === 'video/webm')).toEqual({ mimeType: 'video/webm', extension: 'webm' });
    expect(chooseRecordingType((type) => type === 'video/mp4')?.extension).toBe('mp4');
    expect(chooseRecordingType(() => false)).toBeNull();
    expect(chooseRecordingType(() => { throw new Error('no'); })).toBeNull();
  });

  it('shows the widget with the projection, while saving, and afterwards to replay', () => {
    expect(recorderVisible({ projecting: false, phase: 'idle', hasRecording: false })).toBe(false);
    expect(recorderVisible({ projecting: true, phase: 'idle', hasRecording: false })).toBe(true);
    expect(recorderVisible({ projecting: false, phase: 'saving', hasRecording: false })).toBe(true);
    expect(recorderVisible({ projecting: false, phase: 'idle', hasRecording: true })).toBe(true);
  });
});

describe('projection recorder', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function setup(options: { supported?: boolean; data?: string; manualFrames?: boolean } = {}) {
    let time = 1_000;
    const track = { stop: vi.fn(), ...(options.manualFrames === false ? {} : { requestFrame: vi.fn() }) };
    const stream = { getVideoTracks: () => [track], getTracks: () => [track] };
    const contexts: { setTransform: ReturnType<typeof vi.fn>; drawImage: ReturnType<typeof vi.fn>; putImageData: ReturnType<typeof vi.fn> }[] = [];
    const captureStream = vi.fn<(fps: number) => typeof stream>(() => stream);
    const doc = {
      defaultView: { setInterval, clearInterval },
      createElement: () => {
        const context = { setTransform: vi.fn(), drawImage: vi.fn(), putImageData: vi.fn(), createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) };
        contexts.push(context);
        return { width: 0, height: 0, getContext: () => context, captureStream };
      },
    } as unknown as Document;
    let frameListener: ((frame: GeneralFrame) => void) | null = null;
    const stopFrames = vi.fn(() => { frameListener = null; });
    const view = { readFrames: vi.fn((listener: (frame: GeneralFrame) => void) => { frameListener = listener; return stopFrames; }) };
    const recorders: { state: string; start: ReturnType<typeof vi.fn>; stop(): void; ondataavailable: ((event: { data: Blob }) => void) | null; onstop: (() => void) | null; onerror: (() => void) | null }[] = [];
    const createRecorder = vi.fn((...call: [MediaStream, string]) => { void call;
      const recorder = {
        state: 'inactive', ondataavailable: null as ((event: { data: Blob }) => void) | null, onstop: null as (() => void) | null, onerror: null as (() => void) | null,
        start: vi.fn(() => { recorder.state = 'recording'; }),
        stop() { recorder.state = 'inactive'; recorder.ondataavailable?.({ data: new Blob([options.data ?? 'video']) }); recorder.onstop?.(); },
      };
      recorders.push(recorder);
      return recorder;
    });
    const save = vi.fn(), revokeUrl = vi.fn();
    let urls = 0;
    const recorder = createProjectionRecorder({
      document: doc, view, framesPerSecond: () => 30, now: () => time, isTypeSupported: () => options.supported ?? true,
      createRecorder, save, createUrl: () => `blob:take-${++urls}`, revokeUrl,
    });
    return { recorder, view, stopFrames, track, contexts, createRecorder, captureStream, save, revokeUrl, recorders, frame: (frame: GeneralFrame) => frameListener?.(frame), advance: (ms: number) => { time += ms; vi.advanceTimersByTime(ms); } };
  }

  it('records the projected frames, flipped like the public window, then saves the video on the computer', () => {
    const f = setup(), seen = vi.fn();
    f.recorder.subscribe(seen);
    f.recorder.start();
    expect(f.recorder.snapshot()).toMatchObject({ phase: 'recording', elapsedMs: 0, last: null });
    expect(f.view.readFrames).toHaveBeenCalledWith(expect.any(Function), 30);
    expect(f.createRecorder.mock.calls[0][1]).toBe('video/webm;codecs=vp9');
    expect(f.captureStream).toHaveBeenCalledWith(0);
    f.frame({ data: new Uint8Array(4 * 2 * 4), width: 4, height: 2, sequence: 1 });
    const visible = f.contexts[0];
    expect(visible.setTransform).toHaveBeenCalledWith(1, 0, 0, -1, 0, 2);
    expect(visible.drawImage).toHaveBeenCalledTimes(1);
    expect(f.track.requestFrame).toHaveBeenCalledTimes(1);
    f.advance(2_500);
    expect(f.recorder.snapshot().elapsedMs).toBe(2_500);
    f.recorder.stop();
    expect(f.stopFrames).toHaveBeenCalled();
    expect(f.track.stop).toHaveBeenCalled();
    const [blob, name] = f.save.mock.calls[0] as [Blob, string];
    expect(blob.size).toBe(5); expect(blob.type).toBe('video/webm');
    expect(name).toMatch(/^projection-\d{4}-\d{2}-\d{2}_\d{2}-\d{2}-\d{2}\.webm$/);
    expect(f.recorder.snapshot()).toMatchObject({ phase: 'idle', error: false, message: recorderMessages.saved, last: { name, url: 'blob:take-1', bytes: 5, durationMs: 2_500 } });
    expect(seen).toHaveBeenCalled();
    // A second take replaces the replayable one.
    f.recorder.start(); f.recorder.stop();
    expect(f.revokeUrl).toHaveBeenCalledWith('blob:take-1');
    expect(f.recorder.snapshot().last?.url).toBe('blob:take-2');
  });

  it('falls back to a timed capture when single frames cannot be requested', () => {
    const f = setup({ manualFrames: false });
    f.recorder.start();
    expect(f.captureStream.mock.calls.map((call) => call[0])).toEqual([0, 30]);
    expect(f.recorder.snapshot().phase).toBe('recording');
  });

  it('explains an unsupported browser, an empty take and a browser failure, without saving anything', () => {
    const unsupported = setup({ supported: false });
    unsupported.recorder.start();
    expect(unsupported.recorder.snapshot()).toMatchObject({ phase: 'idle', error: true, message: recorderMessages.unsupported });
    expect(unsupported.view.readFrames).not.toHaveBeenCalled();
    const empty = setup({ data: '' });
    empty.recorder.start(); empty.recorder.stop();
    expect(empty.save).not.toHaveBeenCalled();
    expect(empty.recorder.snapshot()).toMatchObject({ phase: 'idle', error: true, message: recorderMessages.empty, last: null });
    const broken = setup();
    broken.recorder.start(); broken.recorders[0].onerror?.();
    expect(broken.recorder.snapshot()).toMatchObject({ phase: 'idle', error: true, message: recorderMessages.failed });
    expect(broken.stopFrames).toHaveBeenCalled();
  });

  it('stops and saves by itself at the maximum duration, and ignores repeated commands', () => {
    const f = setup();
    f.recorder.stop();
    expect(f.save).not.toHaveBeenCalled();
    f.recorder.start(); f.recorder.start();
    expect(f.createRecorder).toHaveBeenCalledTimes(1);
    f.advance(maxRecordingMs + 250);
    expect(f.save).toHaveBeenCalledTimes(1);
    expect(f.recorder.snapshot().phase).toBe('idle');
  });

  it('releases the take and the frames on dispose', () => {
    const f = setup();
    f.recorder.start(); f.recorder.dispose();
    expect(f.stopFrames).toHaveBeenCalled();
    expect(f.save).not.toHaveBeenCalled();
    expect(f.recorder.snapshot()).toMatchObject({ phase: 'idle', last: null });
  });
});
