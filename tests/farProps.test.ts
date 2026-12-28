import { describe, expect, it } from 'vitest';
import { MODELS as FAR } from '../src/render/Dressing';
import { TileSoup } from '../src/render/tileSoup';
import { Kit } from '../src/slice/kit';

const N = 80;
type Box = { r: number; y0: number; h: number };
/** The outline of these triangles seen level from azimuth `a`, on an N by N grid over the box. */
function outline(p: ArrayLike<number>, a: number, b: Box, out: Uint8Array): void {
  const c = Math.cos(a);
  const s = Math.sin(a);
  for (let i = 0; i + 8 < p.length; i += 9) {
    const u = [0, 3, 6].map((k) => ((p[i + k]! * c + p[i + k + 2]! * s + b.r) / (2 * b.r)) * N);
    const v = [0, 3, 6].map((k) => ((p[i + k + 1]! - b.y0) / b.h) * N);
    const area = (u[1]! - u[0]!) * (v[2]! - v[0]!) - (u[2]! - u[0]!) * (v[1]! - v[0]!);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = Math.max(0, Math.ceil(Math.min(...v) - 0.5)); y < N && y + 0.5 <= Math.max(...v); y++)
      for (let x = Math.max(0, Math.ceil(Math.min(...u) - 0.5)); x < N && x + 0.5 <= Math.max(...u); x++) {
        const e = (m: number, n: number): number => ((u[n]! - u[m]!) * (y + 0.5 - v[m]!) - (x + 0.5 - u[m]!) * (v[n]! - v[m]!)) * Math.sign(area);
        if (e(0, 1) >= 0 && e(1, 2) >= 0 && e(2, 0) >= 0) out[y * N + x] = 1;
      }
  }
}

/** How much of the near model's outline the far one covers, and how much it covers beyond it, over eight sides. */
async function compare(type: string): Promise<{ filled: number; beyond: number; tris: number }> {
  const { MODELS } = await import('../src/slice/props');
  const k = new Kit();
  MODELS[type]!(k, new Proxy({}, { get: () => 'paint' }) as Record<string, string>);
  const near = k.pack(false).map((p) => p.position);
  const soup = new TileSoup();
  FAR[type]!(soup, 0);
  const far = soup.geometry().getAttribute('position').array;
  const b: Box = { r: 0, y0: 0, h: 0 };
  for (const p of near) for (let i = 0; i < p.length; i += 3) [b.r, b.h] = [Math.max(b.r, Math.hypot(p[i]!, p[i + 2]!)), Math.max(b.h, p[i + 1]!)];
  b.r *= 1.1;
  b.h *= 1.1;
  let [both, nn, ff] = [0, 0, 0];
  for (let q = 0; q < 8; q++) {
    const a = (q / 8) * Math.PI + 0.1;
    const n = new Uint8Array(N * N);
    const f = new Uint8Array(N * N);
    for (const p of near) outline(p, a, b, n);
    outline(far, a, b, f);
    for (let j = 0; j < N * N; j++) [both, nn, ff] = [both + (n[j]! & f[j]!), nn + n[j]!, ff + f[j]!];
  }
  return { filled: both / nn, beyond: (ff - both) / nn, tris: far.length / 9 };
}

const TYPES = ['aboard', 'belisha', 'barrel', 'bay_plate', 'bench', 'bike_rack', 'bin', 'bollard', 'bus_stop', 'cabinet', 'drop_crates', 'drop_kegs', 'fingerpost', 'hire_bike', 'hire_down', 'keepleft', 'lamp', 'lamp1', 'no_entry', 'no_stop', 'no_wait', 'one_way', 'pay_post', 'pedicab_mint', 'phone_box', 'post_box', 'sacks', 'cartons', 'castoff', 'signal', 'stand_blooms', 'stand_books', 'stand_cards', 'stand_fruit', 'stand_sleeves', 'station', 'street_board', 'table', 'wheelie'];

describe("a far prop has the near one's outline (GFX-MAP, step 59)", () => {
  it('fills most of what the near one fills, and little beyond it', async () => {
    const got: Record<string, { filled: number; beyond: number; tris: number }> = {};
    for (const t of TYPES) got[t] = await compare(t);
    for (const t of TYPES) {
      expect(got[t]!.filled, `${t} filled`).toBeGreaterThan(0.85);
      // The rack is a 5 cm pipe: square instead of round is already a quarter more of it.
      expect(got[t]!.beyond, `${t} beyond`).toBeLessThan(t === 'bike_rack' ? 0.3 : 0.15);
      expect(got[t]!.tris, `${t} triangles`).toBeLessThan(t === 'station' ? 800 : t === 'table' || t === 'stand_blooms' || t.startsWith('pedicab') || t.startsWith('hire_') ? 330 : 230);
    }
  });
});
