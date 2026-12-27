import type { HandLandmarker } from '@mediapipe/tasks-vision';
import type { Landmark } from './gestures';

// Camera + MediaPipe Hand Landmarker. Everything is served from this site
// (public/mediapipe/): the CSP allows only same-origin scripts and connections, and
// visitors' camera frames never leave the browser either way.
//   - wasm: copied from node_modules by scripts/mediapipe/copy-wasm.mjs (predev / prebuild)
//   - model: public/mediapipe/hand_landmarker.task, committed
const WASM_BASE = '/mediapipe/wasm';
const MODEL_URL = '/mediapipe/hand_landmarker.task';

export type HandTrackerError = 'unsupported' | 'denied' | 'no-camera' | 'load-failed';

export class HandTrackerFailure extends Error {
  constructor(readonly reason: HandTrackerError, cause?: unknown) {
    super(reason, { cause });
  }
}

/**
 * One processed camera frame for the first hand, or null when no hand is in view.
 * `image`: normalised image coords (where the hand is). `world`: metres, centred on
 * the hand (what shape it makes — see gestures.ts).
 */
export type HandFrame = { image: Landmark[]; world: Landmark[] } | null;

// About 30 detections a second is plenty for gestures and leaves the GPU to the tree.
const MIN_INTERVAL_MS = 33;

export class HandTracker {
  private raf = 0;
  private lastVideoTime = -1;
  private lastRun = 0;
  private stopped = false;

  private constructor(
    private readonly video: HTMLVideoElement,
    private readonly stream: MediaStream,
    private readonly landmarker: HandLandmarker,
    private readonly onFrame: (hand: HandFrame) => void,
  ) {
    this.raf = requestAnimationFrame(this.tick);
  }

  /**
   * Asks for the camera and loads the model (in parallel), then starts calling
   * `onFrame` for every new video frame. Throws HandTrackerFailure.
   * `video` is where the stream plays; the caller decides whether it is visible.
   */
  static async start(video: HTMLVideoElement, onFrame: (hand: HandFrame) => void): Promise<HandTracker> {
    if (!navigator.mediaDevices?.getUserMedia || typeof WebAssembly !== 'object') {
      throw new HandTrackerFailure('unsupported');
    }
    const streamP = navigator.mediaDevices
      .getUserMedia({ video: { facingMode: 'user', width: { ideal: 640 }, height: { ideal: 480 } }, audio: false })
      .catch((err: unknown) => {
        const name = (err as DOMException)?.name;
        if (name === 'NotAllowedError' || name === 'SecurityError') throw new HandTrackerFailure('denied', err);
        if (name === 'NotFoundError' || name === 'OverconstrainedError' || name === 'NotReadableError') throw new HandTrackerFailure('no-camera', err);
        throw new HandTrackerFailure('unsupported', err);
      });
    const landmarkerP = loadLandmarker().catch((err: unknown) => { throw new HandTrackerFailure('load-failed', err); });

    const [stream, landmarker] = await Promise.allSettled([streamP, landmarkerP]).then(([s, l]) => {
      // Release whichever half succeeded if the other failed.
      if (s.status === 'rejected' || l.status === 'rejected') {
        if (s.status === 'fulfilled') s.value.getTracks().forEach(tr => tr.stop());
        if (l.status === 'fulfilled') l.value.close();
        throw s.status === 'rejected' ? s.reason : (l as PromiseRejectedResult).reason;
      }
      return [s.value, l.value] as const;
    });

    video.srcObject = stream;
    video.muted = true;
    video.playsInline = true;
    try {
      await video.play();
    } catch (err) {
      stream.getTracks().forEach(tr => tr.stop());
      landmarker.close();
      throw new HandTrackerFailure('no-camera', err);
    }
    return new HandTracker(video, stream, landmarker, onFrame);
  }

  stop(): void {
    if (this.stopped) return;
    this.stopped = true;
    cancelAnimationFrame(this.raf);
    this.stream.getTracks().forEach(tr => tr.stop());
    this.video.srcObject = null;
    this.landmarker.close();
  }

  private tick = (now: number): void => {
    if (this.stopped) return;
    this.raf = requestAnimationFrame(this.tick);
    const v = this.video;
    if (v.readyState < 2 || v.currentTime === this.lastVideoTime || now - this.lastRun < MIN_INTERVAL_MS) return;
    this.lastVideoTime = v.currentTime;
    this.lastRun = now;
    const result = this.landmarker.detectForVideo(v, now);
    const image = result.landmarks[0], world = result.worldLandmarks[0];
    this.onFrame(image && world ? { image, world } : null);
  };
}

async function loadLandmarker(): Promise<HandLandmarker> {
  // Imported on demand: the bundle is only fetched once someone turns gestures on.
  const { FilesetResolver, HandLandmarker } = await import('@mediapipe/tasks-vision');
  const fileset = await FilesetResolver.forVisionTasks(WASM_BASE);
  const options = (delegate: 'GPU' | 'CPU') => ({
    baseOptions: { modelAssetPath: MODEL_URL, delegate },
    runningMode: 'VIDEO' as const,
    numHands: 1,
    minHandDetectionConfidence: 0.6,
    minHandPresenceConfidence: 0.6,
    minTrackingConfidence: 0.5,
  });
  try {
    return await HandLandmarker.createFromOptions(fileset, options('GPU'));
  } catch {
    // No usable WebGL2 for MediaPipe's own context: the CPU path is slower but works.
    return HandLandmarker.createFromOptions(fileset, options('CPU'));
  }
}
