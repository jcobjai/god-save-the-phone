/**
 * PEOPLE-REAL: pictures packed for the graphics card while the game loads (S3TC), a sixth to a quarter of the room they take
 * unpacked. Fifty-odd people are then about 110 MB there and not 900. Runs in `pictureWorker.ts`; nothing here touches the page.
 */

/** One layer of an array at each size, halving. */
export interface Mips {
  width: number;
  height: number;
  data: Uint8Array<ArrayBuffer>[];
}

const to565 = (r: number, g: number, b: number): number => ((r * 31 + 127) / 255 << 11) | ((g * 63 + 127) / 255 << 5) | ((b * 31 + 127) / 255 | 0);

/** Four colours along the line that best fits sixteen, two bits each, into eight bytes at `o`. */
function colourBlock(px: Uint8Array, at: Int32Array, out: Uint8Array, o: number): void {
  let mr = 0;
  let mg = 0;
  let mb = 0;
  for (let i = 0; i < 16; i++) {
    const p = at[i]!;
    mr += px[p]!;
    mg += px[p + 1]!;
    mb += px[p + 2]!;
  }
  mr /= 16;
  mg /= 16;
  mb /= 16;
  let rr = 0;
  let rg = 0;
  let rb = 0;
  let gg = 0;
  let gb = 0;
  let bb = 0;
  for (let i = 0; i < 16; i++) {
    const p = at[i]!;
    const r = px[p]! - mr;
    const g = px[p + 1]! - mg;
    const b = px[p + 2]! - mb;
    rr += r * r;
    rg += r * g;
    rb += r * b;
    gg += g * g;
    gb += g * b;
    bb += b * b;
  }
  // The longest way through them.
  let x = rr + rg + rb;
  let y = rg + gg + gb;
  let z = rb + gb + bb;
  if (Math.abs(x) + Math.abs(y) + Math.abs(z) < 1e-3) {
    x = rr;
    y = gg;
    z = bb;
  }
  for (let k = 0; k < 3; k++) {
    const u = x * rr + y * rg + z * rb;
    const v = x * rg + y * gg + z * gb;
    const w = x * rb + y * gb + z * bb;
    const l = 1 / (Math.max(Math.abs(u), Math.abs(v), Math.abs(w)) || 1);
    x = u * l;
    y = v * l;
    z = w * l;
  }
  const l = 1 / (Math.hypot(x, y, z) || 1);
  x *= l;
  y *= l;
  z *= l;
  let lo = 1e9;
  let hi = -1e9;
  for (let i = 0; i < 16; i++) {
    const p = at[i]!;
    const d = (px[p]! - mr) * x + (px[p + 1]! - mg) * y + (px[p + 2]! - mb) * z;
    if (d < lo) lo = d;
    if (d > hi) hi = d;
  }
  // A little inside the ends, where most of them are.
  const inset = (hi - lo) / 24;
  lo += inset;
  hi -= inset;
  const c = (v: number): number => Math.min(255, Math.max(0, v));
  let a = to565(c(mr + x * hi), c(mg + y * hi), c(mb + z * hi));
  let b = to565(c(mr + x * lo), c(mg + y * lo), c(mb + z * lo));
  let flip = false;
  if (a < b) {
    [a, b] = [b, a];
    flip = true;
  }
  out[o] = a & 255;
  out[o + 1] = a >> 8;
  out[o + 2] = b & 255;
  out[o + 3] = b >> 8;
  if (a === b) {
    out[o + 4] = out[o + 5] = out[o + 6] = out[o + 7] = 0;
    return;
  }
  const k = 3 / (hi - lo || 1);
  for (let row = 0; row < 4; row++) {
    let bits = 0;
    for (let i = 0; i < 4; i++) {
      const p = at[row * 4 + i]!;
      const d = ((px[p]! - mr) * x + (px[p + 1]! - mg) * y + (px[p + 2]! - mb) * z - lo) * k;
      let q = d < 0.5 ? 0 : d < 1.5 ? 1 : d < 2.5 ? 2 : 3;
      if (flip) q = 3 - q;
      // From the far end: 0 is the first colour, 1 the second, 2 and 3 between them.
      bits |= (q === 3 ? 0 : q === 0 ? 1 : q === 2 ? 2 : 3) << (i * 2);
    }
    out[o + 4 + row] = bits;
  }
}

/** Eight levels of the fourth number, three bits each, into eight bytes at `o`. */
function alphaBlock(px: Uint8Array, at: Int32Array, out: Uint8Array, o: number): void {
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < 16; i++) {
    const v = px[at[i]! + 3]!;
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  out[o] = hi;
  out[o + 1] = lo;
  out.fill(0, o + 2, o + 8);
  if (hi === lo) return;
  const k = 7 / (hi - lo);
  for (let i = 0; i < 16; i++) {
    const s = Math.round((hi - px[at[i]! + 3]!) * k);
    const q = s === 0 ? 0 : s === 7 ? 1 : s + 1;
    const bit = i * 3;
    const byte = o + 2 + (bit >> 3);
    const v = q << (bit & 7);
    out[byte] = out[byte]! | (v & 255);
    if (v > 255) out[byte + 1] = out[byte + 1]! | (v >> 8);
  }
}

/** Four by four pixels a block: 8 bytes each, or 16 with the fourth number kept. */
export function squeeze(px: Uint8Array, width: number, height: number, alpha: boolean): Uint8Array<ArrayBuffer> {
  const size = alpha ? 16 : 8;
  const out = new Uint8Array((width / 4) * (height / 4) * size);
  const at = new Int32Array(16);
  let o = 0;
  for (let y = 0; y < height; y += 4)
    for (let x = 0; x < width; x += 4, o += size) {
      for (let i = 0; i < 16; i++) at[i] = ((y + (i >> 2)) * width + x + (i & 3)) * 4;
      if (alpha) alphaBlock(px, at, out, o);
      colourBlock(px, at, out, alpha ? o + 8 : o);
    }
  return out;
}

/** Half the size each way. */
export function halve(px: Uint8Array, width: number, height: number): Uint8Array<ArrayBuffer> {
  const w = width / 2;
  const h = height / 2;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const a = (y * 2 * width + x * 2) * 4;
      const b = a + width * 4;
      const o = (y * w + x) * 4;
      for (let c = 0; c < 4; c++) out[o + c] = (px[a + c]! + px[a + c + 4]! + px[b + c]! + px[b + c + 4]! + 2) >> 2;
    }
  return out;
}

/** Every size down to the last that is whole blocks. `packed` false: half size, as they are, for a card that cannot read packed ones. */
export function mipsOf(px: Uint8Array, width: number, height: number, alpha: boolean, packed: boolean): Mips {
  if (!packed) return { width: width / 2, height: height / 2, data: [halve(px, width, height)] };
  const out: Mips = { width, height, data: [] };
  for (let [w, h] = [width, height]; ; w /= 2, h /= 2) {
    out.data.push(squeeze(px, w, h, alpha));
    if ((w / 2) % 4 || (h / 2) % 4) return out;
    px = halve(px, w, h);
  }
}

/**
 * The detail picture as the shader reads it. Body and head: one way the surface leans in the fourth number and the other in the
 * second (each kept finer so), what is dyeable cloth in the first and third. Hair, the top third: how much is there, in the fourth.
 */
export function arrange(px: Uint8Array, width: number, height: number): void {
  const hair = Math.round((height * 2) / 3) * width * 4;
  for (let i = 0; i < px.length; i += 4) {
    const over = i >= hair;
    px[i + 3] = over ? px[i + 2]! : px[i]!;
    px[i] = over ? 128 : px[i + 2]!;
    px[i + 1] = over ? 128 : px[i + 1]!;
    px[i + 2] = px[i]!;
  }
}

export interface PictureJob {
  id: number;
  url: string;
  detail: boolean;
  packed: boolean;
  /** MOBILE: halved so many times first. */
  halved?: number;
}
export interface PictureDone {
  id: number;
  mips: Mips | null;
}
