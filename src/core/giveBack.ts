/**
 * Step 398: the room of numbers nobody will read again, given back now. Left lying, over a gigabyte of it gathered in some
 * twenty seconds' ride, and the browser swept it up all at once: a frame of 100 to 190 ms. MOBILE (D-055): and 700 MB of it while
 * the game loaded, which a slow phone swept up so late that Safari put the page down first.
 *
 * Only what is all its buffer's own: whatever else reads the same room would find it empty.
 */
export function giveBack(...lists: readonly (ArrayBufferView | null | undefined)[]): void {
  for (const v of lists) if (v && v.byteLength === v.buffer.byteLength) giveBackRoom(v.buffer);
}

/** The same for a whole buffer, whoever looks into it. */
export function giveBackRoom(b: ArrayBufferLike): void {
  // (An older browser has no way to: it sweeps, as before.)
  if (b instanceof ArrayBuffer && b.byteLength > 0) (b as ArrayBuffer & { transfer?: (length: number) => ArrayBuffer }).transfer?.(0);
}
