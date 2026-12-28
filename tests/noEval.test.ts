import { readFileSync, readdirSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

describe('the game makes no code out of words', () => {
  it('since a page that forbids it would stop the game as it loads', () => {
    const files = (readdirSync('src', { recursive: true }) as string[]).filter((f) => f.endsWith('.ts'));
    expect(files.length).toBeGreaterThan(100);
    expect(files.filter((f) => /new Function\(|[^.\w]eval\(/.test(readFileSync(`src/${f}`, 'utf8')))).toEqual([]);
  });
});
