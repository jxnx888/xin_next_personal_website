import { describe, expect, it } from 'vitest';
import { PoseFilter, SwipeTracker, classifyPose, palmCenter, type Landmark } from './gestures';
// World landmarks of the two open hands in MediaPipe's sample photo (woman_hands.jpg),
// as [x, y, z] in metres. Relaxed, slightly bent fingers: the case that tuned the thresholds.
import openHands from './openHands.fixture.json';

/**
 * A synthetic hand: wrist at the origin-ish, each finger pointing out at its own
 * angle. `ext` says which of index/middle/ring/pinky are extended; `angle` turns the
 * whole hand, to check the rules don't depend on which way it points.
 */
function hand(ext: [boolean, boolean, boolean, boolean], angle = 0): Landmark[] {
  const wrist = { x: 0.5, y: 0.8 };
  const pts: Landmark[] = Array.from({ length: 21 }, () => ({ ...wrist }));
  const at = (a: number, r: number) => ({ x: wrist.x + Math.sin(a + angle) * r, y: wrist.y - Math.cos(a + angle) * r });
  // Thumb: anywhere — it is ignored.
  for (let j = 1; j <= 4; j++) pts[j] = at(-1.0, 0.05 * j);
  [-0.3, -0.1, 0.1, 0.3].forEach((a, f) => {
    const base = 5 + f * 4; // MCP, PIP, DIP, TIP
    pts[base] = at(a, 0.12);
    pts[base + 1] = at(a, 0.2);
    pts[base + 2] = at(a, ext[f] ? 0.25 : 0.15);
    pts[base + 3] = at(a, ext[f] ? 0.3 : 0.11); // ratio to the knuckle: 2.5 open, 0.92 curled
  });
  return pts;
}

describe('classifyPose', () => {
  it('reads the three poses', () => {
    expect(classifyPose(hand([true, true, true, true]))).toBe('open');
    expect(classifyPose(hand([false, false, false, false]))).toBe('fist');
    expect(classifyPose(hand([true, false, false, false]))).toBe('point');
  });

  it('works whichever way the hand points', () => {
    for (const angle of [Math.PI / 2, Math.PI, -0.7]) {
      expect(classifyPose(hand([true, true, true, true], angle))).toBe('open');
      expect(classifyPose(hand([false, false, false, false], angle))).toBe('fist');
      expect(classifyPose(hand([true, false, false, false], angle))).toBe('point');
    }
  });

  it('reads real open hands from the camera as open', () => {
    for (const h of openHands as number[][][]) {
      expect(classifyPose(h.map(([x, y, z]) => ({ x, y, z })))).toBe('open');
    }
  });

  it('calls anything else none', () => {
    expect(classifyPose(hand([true, true, false, false]))).toBe('none'); // peace sign
    expect(classifyPose(hand([false, true, true, true]))).toBe('none');
    expect(classifyPose([])).toBe('none');
  });

  it('treats a half-bent finger as undecided', () => {
    const h = hand([true, true, true, true]);
    // Pinky tip halfway between knuckle and middle joint: 0.16 / 0.12 ≈ 1.33, between the thresholds.
    h[20] = { x: (h[17].x + h[18].x) / 2, y: (h[17].y + h[18].y) / 2 };
    expect(classifyPose(h)).toBe('none');
  });
});

describe('palmCenter', () => {
  it('averages the wrist and finger bases', () => {
    const c = palmCenter(hand([true, true, true, true]));
    expect(c.x).toBeCloseTo(0.5, 2);
    expect(c.y).toBeLessThan(0.8);
  });
});

describe('PoseFilter', () => {
  it('reports a pose only after it holds for N frames', () => {
    const f = new PoseFilter(3);
    expect(f.push('open')).toBeNull();
    expect(f.push('open')).toBeNull();
    expect(f.push('open')).toBe('open');
    expect(f.push('open')).toBeNull(); // no repeat
    expect(f.current).toBe('open');
  });

  it('ignores a pose flashing past', () => {
    const f = new PoseFilter(3);
    ['fist', 'fist', 'fist'].forEach(p => f.push(p as 'fist'));
    expect(f.push('open')).toBeNull();
    expect(f.push('fist')).toBeNull();
    expect(f.current).toBe('fist');
  });
});

describe('SwipeTracker', () => {
  it('returns mirrored movement', () => {
    const s = new SwipeTracker();
    expect(s.push(0.6)).toBe(0); // first frame: nothing to compare with
    // Image x falls → the hand moved to the visitor's right → positive.
    expect(s.push(0.55)).toBeCloseTo(0.05);
  });

  it('drops jitter, jumps and lost hands', () => {
    const s = new SwipeTracker(0.004, 0.15);
    s.push(0.5);
    expect(s.push(0.501)).toBe(0); // jitter
    expect(s.push(0.9)).toBe(0);   // glitch
    expect(s.push(null)).toBe(0);
    expect(s.push(0.4)).toBe(0);   // hand back: starts over
  });
});
