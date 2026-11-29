import { describe, expect, it } from 'vitest';
import {
  healthySource, isSourcePaused, pauseSource, planProfileChange, profileLabel, recoveryNotices, resumeSource, sourceNotices, sourceReason,
} from '../../src/domain/projection/projectionRecovery';
import type { ProfileChangeContext } from '../../src/domain/projection/projectionRecovery';
import { projectionProfiles } from '../../src/domain/rendering/projectionBudget';
import { cadence, emptyDuration, initialMeasures, measure, recordDuration } from '../../src/domain/rendering/projectionMeasures';
import { initialReceiverView, receiverActions, receiverMessages, receiverViewStep } from '../../src/domain/projection/receiverView';
import type { ReceiverView } from '../../src/domain/projection/receiverView';
import { parseDirectorMessage } from '../../src/domain/projection/receiverProtocol';

describe('pauses of the general image (T24)', () => {
  it('is idempotent and explains the most serious pause first', () => {
    const profile = pauseSource(healthySource, 'profile');
    expect(pauseSource(profile, 'profile')).toBe(profile);
    const both = pauseSource(pauseSource(profile, 'hidden'), 'gpu');
    expect(both.pauses).toEqual(['gpu', 'hidden', 'profile']);
    expect(sourceReason(both)).toBe(sourceNotices.gpu);
    const hidden = resumeSource(resumeSource(both, 'gpu'), 'profile');
    expect(sourceReason(hidden)).toBe(sourceNotices.hidden);
    expect(resumeSource(hidden, 'gpu')).toBe(hidden);
    expect(isSourcePaused(resumeSource(hidden, 'hidden'))).toBe(false);
    expect(sourceReason(healthySource)).toBeNull();
    expect(Object.isFrozen(both.pauses)).toBe(true);
    expect(() => pauseSource(healthySource, 'network' as never)).toThrow('inconnue');
  });

  it('never promises a catch-up: every notice says what the public sees', () => {
    expect(sourceNotices.hidden).toContain('suspend le rendu');
    expect(sourceNotices.gpu).toContain('interrompue');
    expect(recoveryNotices.noImage).toContain('arrêtée');
  });
});

describe('projection profile change', () => {
  const context = (overrides: Partial<ProfileChangeContext> = {}): ProfileChangeContext => ({
    current: projectionProfiles.standard, inUse: true, requestPending: false, changing: false, health: healthySource, ...overrides,
  });

  it('rebuilds while the image is used, applies directly otherwise, and keeps the previous profile for rollback', () => {
    expect(planProfileChange('reduced', context())).toEqual({ kind: 'rebuild', profile: projectionProfiles.reduced, previous: projectionProfiles.standard });
    expect(planProfileChange('reduced', context({ inUse: false }))).toEqual({ kind: 'immediate', profile: projectionProfiles.reduced });
    expect(planProfileChange('standard', context())).toEqual({ kind: 'unchanged', profile: projectionProfiles.standard });
  });

  it('refuses during a request, another change or a GPU/hidden pause, and rejects an unknown profile', () => {
    expect(planProfileChange('reduced', context({ requestPending: true }))).toEqual({ kind: 'refused', reason: recoveryNotices.pending });
    expect(planProfileChange('reduced', context({ changing: true }))).toEqual({ kind: 'refused', reason: recoveryNotices.changing });
    expect(planProfileChange('reduced', context({ health: pauseSource(healthySource, 'gpu') }))).toEqual({ kind: 'refused', reason: sourceNotices.gpu });
    expect(planProfileChange('reduced', context({ health: pauseSource(healthySource, 'profile') })).kind).toBe('rebuild');
    expect(() => planProfileChange('4k', context())).toThrow('inconnu');
  });

  it('labels the profile with its real resolution', () => {
    expect(profileLabel(projectionProfiles.standard)).toBe('standard 1280 × 720');
    expect(profileLabel(projectionProfiles.reduced)).toBe('réduit 640 × 360');
  });
});

describe('projection measures', () => {
  it('accumulates durations and counts without mutating the previous state', () => {
    const first = recordDuration(emptyDuration, 100);
    const second = recordDuration(first, 300);
    expect(first).toEqual({ count: 1, lastMs: 100, meanMs: 100, maxMs: 100 });
    expect(second).toEqual({ count: 2, lastMs: 300, meanMs: 200, maxMs: 300 });
    expect(() => recordDuration(first, Number.NaN)).toThrow('invalide');
    expect(() => recordDuration(first, -1)).toThrow('invalide');
    let measures = measure(initialMeasures, { type: 'prepared', ms: 250 });
    measures = measure(measures, { type: 'interrupted' });
    measures = measure(measures, { type: 'recovered', ms: 40 });
    measures = measure(measures, { type: 'profile-changed', ms: 90 });
    measures = measure(measures, { type: 'profile-failed' });
    measures = measure(measures, { type: 'preparation-failed' });
    expect(measures).toMatchObject({ preparation: { count: 1, lastMs: 250 }, recovery: { lastMs: 40 }, profileChange: { lastMs: 90 }, interruptions: 1, failedProfileChanges: 1, failedPreparations: 1 });
    expect(initialMeasures.interruptions).toBe(0);
  });

  it('computes a cadence over a sliding window only', () => {
    const times = Array.from({ length: 61 }, (_, i) => i * 1000 / 30);
    expect(cadence(times, 2000, 2000)).toBeCloseTo(30, 5);
    expect(cadence(times, 2000, 10_000)).toBeNull();
    expect(cadence([5], 2000, 10)).toBeNull();
    expect(() => cadence(times, 0, 1)).toThrow('invalide');
  });
});

describe('receiver page during a paused régie image', () => {
  const playing = (): ReceiverView => ({ phase: 'playing', message: receiverMessages.playing, reconnections: 1 });

  it('hides the frozen video with an explanation and comes back without any new pairing', () => {
    const paused = receiverViewStep(playing(), { type: 'paused', reason: receiverMessages.paused });
    expect(paused).toEqual({ phase: 'paused', message: receiverMessages.paused, reconnections: 1 });
    expect(receiverActions(paused)).toEqual({ code: false, show: false, fullscreen: false, reconnect: false });
    expect(receiverViewStep(paused, { type: 'resumed' })).toEqual({ phase: 'playing', message: receiverMessages.playing, reconnections: 1 });
    // A network loss during the pause is still reported as such.
    expect(receiverViewStep(paused, { type: 'interrupted', reason: 'Réseau perdu.' }).phase).toBe('interrupted');
    expect(receiverViewStep(initialReceiverView, { type: 'paused', reason: 'x' })).toBe(initialReceiverView);
    expect(receiverViewStep(playing(), { type: 'resumed' }).phase).toBe('playing');
  });

  it('accepts only well-formed pause messages from the director', () => {
    expect(parseDirectorMessage({ type: 'paused', reason: 'Image interrompue.' })).toEqual({ type: 'paused', reason: 'Image interrompue.' });
    expect(parseDirectorMessage({ type: 'paused' })).toBeNull();
    expect(parseDirectorMessage({ type: 'paused', reason: 'x'.repeat(301) })).toBeNull();
    expect(parseDirectorMessage({ type: 'resumed', extra: 1 })).toEqual({ type: 'resumed' });
  });
});
