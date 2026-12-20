import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makeChunk(type, data) {
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  const combined = Buffer.concat([typeBuf, data]);
  crcBuf.writeUInt32BE(crc32(combined), 0);
  return Buffer.concat([lenBuf, combined, crcBuf]);
}

export function encodePng(width, height, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8;
  ihdr[9] = 6;
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y += 1) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0;
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, rowStart + 1);
  }

  const compressed = zlib.deflateSync(raw, { level: 9 });
  return Buffer.concat([
    signature,
    makeChunk('IHDR', ihdr),
    makeChunk('IDAT', compressed),
    makeChunk('IEND', Buffer.alloc(0)),
  ]);
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const qx = Math.abs(px - cx) - hw + r;
  const qy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function lerp(a, b, t) {
  return a + (b - a) * Math.max(0, Math.min(1, t));
}

function sampleIconPixel(u, v) {
  const outer = sdRoundedBox(u, v, 0.5, 0.5, 0.45, 0.45, 0.22);
  if (outer > 0) return [0, 0, 0, 0];

  const diag = u * 0.5 + v * 0.5;
  let r = lerp(13, 21, diag);
  let g = lerp(18, 30, diag);
  let b = lerp(31, 52, diag);

  // Luminous subtle border
  if (outer > -0.045) {
    const rimT = Math.min(1, (outer + 0.045) / 0.045);
    r = lerp(r, lerp(99, 56, u), 0.42 * rimT);
    g = lerp(g, lerp(102, 189, u), 0.42 * rimT);
    b = lerp(b, lerp(241, 248, u), 0.42 * rimT);
  }

  // Four crop-viewfinder corner brackets (ScreenLingo snipping identity)
  const bMin = 0.23;
  const bMax = 0.77;
  const arm = 0.14;
  const thick = 0.036;

  const corners = [
    sdSegment(u, v, bMin, bMin + arm, bMin, bMin),
    sdSegment(u, v, bMin, bMin, bMin + arm, bMin),
    sdSegment(u, v, bMax - arm, bMin, bMax, bMin),
    sdSegment(u, v, bMax, bMin, bMax, bMin + arm),
    sdSegment(u, v, bMin, bMax - arm, bMin, bMax),
    sdSegment(u, v, bMin, bMax, bMin + arm, bMax),
    sdSegment(u, v, bMax - arm, bMax, bMax, bMax),
    sdSegment(u, v, bMax, bMax, bMax, bMax - arm),
  ];

  const bracketDist = Math.min(...corners) - thick;
  if (bracketDist <= 0) {
    const gt = (u + v) * 0.5;
    r = lerp(129, 56, gt);
    g = lerp(140, 189, gt);
    b = lerp(248, 248, gt);
  }

  // Crisp center 'A' translation glyph
  const aLeft = sdSegment(u, v, 0.37, 0.65, 0.50, 0.34);
  const aRight = sdSegment(u, v, 0.63, 0.65, 0.50, 0.34);
  const aBar = sdSegment(u, v, 0.42, 0.55, 0.58, 0.55);
  const glyphDist = Math.min(aLeft, aRight, aBar) - 0.036;

  if (glyphDist <= 0) {
    r = 248;
    g = 250;
    b = 252;
  }

  return [r, g, b, 255];
}

function renderIcon(size) {
  const samples = 4;
  const rgba = new Uint8Array(size * size * 4);

  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let sr = 0;
      let sg = 0;
      let sb = 0;
      let sa = 0;

      for (let sy = 0; sy < samples; sy += 1) {
        for (let sx = 0; sx < samples; sx += 1) {
          const u = (x + (sx + 0.5) / samples) / size;
          const v = (y + (sy + 0.5) / samples) / size;
          const [r, g, b, a] = sampleIconPixel(u, v);
          sr += r * (a / 255);
          sg += g * (a / 255);
          sb += b * (a / 255);
          sa += a;
        }
      }

      const count = samples * samples;
      const avgA = sa / count;
      const offset = (y * size + x) * 4;
      if (avgA > 0) {
        const norm = avgA / 255;
        rgba[offset] = Math.round(Math.min(255, sr / count / norm));
        rgba[offset + 1] = Math.round(Math.min(255, sg / count / norm));
        rgba[offset + 2] = Math.round(Math.min(255, sb / count / norm));
        rgba[offset + 3] = Math.round(Math.min(255, avgA));
      }
    }
  }

  return encodePng(size, size, rgba);
}

export function generateIcons(outputDir) {
  fs.mkdirSync(outputDir, { recursive: true });
  for (const size of [16, 32, 48, 128]) {
    fs.writeFileSync(path.join(outputDir, `icon${size}.png`), renderIcon(size));
  }
}
