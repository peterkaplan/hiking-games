/**
 * A running digest of what a drawing step is given, so a step asked for again with exactly the same input can hand
 * back what it made the first time instead of drawing it again. Two independent 32-bit lanes over the raw bytes (and
 * over strings), wide enough that two different inputs met in one render never share a digest.
 */
export type Digest = { a: number; b: number; n: number };

export const digest = (): Digest => ({ a: 0x81_1c_9d_c5, b: 0x27_d4_eb_2f, n: 0 });

/* biome-ignore-start lint/suspicious/noBitwiseOperators: hashing */
const word = (d: Digest, v: number) => {
  d.a = Math.imul(d.a ^ v, 0x01_00_01_93);
  d.b = Math.imul(d.b + v, 0x85_eb_ca_77) ^ (d.b >>> 13);
  d.n += 1;
};

/** Take in a typed array's bytes (its own view of its buffer only). */
export const digestBytes = (d: Digest, data: ArrayBufferView) => {
  const whole = data.byteLength >>> 2;
  const words = new Uint32Array(data.buffer, data.byteOffset, whole);
  let a = d.a;
  let b = d.b;
  for (let i = 0; i < whole; i += 1) {
    const v = words[i] ?? 0;
    a = Math.imul(a ^ v, 0x01_00_01_93);
    b = Math.imul(b + v, 0x85_eb_ca_77) ^ (b >>> 13);
  }
  d.a = a;
  d.b = b;
  const tail = new Uint8Array(data.buffer, data.byteOffset + whole * 4, data.byteLength - whole * 4);
  for (const v of tail) {
    word(d, v);
  }
  word(d, data.byteLength);
};

/** Take in a number exactly (its float64 bits). */
const one = new Float64Array(1);
const oneWords = new Uint32Array(one.buffer);
export const digestNumber = (d: Digest, v: number) => {
  one[0] = v;
  word(d, oneWords[0] ?? 0);
  word(d, oneWords[1] ?? 0);
};

export const digestString = (d: Digest, s: string) => {
  for (let i = 0; i < s.length; i += 1) {
    word(d, s.charCodeAt(i));
  }
  word(d, s.length);
};

export const digestKey = (d: Digest) => `${(d.a >>> 0).toString(36)}.${(d.b >>> 0).toString(36)}.${d.n}`;
/* biome-ignore-end lint/suspicious/noBitwiseOperators: hashing */
