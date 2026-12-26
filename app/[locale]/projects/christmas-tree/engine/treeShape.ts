// Particle layouts for the Christmas tree, as plain typed arrays. No Three.js here,
// so the shapes are deterministic (seeded) and unit-tested.
//
// World units: the tree stands from y = -5 (base) to y = 5 (tip), base radius 4.

export const TREE = { bottom: -5, top: 5, radius: 4 } as const;

export type ParticleSet = {
  count: number;
  positions: Float32Array; // xyz
  scatter: Float32Array;   // xyz — where each particle flies to when the tree bursts
  colors: Float32Array;    // rgb, 0–1
  sizes: Float32Array;     // base point size
  phases: Float32Array;    // 0–1, de-synchronises twinkle and sway
};

/** Small, fast, seedable PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type RGB = [number, number, number];
const hex = (h: number): RGB => [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255];

// WebGL colours (not CSS): needles, garland and ornaments.
const GREENS = [0x1f8a4c, 0x2fb36a, 0x4ad08a, 0x177a48, 0x6fe3a8].map(hex);
const ORNAMENTS = [0xffd166, 0xff5d73, 0xf7f7ff, 0x7cc8ff, 0xffa64d].map(hex);
const GOLD = hex(0xffd166);
const SNOW = hex(0xeef6ff);

function alloc(count: number): ParticleSet {
  return {
    count,
    positions: new Float32Array(count * 3),
    scatter: new Float32Array(count * 3),
    colors: new Float32Array(count * 3),
    sizes: new Float32Array(count),
    phases: new Float32Array(count),
  };
}

function put(s: ParticleSet, i: number, p: [number, number, number], c: RGB, size: number, phase: number, scatter: [number, number, number]) {
  s.positions.set(p, i * 3);
  s.colors.set(c, i * 3);
  s.scatter.set(scatter, i * 3);
  s.sizes[i] = size;
  s.phases[i] = phase;
}

/** A random point in a ball, biased outwards so a burst reads as a cloud, not a blob. */
function inBall(r: () => number, radius: number): [number, number, number] {
  const u = r() * 2 - 1;
  const theta = r() * Math.PI * 2;
  const rad = radius * Math.cbrt(0.25 + 0.75 * r());
  const s = Math.sqrt(1 - u * u);
  return [rad * s * Math.cos(theta), rad * u + 1, rad * s * Math.sin(theta)];
}

/** Radius of the cone at height y. */
export function coneRadius(y: number): number {
  const f = (y - TREE.bottom) / (TREE.top - TREE.bottom);
  return TREE.radius * (1 - Math.min(Math.max(f, 0), 1));
}

/**
 * The tree body: needles filling a cone (denser near the surface, more of them
 * towards the wide bottom), sparse bright ornaments, and two gold garlands
 * spiralling up.
 */
export function buildTree(count: number, seed = 1): ParticleSet {
  const r = rng(seed);
  const s = alloc(count);
  const garland = Math.floor(count * 0.12);
  const body = count - garland;
  const height = TREE.top - TREE.bottom;

  for (let i = 0; i < body; i++) {
    // 1 - sqrt(u) puts more particles low down, where the circumference is larger.
    const f = 1 - Math.sqrt(r());
    const y = TREE.bottom + f * height;
    const radius = coneRadius(y) * (0.55 + 0.45 * Math.sqrt(r()));
    const a = r() * Math.PI * 2;
    const ornament = r() < 0.06;
    const color = ornament ? ORNAMENTS[Math.floor(r() * ORNAMENTS.length)] : GREENS[Math.floor(r() * GREENS.length)];
    const size = ornament ? 2.6 + r() * 1.6 : 1 + r() * 1.1;
    put(s, i, [Math.cos(a) * radius, y, Math.sin(a) * radius], color, size, r(), inBall(r, 9));
  }

  const turns = 5.5;
  for (let j = 0; j < garland; j++) {
    const strand = j % 2;
    const f = Math.pow(r(), 0.85);
    const y = TREE.bottom + f * height;
    const a = f * turns * Math.PI * 2 + strand * Math.PI + (r() - 0.5) * 0.08;
    const radius = coneRadius(y) + 0.12;
    put(s, body + j, [Math.cos(a) * radius, y, Math.sin(a) * radius], GOLD, 1.3 + r() * 0.9, r(), inBall(r, 9));
  }
  return s;
}

/** A filled five-pointed star in the XY plane, centred on the origin. */
export function buildStar(count: number, seed = 2, outer = 0.85, inner = 0.36): ParticleSet {
  const r = rng(seed);
  const s = alloc(count);
  const verts: [number, number][] = [];
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 === 0 ? outer : inner;
    const a = Math.PI / 2 + (k * Math.PI) / 5;
    verts.push([Math.cos(a) * rad, Math.sin(a) * rad]);
  }
  for (let i = 0; i < count; i++) {
    // Pick one of the ten triangles fanning out from the centre, then a point in it.
    const k = Math.floor(r() * 10);
    const [ax, ay] = verts[k], [bx, by] = verts[(k + 1) % 10];
    let u = r(), v = r();
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const x = ax * u + bx * v, y = ay * u + by * v;
    const white = r() < 0.3;
    put(s, i, [x, y, (r() - 0.5) * 0.12], white ? [1, 0.98, 0.9] : GOLD, 1.6 + r() * 1.4, r(), inBall(r, 6));
  }
  return s;
}

/** Snowflakes in a box around the tree; the shader makes them fall and wrap. */
export function buildSnow(count: number, seed = 3): ParticleSet {
  const r = rng(seed);
  const s = alloc(count);
  for (let i = 0; i < count; i++) {
    const p: [number, number, number] = [(r() - 0.5) * 30, TREE.bottom - 2 + r() * 22, (r() - 0.5) * 30];
    put(s, i, p, SNOW, 0.8 + r() * 1.4, r(), p);
  }
  return s;
}

/** Bauble radius with only a few photos on the tree. */
export const BAUBLE_MAX_RADIUS = 0.54;

/**
 * Bauble radius for a given number of photos: full size up to three, then gently
 * smaller as more go on, so a full tree doesn't look crowded (0.38 at eight). The
 * curve is shallow on purpose — the photos still have to be recognisable.
 */
export function baubleRadius(count: number): number {
  if (count <= 3) return BAUBLE_MAX_RADIUS;
  return BAUBLE_MAX_RADIUS * Math.pow(3 / count, 0.35);
}

/**
 * How far inside the cone surface a bauble's centre sits. Just inside: the ball
 * rests on the branch tips, mostly in view. Deeper (it was 75 % of the radius) and
 * the needles in front glowed over it, so it looked swallowed by the tree; outside
 * the surface it floated free of it.
 */
export const BAUBLE_INSET = 0.1;

/**
 * Where photo baubles hang: spread around the tree in a loose spiral, resting on the
 * outside of the foliage, never near the tip or the very bottom.
 */
export function ornamentSlots(n: number): [number, number, number][] {
  const slots: [number, number, number][] = [];
  for (let i = 0; i < n; i++) {
    const f = 0.14 + (0.62 * (i + 0.5)) / Math.max(n, 1);
    const y = TREE.bottom + f * (TREE.top - TREE.bottom);
    const a = i * 2.39996; // golden angle: neighbours never line up vertically
    const radius = coneRadius(y) - BAUBLE_INSET;
    slots.push([Math.cos(a) * radius, y, Math.sin(a) * radius]);
  }
  return slots;
}
