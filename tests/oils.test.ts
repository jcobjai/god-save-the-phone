import { expect, it } from 'vitest';
import { lookOf } from '../src/slice/dining';
import { OILS, caption, oil } from '../src/slice/oils';
import { galleryRoom } from '../src/slice/trades';
import { made, room } from './lib/rooms';

// GFX-MAP, step 640: a gallery's pictures were two or three flat squares, with blank cards beside them and a slab on the desk.
it('a picture is brushed: many colours, inside its frame, and no two subjects alike', () => {
  const means = new Set<string>();
  for (let n = 0; n < OILS; n++) {
    const { parts, tris } = made((k) => oil(k, n, 5, 0, 1.6, -2, 1, 0.8), room(8, 4.2));
    const c = parts[0]!.g.getAttribute('color');
    const seen = new Set(Array.from({ length: c.count }, (_, i) => [c.getX(i), c.getY(i), c.getZ(i)].map((v) => v.toFixed(2)).join()));
    expect(seen.size, `${n}`).toBeGreaterThan(60);
    expect(parts[0]!.b.min.x).toBeGreaterThanOrEqual(-0.5001);
    expect(parts[0]!.b.max.x).toBeLessThanOrEqual(0.5001);
    expect(tris).toBeLessThan(760);
    means.add([0, 1, 2].map((i) => Array.from({ length: c.count }, (_, j) => c.getComponent(j, i)).reduce((a, b) => a + b, 0) / c.count).map((v) => v.toFixed(1)).join());
  }
  expect(means.size).toBeGreaterThanOrEqual(3);
});
it('says something on its card', () => {
  const { parts } = made((k) => caption(k, 3, 0, 1.3, -2), room(8, 4.2));
  const c = parts.flatMap((p) => Array.from(p.g.getAttribute('color').array));
  expect(Math.max(...c) - Math.min(...c)).toBeGreaterThan(0.4);
});
it('and there is a computer on the desk, not a slab', () => {
  const { parts } = made(galleryRoom, { ...room(8, 4.2), look: lookOf('sg:FRAME OF MIND') });
  const desk = parts.filter((p) => p.b.min.y > 0.7 && p.b.max.y < 1.1 && p.b.min.x > 2 && p.b.max.z < -2.9);
  expect(desk.length).toBeGreaterThan(2);
});
