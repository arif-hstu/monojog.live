// Turns a camera frame into a soft, dithered two-tone "print" that shows posture, desk and light
// but never a face, skin or detail. Runs on the server so a modified client cannot skip it.
// Nothing is written anywhere: input and output live only in memory.
import sharp from "sharp";

export const SNAP_W = 96;
export const SNAP_H = 72;
const BLUR_SIGMA = 1.6; // ~1.7% of the width: removes facial features entirely
// Five tones from deep ink green to paper. Luminance only, so skin and fabric look the same.
const PALETTE: [number, number, number][] = [
  [20, 44, 39],
  [38, 90, 79],
  [72, 140, 122],
  [160, 196, 180],
  [243, 236, 221],
];
// 4x4 ordered (Bayer) dither: gives the printed texture.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

sharp.concurrency(1); // shared server: keep image work on one thread
sharp.cache(false);

export async function stylize(input: Buffer): Promise<Buffer> {
  const { data } = await sharp(input, { limitInputPixels: 640 * 480, failOn: "error" })
    .rotate()
    .resize(SNAP_W, SNAP_H, { fit: "cover" })
    .grayscale()
    .toColourspace("b-w")
    .blur(BLUR_SIGMA)
    .normalise()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const L = PALETTE.length;
  const out = Buffer.alloc(SNAP_W * SNAP_H * 3);
  for (let y = 0; y < SNAP_H; y++) {
    for (let x = 0; x < SNAP_W; x++) {
      const i = y * SNAP_W + x;
      const v = (data[i] / 256) * L + (BAYER[(y % 4) * 4 + (x % 4)] / 16 - 0.5) * 0.9;
      out.set(PALETTE[Math.max(0, Math.min(L - 1, Math.floor(v)))], i * 3);
    }
  }
  return sharp(out, { raw: { width: SNAP_W, height: SNAP_H, channels: 3 } })
    .png({ palette: true, colours: L, compressionLevel: 9 })
    .toBuffer();
}
