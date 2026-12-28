import { afterEach, describe, expect, it, vi } from 'vitest';
import { shown } from '../src/core/shown';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('loading waits for the bar to be seen, but not for ever (GFX-MAP, step 57)', () => {
  it('goes on after the second frame when frames are being shown', async () => {
    const frames: (() => void)[] = [];
    vi.stubGlobal('requestAnimationFrame', (f: () => void) => frames.push(f));
    let done = false;
    const p = shown(10_000).then(() => void (done = true));
    frames.shift()!();
    await Promise.resolve();
    expect(done).toBe(false);
    frames.shift()!();
    await p;
    expect(done).toBe(true);
  });

  it('goes on anyway in a tab nobody is looking at, where no frame ever comes', async () => {
    vi.useFakeTimers();
    vi.stubGlobal('requestAnimationFrame', () => 0);
    let done = false;
    void shown(100).then(() => void (done = true));
    await vi.advanceTimersByTimeAsync(99);
    expect(done).toBe(false);
    await vi.advanceTimersByTimeAsync(2);
    expect(done).toBe(true);
  });
});
