// The app's icon: a white ladder on the accent blue, inside the area a masked icon keeps.
import { crc32, deflateSync } from "node:zlib";

const BLUE = [0x1f, 0x5f, 0xbf] as const;
const WHITE = [0xff, 0xff, 0xff] as const;

/** x, y, width, height, as fractions of the icon's side: two rails and four rungs. */
const LADDER = [
  [0.34, 0.22, 0.06, 0.56],
  [0.6, 0.22, 0.06, 0.56],
  ...[0.3, 0.43, 0.56, 0.69].map((y) => [0.4, y, 0.2, 0.045]),
] as const;

export const ICONS = {
  "apple-touch-icon.png": 180,
  "icon-192.png": 192,
  "icon-512.png": 512,
} as const;

function chunk(type: string, data: Uint8Array): Buffer {
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const out = Buffer.alloc(body.length + 8);
  out.writeUInt32BE(data.length, 0);
  body.copy(out, 4);
  out.writeUInt32BE(crc32(body), body.length + 4);
  return out;
}

/** The icon as an opaque RGB PNG of the given side. */
export function drawIcon(side: number): Buffer {
  const row = side * 3 + 1; // each row starts with its filter byte, 0
  const pixels = Buffer.alloc(row * side);
  const fill = (x0: number, y0: number, w: number, h: number, colour: readonly number[]) => {
    for (let y = Math.round(y0 * side); y < Math.round((y0 + h) * side); y++)
      for (let x = Math.round(x0 * side); x < Math.round((x0 + w) * side); x++)
        pixels.set(colour, y * row + 1 + x * 3);
  };
  fill(0, 0, 1, 1, BLUE);
  for (const [x = 0, y = 0, w = 0, h = 0] of LADDER) fill(x, y, w, h, WHITE);
  const header = Buffer.alloc(13);
  header.writeUInt32BE(side, 0);
  header.writeUInt32BE(side, 4);
  header.set([8, 2], 8); // 8 bits a channel, RGB
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(pixels, { level: 9 })),
    chunk("IEND", new Uint8Array()),
  ]);
}
