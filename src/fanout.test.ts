import { describe, expect, it } from 'vitest';
import { fanout } from './fanout.js';

describe('fanout (happy path)', () => {
  it('runs all workers and collects their results', async () => {
    const r = await fanout([1, 2, 3], async (n) => n * 2);
    expect(r.results).toEqual([2, 4, 6]);
    expect(r.errors).toEqual([undefined, undefined, undefined]);
  });

  it('preserves order even when workers complete out of order', async () => {
    const r = await fanout([10, 20, 30], async (n) => {
      await new Promise((res) => setTimeout(res, 30 - n / 5));
      return n;
    });
    expect(r.results).toEqual([10, 20, 30]);
  });
});
