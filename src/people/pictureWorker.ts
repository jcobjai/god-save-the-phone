import { download } from '../core/download';
import { type PictureDone, type PictureJob, arrange, halve, mipsOf } from './pictures';

const answer = (d: PictureDone, move: Transferable[]): void => (self as unknown as { postMessage(m: PictureDone, t: Transferable[]): void }).postMessage(d, move);

self.onmessage = async (e: MessageEvent<PictureJob>): Promise<void> => {
  const { id, url, detail, packed, halved = 0 } = e.data;
  try {
    // The first row is the bottom one, as the models have it.
    const image = await download(url, async (r) => createImageBitmap(await r.blob(), { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }));
    const c = new OffscreenCanvas(image.width, image.height).getContext('2d', { willReadFrequently: true })!;
    c.drawImage(image, 0, 0);
    const size: [number, number] = [image.width, image.height];
    let px: Uint8Array = new Uint8Array(c.getImageData(0, 0, image.width, image.height).data.buffer);
    // (Let go of now, not when somebody next sweeps: 32 MB a picture, and a phone had several waiting.)
    image.close();
    c.canvas.width = c.canvas.height = 0;
    if (detail) arrange(px, ...size);
    let [w, h] = size;
    for (let i = 0; i < halved; i++, w /= 2, h /= 2) px = halve(px, w, h);
    const mips = mipsOf(px, w, h, detail, packed);
    answer({ id, mips }, mips.data.map((d) => d.buffer));
  } catch (err) {
    console.warn('cast picture:', err);
    answer({ id, mips: null }, []);
  }
};
