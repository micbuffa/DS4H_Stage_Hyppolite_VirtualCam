import { describe, expect, it } from 'vitest';
import { encodeQr, formatBits, gfMultiply, penalty, qrMaxBytes, reedSolomon } from '../../src/domain/projection/qrCode';
import type { QrMatrix } from '../../src/domain/projection/qrCode';

/** Independent reader used only by the tests: reads format, unmasks, de-interleaves and decodes byte mode. */
const maskRules = [
  (x: number, y: number) => (x + y) % 2 === 0, (_x: number, y: number) => y % 2 === 0, (x: number) => x % 3 === 0, (x: number, y: number) => (x + y) % 3 === 0,
  (x: number, y: number) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0, (x: number, y: number) => (x * y) % 2 + (x * y) % 3 === 0,
  (x: number, y: number) => ((x * y) % 2 + (x * y) % 3) % 2 === 0, (x: number, y: number) => ((x + y) % 2 + (x * y) % 3) % 2 === 0,
];
const blocks: Record<number, [number, number, number]> = { 1: [26, 10, 1], 2: [44, 16, 1], 3: [70, 26, 1], 4: [100, 18, 2], 5: [134, 24, 2], 6: [172, 16, 4] };
const alignment: Record<number, number[]> = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34] };

function functionArea(version: number): boolean[][] {
  const size = version * 4 + 17, area = Array.from({ length: size }, () => new Array<boolean>(size).fill(false));
  const mark = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < size && y < size) area[y][x] = true; };
  for (let i = 0; i < size; i++) { mark(6, i); mark(i, 6); }
  for (const [cx, cy] of [[3, 3], [size - 4, 3], [3, size - 4]]) for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) mark(cx + dx, cy + dy);
  const centres = alignment[version];
  for (const cy of centres) for (const cx of centres) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === centres.at(-1)) || (cx === centres.at(-1) && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) mark(cx + dx, cy + dy);
  }
  for (let i = 0; i < 9; i++) { mark(8, i); mark(i, 8); }
  for (let i = 0; i < 8; i++) { mark(size - 1 - i, 8); mark(8, size - 1 - i); }
  return area;
}

function decode(modules: QrMatrix): { text: string; mask: number; codewords: number[] } {
  const size = modules.length, version = (size - 17) / 4;
  let format = 0;
  for (let i = 0; i <= 5; i++) format |= (modules[i][8] ? 1 : 0) << i;
  format |= (modules[7][8] ? 1 : 0) << 6; format |= (modules[8][8] ? 1 : 0) << 7; format |= (modules[8][7] ? 1 : 0) << 8;
  for (let i = 9; i < 15; i++) format |= (modules[8][14 - i] ? 1 : 0) << i;
  const mask = [...Array(8).keys()].find((candidate) => formatBits(candidate) === format);
  if (mask === undefined) throw new Error('format illisible');
  // Second copy of the format word must match the first one.
  let copy = 0;
  for (let i = 0; i < 8; i++) copy |= (modules[8][size - 1 - i] ? 1 : 0) << i;
  for (let i = 8; i < 15; i++) copy |= (modules[size - 15 + i][8] ? 1 : 0) << i;
  if (copy !== format) throw new Error('copies du format différentes');
  const area = functionArea(version), bits: number[] = [];
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vertical = 0; vertical < size; vertical++) for (let j = 0; j < 2; j++) {
      const x = right - j, y = ((right + 1) & 2) === 0 ? size - 1 - vertical : vertical;
      if (!area[y][x]) bits.push((modules[y][x] !== maskRules[mask](x, y)) ? 1 : 0);
    }
  }
  const raw: number[] = [];
  for (let i = 0; i + 8 <= bits.length; i += 8) raw.push(bits.slice(i, i + 8).reduce((value, bit) => (value << 1) | bit, 0));
  const [total, ecc, count] = blocks[version];
  const shortLength = Math.floor(total / count), shortBlocks = count - total % count;
  const lengths = Array.from({ length: count }, (_, i) => shortLength - ecc + (i < shortBlocks ? 0 : 1));
  const dataBlocks = lengths.map(() => [] as number[]), eccBlocks = lengths.map(() => [] as number[]);
  let k = 0;
  for (let i = 0; i < Math.max(...lengths); i++) lengths.forEach((length, b) => { if (i < length) dataBlocks[b].push(raw[k++]); });
  for (let i = 0; i < ecc; i++) lengths.forEach((_, b) => eccBlocks[b].push(raw[k++]));
  dataBlocks.forEach((block, b) => { if (JSON.stringify(reedSolomon(block, ecc)) !== JSON.stringify(eccBlocks[b])) throw new Error('correction d’erreurs incohérente'); });
  const data = dataBlocks.flat();
  const stream = data.flatMap((byte) => [7, 6, 5, 4, 3, 2, 1, 0].map((shift) => (byte >>> shift) & 1));
  const read = (offset: number, length: number) => stream.slice(offset, offset + length).reduce((value, bit) => (value << 1) | bit, 0);
  if (read(0, 4) !== 0b0100) throw new Error('mode octet attendu');
  const length = read(4, 8);
  const bytes = Uint8Array.from({ length }, (_, i) => read(12 + i * 8, 8));
  return { text: new TextDecoder().decode(bytes), mask, codewords: data };
}

describe('QR code encoder', () => {
  it('computes Reed–Solomon codewords of the reference example (HELLO WORLD, 1-Q)', () => {
    expect(gfMultiply(0x02, 0x80)).toBe(0x1d);
    expect(reedSolomon([32, 91, 11, 120, 209, 114, 220, 77, 67, 64, 236, 17, 236], 13)).toEqual([168, 72, 22, 82, 217, 54, 156, 0, 46, 15, 180, 122, 16]);
  });

  it('produces the standard format words of level M', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7].map((mask) => formatBits(mask).toString(2).padStart(15, '0'))).toEqual([
      '101010000010010', '101000100100101', '101111001111100', '101101101001011',
      '100010111111001', '100000011001110', '100111110010111', '100101010100000',
    ]);
  });

  it('draws finder, timing and dark modules and chooses the smallest version', () => {
    const qr = encodeQr('http://192.168.1.20:8787/#code=123456');
    expect(qr.version).toBe(3);
    expect(qr.size).toBe(29);
    const m = qr.modules;
    for (const [x0, y0] of [[0, 0], [qr.size - 7, 0], [0, qr.size - 7]]) {
      expect([0, 1, 2, 3, 4, 5, 6].every((i) => m[y0][x0 + i] && m[y0 + 6][x0 + i] && m[y0 + i][x0] && m[y0 + i][x0 + 6])).toBe(true);
      expect(m[y0 + 3][x0 + 3]).toBe(true);
      expect(m[y0 + 1][x0 + 1]).toBe(false);
    }
    for (let i = 8; i < qr.size - 8; i++) { expect(m[6][i]).toBe(i % 2 === 0); expect(m[i][6]).toBe(i % 2 === 0); }
    expect(m[qr.size - 8][8]).toBe(true);
    expect(encodeQr('court').version).toBe(1);
  });

  it('round-trips addresses through an independent reader for every mask and version', () => {
    const texts = ['A', 'http://10.0.0.5:8787/#code=000001', 'https://192.168.100.200:65000/#code=987654', 'x'.repeat(60), 'é'.repeat(40), 'y'.repeat(qrMaxBytes)];
    const versions = new Set<number>();
    for (const text of texts) for (let mask = 0; mask < 8; mask++) {
      const qr = encodeQr(text, mask);
      versions.add(qr.version);
      const decoded = decode(qr.modules);
      expect(decoded.mask).toBe(mask);
      expect(decoded.text).toBe(text);
    }
    expect([...versions].sort()).toEqual([1, 3, 4, 5, 6]);
    expect(encodeQr('x'.repeat(30)).version).toBe(3);
  });

  it('selects the mask of lowest penalty and refuses invalid input', () => {
    const text = 'http://192.168.1.20:8787/#code=123456';
    const best = encodeQr(text);
    for (let mask = 0; mask < 8; mask++) expect(penalty(encodeQr(text, mask).modules)).toBeGreaterThanOrEqual(penalty(best.modules));
    expect(() => encodeQr('')).toThrow('vide');
    expect(() => encodeQr('z'.repeat(qrMaxBytes + 1))).toThrow('trop longue');
    expect(() => encodeQr('a', 8)).toThrow('Masque');
    expect(Object.isFrozen(best.modules)).toBe(true);
  });
});
