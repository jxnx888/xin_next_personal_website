// Hand-pose rules for the gesture controls. Pure functions over MediaPipe's 21 hand
// landmarks, so they can be unit-tested without a camera.
//
// Poses are read from the *world* landmarks (metres, 3D, centred on the hand):
// image landmarks are squashed by the frame's aspect ratio and foreshortened when a
// finger points at the camera, which made open hands read as half-closed.
//
// Landmark indices: 0 wrist; per finger MCP → PIP → DIP → TIP:
// thumb 1–4, index 5–8, middle 9–12, ring 13–16, pinky 17–20.

export type Landmark = { x: number; y: number; z?: number };

/** open → burst, fist → gather, point → stir the needles with the fingertip. */
export type Pose = 'open' | 'fist' | 'point' | 'none';

const FINGERS = [
  { mcp: 5, tip: 8 },   // index
  { mcp: 9, tip: 12 },  // middle
  { mcp: 13, tip: 16 }, // ring
  { mcp: 17, tip: 20 }, // pinky
];

const dist = (a: Landmark, b: Landmark) => Math.hypot(a.x - b.x, a.y - b.y, (a.z ?? 0) - (b.z ?? 0));

// Wrist→tip over wrist→knuckle. Measured on MediaPipe's sample photo: relaxed open
// fingers 1.44–1.72; a curled fingertip sits back near the knuckles, about 0.8–1.1.
const EXTENDED = 1.35;
const CURLED = 1.15;

/**
 * A finger is extended when its tip is well beyond its knuckle as seen from the
 * wrist, curled when it has folded back to about the knuckle. Distances from the
 * wrist don't depend on which way the hand points, so this works upright, sideways
 * or tilted. Between the two thresholds the finger is undecided (null).
 */
function fingerState(hand: Landmark[], mcp: number, tip: number): boolean | null {
  const ratio = dist(hand[0], hand[tip]) / Math.max(dist(hand[0], hand[mcp]), 1e-6);
  if (ratio > EXTENDED) return true;
  if (ratio < CURLED) return false;
  return null;
}

/** The pose of one hand. The thumb is ignored: it is unreliable side-on and people hold it every which way. */
export function classifyPose(hand: Landmark[]): Pose {
  if (hand.length < 21) return 'none';
  const [index, middle, ring, pinky] = FINGERS.map(f => fingerState(hand, f.mcp, f.tip));
  if (index && middle && ring && pinky) return 'open';
  if (index === false && middle === false && ring === false && pinky === false) return 'fist';
  if (index && middle === false && ring === false && pinky === false) return 'point';
  return 'none';
}

/** Centre of the palm: mean of the wrist and the four finger bases. Steadier than any single point. */
export function palmCenter(hand: Landmark[]): Landmark {
  const ids = [0, 5, 9, 13, 17];
  const x = ids.reduce((s, i) => s + hand[i].x, 0) / ids.length;
  const y = ids.reduce((s, i) => s + hand[i].y, 0) / ids.length;
  return { x, y };
}

/**
 * Debounces poses: a new pose is only reported after it has been seen for `frames`
 * consecutive frames, so a hand passing through "open" on its way to a fist
 * doesn't flash the tree.
 */
export class PoseFilter {
  private candidate: Pose = 'none';
  private count = 0;
  private stable: Pose = 'none';

  constructor(private readonly frames = 4) {}

  /** Feeds one frame; returns the pose when it changes, else null. */
  push(pose: Pose): Pose | null {
    if (pose === this.candidate) this.count++;
    else { this.candidate = pose; this.count = 1; }
    if (this.count >= this.frames && pose !== this.stable) {
      this.stable = pose;
      return pose;
    }
    return null;
  }

  get current(): Pose { return this.stable; }

  reset(): void {
    this.candidate = 'none';
    this.count = 0;
    this.stable = 'none';
  }
}

/**
 * Turns sideways hand movement into spin. Returns the horizontal movement since the
 * last frame in mirrored image units (the preview is a mirror, so moving your hand
 * to your right is positive), ignoring jitter below `deadZone` and jumps above
 * `maxStep` (tracking glitches, or the hand re-entering elsewhere).
 */
export class SwipeTracker {
  private lastX: number | null = null;

  constructor(private readonly deadZone = 0.004, private readonly maxStep = 0.15) {}

  push(x: number | null): number {
    if (x === null) { this.lastX = null; return 0; }
    const mirrored = 1 - x;
    const prev = this.lastX;
    this.lastX = mirrored;
    if (prev === null) return 0;
    const dx = mirrored - prev;
    if (Math.abs(dx) < this.deadZone || Math.abs(dx) > this.maxStep) return 0;
    return dx;
  }
}
