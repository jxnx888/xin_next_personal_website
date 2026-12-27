import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { BAUBLE_MAX_RADIUS, TREE, baubleRadius, buildSnow, buildStar, buildTree, ornamentSlots, type ParticleSet } from './treeShape';

export type TreeEngineOptions = {
  /** prefers-reduced-motion: no auto-rotation, calmer twinkle and snow, instant bursts. */
  reducedMotion: boolean;
  /** Phones and small screens: fewer particles. */
  lowPower: boolean;
};

export const MAX_PHOTOS = 8;

const Y_AXIS = new THREE.Vector3(0, 1, 0);

// The tree's extent including star and ground glow, used to frame it.
const FRAME = { height: 11.8, width: 9.5, centerY: 0.6, margin: 1.06 };

// Every particle animation runs on the GPU: position = mix(tree, burst, uMix), plus
// sway, twinkle and a push away from the pointer. The CPU only advances uniforms.
const PARTICLE_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uMix;
  uniform float uPixelRatio;
  uniform float uTwinkle;
  uniform vec3 uPointer;
  uniform float uPointerStrength;
  varying vec3 vColor;

  void main() {
    vec3 p = mix(position, aScatter, uMix);
    p.x += sin(uTime * 0.7 + aPhase * 6.2831 + p.y * 0.35) * 0.035;
    p.z += cos(uTime * 0.6 + aPhase * 6.2831) * 0.035;

    vec3 d = p - uPointer;
    float dist = length(d);
    float push = uPointerStrength * smoothstep(2.4, 0.0, dist);
    p += (d / max(dist, 0.0001)) * push * 1.3;

    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;

    float tw = 0.6 + 0.4 * sin(uTime * (1.4 + aPhase * 2.6) + aPhase * 40.0);
    tw = mix(1.0, tw, uTwinkle);
    gl_PointSize = aSize * uPixelRatio * (40.0 / -mv.z) * (0.8 + 0.35 * tw);
    vColor = aColor * (0.65 + 0.6 * tw);
  }
`;

// Snow falls and wraps inside a box; nothing to update per frame but uTime.
const SNOW_VERT = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  attribute float aPhase;
  uniform float uTime;
  uniform float uPixelRatio;
  uniform float uSpeed;
  uniform float uBottom;
  uniform float uHeight;
  varying vec3 vColor;

  void main() {
    vec3 p = position;
    float fall = uTime * uSpeed * (0.6 + aPhase * 0.8);
    p.y = uBottom + mod(p.y - uBottom - fall, uHeight);
    p.x += sin(uTime * 0.5 + aPhase * 12.0) * 0.4;
    p.z += cos(uTime * 0.4 + aPhase * 9.0) * 0.4;
    vec4 mv = modelViewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mv;
    gl_PointSize = aSize * uPixelRatio * (30.0 / -mv.z);
    vColor = aColor * 0.85;
  }
`;

// Soft round sprite; additive blending turns overlaps into glow.
const POINT_FRAG = /* glsl */ `
  varying vec3 vColor;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    if (d > 0.5) discard;
    float a = pow(smoothstep(0.5, 0.0, d), 1.7);
    gl_FragColor = vec4(vColor * a, a);
  }
`;

/**
 * A photo ornament: a glossy ball with the photo printed on the side facing away
 * from the trunk, plus a gold cap and hook. It turns with the tree, so the photo
 * wraps round the curve at the side and the plain ball shows from behind.
 * (A camera-facing sprite looked pasted on; a flat disc became a sliver side-on.)
 */
type Bauble = {
  group: THREE.Group;
  home: THREE.Vector3;
  burst: THREE.Vector3;
  tilt: THREE.Quaternion; // rest pose: lying along the slope of the tree (see surfacePose)
  phase: number;          // de-synchronises the sway
  material: THREE.ShaderMaterial;
  texture: THREE.Texture;
};

// Parts are modelled at full size; each bauble is scaled to baubleRadius(count).
const BAUBLE_R = BAUBLE_MAX_RADIUS;
// Glass colours, cycled per bauble (WebGL colours, not CSS).
const BAUBLE_COLORS = [0xb3123a, 0xc9952a, 0x1f7a4d, 0x2456a6];

const BAUBLE_VERT = /* glsl */ `
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vLocal = position;
    vNormal = normalize(normalMatrix * normal);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    vView = -mv.xyz;
    gl_Position = projectionMatrix * mv;
  }
`;

// The photo covers the whole outward hemisphere, edged by a thin gold band at the
// ball's equator. It is laid out by angle from the front (azimuthal equidistant):
// a straight projection along +Z would squash the photo into a smear near the
// equator, this spreads it evenly round the curve. Upright because local +Y is up.
// Lighting is a simple Blinn-Phong plus a fresnel rim, enough to read as glossy glass.
const BAUBLE_FRAG = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec3 uBase;
  uniform vec3 uRing;
  uniform vec3 uLight;
  uniform float uSpan;
  varying vec3 vLocal;
  varying vec3 vNormal;
  varying vec3 vView;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 v = normalize(vView);
    vec3 l = normalize((viewMatrix * vec4(uLight, 0.0)).xyz);

    vec3 albedo = uBase;
    vec3 d = normalize(vLocal);
    // 0 at the front of the ball, 1 at the equator (90 degrees round).
    float r = acos(clamp(d.z, -1.0, 1.0)) / (1.5707963 * uSpan);
    if (r < 1.0) {
      float len = length(d.xy);
      vec2 dir = len > 1e-5 ? d.xy / len : vec2(0.0);
      vec3 photo = texture2D(uMap, dir * r * 0.5 + 0.5).rgb;
      albedo = mix(photo, uRing, smoothstep(0.93, 0.96, r));
    }

    float diffuse = max(dot(n, l), 0.0);
    float spec = pow(max(dot(n, normalize(l + v)), 0.0), 70.0);
    float rim = pow(1.0 - max(dot(n, v), 0.0), 3.0);
    vec3 color = albedo * (0.5 + 0.7 * diffuse) + vec3(spec * 0.7) + uBase * rim * 0.6;
    gl_FragColor = vec4(color, 1.0);
    #include <colorspace_fragment>
  }
`;

/**
 * The particle Christmas tree. Lives outside React: the page creates one in an
 * effect, forwards pointer input and calls the few actions below.
 */
export class TreeEngine {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene = new THREE.Scene();
  private readonly camera: THREE.PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly timer = new THREE.Timer();
  private readonly raycaster = new THREE.Raycaster();
  private readonly resizeObserver: ResizeObserver;

  private readonly treeUniforms: Record<string, THREE.IUniform>;
  private readonly starUniforms: Record<string, THREE.IUniform>;
  private readonly snowUniforms: Record<string, THREE.IUniform>;
  private readonly star: THREE.Points;
  private readonly disposables: { dispose(): void }[] = [];

  private baubles: Bauble[] = [];
  // Shared by every bauble; disposed with the engine.
  private readonly baubleParts: { ball: THREE.BufferGeometry; cap: THREE.BufferGeometry; hook: THREE.BufferGeometry; gold: THREE.Material };
  /** Pixels covered by page chrome at the top (greeting) and bottom (toolbar). */
  private safe = { top: 0, bottom: 0 };
  private mixTarget = 0;
  private pointerTarget = 0;
  private spinVelocity = 0; // rad/s from hand swipes, decays in loop()
  private raf = 0;
  private disposed = false;

  constructor(private readonly container: HTMLElement, private readonly opts: TreeEngineOptions) {
    const w = container.clientWidth || 1, h = container.clientHeight || 1;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, opts.lowPower ? 1.5 : 2));
    this.renderer.setSize(w, h);
    this.renderer.setClearColor(0x000000, 0);
    container.appendChild(this.renderer.domElement);

    this.camera = new THREE.PerspectiveCamera(42, w / h, 0.1, 200);
    // Direction only; frame() sets the distance from the space the page leaves free.
    this.camera.position.set(0, 3, 23);

    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.target.set(0, FRAME.centerY, 0);
    this.controls.enablePan = false;
    this.controls.enableDamping = true;
    this.controls.minPolarAngle = Math.PI * 0.2;
    this.controls.maxPolarAngle = Math.PI * 0.62;
    this.controls.autoRotate = !opts.reducedMotion;
    this.controls.autoRotateSpeed = 0.6;
    this.controls.update();

    const pixelRatio = { value: this.renderer.getPixelRatio() };
    const time = { value: 0 };
    const twinkle = { value: opts.reducedMotion ? 0.3 : 1 };
    const common = { uTime: time, uPixelRatio: pixelRatio, uTwinkle: twinkle, uMix: { value: 0 } };

    this.treeUniforms = { ...common, uPointer: { value: new THREE.Vector3(0, 100, 0) }, uPointerStrength: { value: 0 } };
    // The star bursts with the tree (shared uMix) but has its own, always-off pointer
    // uniforms: it is re-oriented every frame, so a world-space push would look odd.
    this.starUniforms = { ...common, uPointer: { value: new THREE.Vector3(0, 100, 0) }, uPointerStrength: { value: 0 } };
    this.snowUniforms = {
      uTime: time, uPixelRatio: pixelRatio,
      uSpeed: { value: opts.reducedMotion ? 0.35 : 1.1 },
      uBottom: { value: TREE.bottom - 2 }, uHeight: { value: 22 },
    };

    const counts = opts.lowPower ? { tree: 5200, star: 450, snow: 600 } : { tree: 9500, star: 800, snow: 1300 };
    this.scene.add(this.points(buildTree(counts.tree), PARTICLE_VERT, this.treeUniforms));
    this.star = this.points(buildStar(counts.star), PARTICLE_VERT, this.starUniforms);
    this.star.position.set(0, TREE.top + 0.55, 0);
    this.scene.add(this.star);
    this.scene.add(this.points(buildSnow(counts.snow), SNOW_VERT, this.snowUniforms));
    this.scene.add(this.groundGlow());

    // Lights only matter for the bauble meshes; the particles shade themselves.
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.9));
    const key = new THREE.DirectionalLight(0xfff4e0, 1.5);
    key.position.set(4, 8, 12);
    this.scene.add(key);
    this.baubleParts = {
      ball: new THREE.SphereGeometry(BAUBLE_R, 40, 28),
      cap: new THREE.CylinderGeometry(0.12, 0.135, 0.13, 16).translate(0, BAUBLE_R + 0.035, 0),
      hook: new THREE.TorusGeometry(0.08, 0.02, 8, 16, Math.PI).translate(0, BAUBLE_R + 0.12, 0),
      gold: new THREE.MeshPhongMaterial({ color: 0xe6b450, specular: 0xfff1c0, shininess: 70 }),
    };
    this.disposables.push(...Object.values(this.baubleParts));

    this.frame();
    this.resizeObserver = new ResizeObserver(() => this.frame());
    this.resizeObserver.observe(container);
    // Resets the delta when the tab comes back, so the scene doesn't jump.
    this.timer.connect(document);
    this.raf = requestAnimationFrame(this.loop);
  }

  // ── Actions ────────────────────────────────────────────────────────────────

  /** Burst the tree into a cloud of light, or gather it back. Returns the new state. */
  toggleScatter(): boolean {
    this.mixTarget = this.mixTarget > 0.5 ? 0 : 1;
    return this.mixTarget === 1;
  }

  /** Burst (true) or gather (false) — for the gesture controls, which know which one they want. */
  setScatter(on: boolean): void {
    this.mixTarget = on ? 1 : 0;
  }

  /** Pointer over the canvas (client coords), or null when it leaves. */
  setPointer(clientX: number | null, clientY?: number): void {
    if (clientX === null || clientY === undefined) { this.pointerTarget = 0; return; }
    const r = this.container.getBoundingClientRect();
    this.setPointerNdc(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  }

  /** Pointer in normalised device coords (-1..1, y up), or null to let go. Used by the hand tracker. */
  setPointerNdc(x: number | null, y?: number): void {
    if (x === null || y === undefined) { this.pointerTarget = 0; return; }
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    // A vertical plane through the trunk, facing the camera.
    const normal = new THREE.Vector3().subVectors(this.camera.position, this.controls.target).setY(0).normalize();
    const hit = this.raycaster.ray.intersectPlane(new THREE.Plane().setFromNormalAndCoplanarPoint(normal, this.controls.target), new THREE.Vector3());
    if (!hit) { this.pointerTarget = 0; return; }
    (this.treeUniforms.uPointer.value as THREE.Vector3).copy(hit);
    this.pointerTarget = 1;
  }

  /**
   * Gives the tree a push round its trunk, in radians per second; pushes add up and
   * fade out, so a swipe of the hand spins it and it coasts to a stop.
   * Positive turns the front of the tree to the viewer's right.
   */
  spin(radiansPerSecond: number): void {
    this.spinVelocity = THREE.MathUtils.clamp(this.spinVelocity + radiansPerSecond, -6, 6);
  }

  /** Replaces the photo baubles. Each image is a square photo; at most MAX_PHOTOS. */
  setPhotos(photos: CanvasImageSource[]): void {
    for (const b of this.baubles) {
      this.scene.remove(b.group);
      b.texture.dispose();
      b.material.dispose();
    }
    const { ball, cap, hook, gold } = this.baubleParts;
    const list = photos.slice(0, MAX_PHOTOS);
    const slots = ornamentSlots(list.length);
    const scale = baubleRadius(list.length) / BAUBLE_R; // more photos → smaller baubles
    this.baubles = list.map((photo, i) => {
      const texture = new THREE.Texture(photo as TexImageSource);
      texture.colorSpace = THREE.SRGBColorSpace;
      texture.anisotropy = 4;
      texture.needsUpdate = true;
      const material = new THREE.ShaderMaterial({
        vertexShader: BAUBLE_VERT,
        fragmentShader: BAUBLE_FRAG,
        uniforms: {
          uMap: { value: texture },
          uBase: { value: new THREE.Color(BAUBLE_COLORS[i % BAUBLE_COLORS.length]) },
          uRing: { value: new THREE.Color(0xffd166) },
          uLight: { value: new THREE.Vector3(0.4, 0.8, 1).normalize() },
          uSpan: { value: 1 }, // fraction of the hemisphere the photo covers: 1 = all of it
        },
      });
      const group = new THREE.Group();
      group.add(new THREE.Mesh(ball, material), new THREE.Mesh(cap, gold), new THREE.Mesh(hook, gold));
      group.scale.setScalar(scale);
      const home = new THREE.Vector3(...slots[i]);
      const burst = home.clone().multiplyScalar(2.1).setY(home.y * 1.6 + 1);
      this.scene.add(group);
      return { group, home, burst, tilt: surfacePose(home), phase: i * 1.7, material, texture };
    });
  }

  /**
   * Tells the engine how much of the canvas the page's own UI covers, so the tree
   * is framed in the free band between the greeting and the toolbar.
   */
  setSafeArea(top: number, bottom: number): void {
    if (Math.abs(top - this.safe.top) < 1 && Math.abs(bottom - this.safe.bottom) < 1) return;
    this.safe = { top, bottom };
    this.frame();
  }

  /** PNG data URL of the current frame. */
  captureImage(): string {
    this.renderer.render(this.scene, this.camera);
    return this.renderer.domElement.toDataURL('image/png');
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObserver.disconnect();
    this.timer.dispose();
    this.setPhotos([]);
    this.controls.dispose();
    this.disposables.forEach(d => d.dispose());
    this.renderer.dispose();
    this.renderer.forceContextLoss();
    this.renderer.domElement.remove();
  }

  // ── Internals ──────────────────────────────────────────────────────────────

  private points(set: ParticleSet, vertexShader: string, uniforms: Record<string, THREE.IUniform>): THREE.Points {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(set.positions, 3));
    geo.setAttribute('aScatter', new THREE.BufferAttribute(set.scatter, 3));
    geo.setAttribute('aColor', new THREE.BufferAttribute(set.colors, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(set.sizes, 1));
    geo.setAttribute('aPhase', new THREE.BufferAttribute(set.phases, 1));
    const mat = new THREE.ShaderMaterial({
      vertexShader, fragmentShader: POINT_FRAG, uniforms,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    });
    this.disposables.push(geo, mat);
    const pts = new THREE.Points(geo, mat);
    pts.frustumCulled = false; // shaders move particles beyond the static bounds
    return pts;
  }

  /** A faint disc of light under the tree. */
  private groundGlow(): THREE.Mesh {
    const c = document.createElement('canvas');
    c.width = c.height = 128;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    grad.addColorStop(0, 'rgba(255, 209, 102, 0.35)');
    grad.addColorStop(0.5, 'rgba(47, 179, 106, 0.12)');
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 128, 128);
    const tex = new THREE.CanvasTexture(c);
    const geo = new THREE.PlaneGeometry(14, 14).rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    this.disposables.push(tex, geo, mat);
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.y = TREE.bottom - 0.05;
    return mesh;
  }

  private loop = (timestamp: number): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    this.timer.update(timestamp);
    const dt = Math.min(this.timer.getDelta(), 0.1);
    this.treeUniforms.uTime.value += dt;

    // Ease the burst and the pointer push towards their targets.
    const mix = this.treeUniforms.uMix;
    const rate = this.opts.reducedMotion ? 30 : 3.2;
    mix.value += (this.mixTarget - mix.value) * Math.min(1, dt * rate);
    const push = this.treeUniforms.uPointerStrength;
    push.value += (this.pointerTarget - push.value) * Math.min(1, dt * 6);

    // The star always faces the camera (a flat star seen edge-on is a line), with a gentle sway.
    const t = this.treeUniforms.uTime.value as number;
    this.star.quaternion.copy(this.camera.quaternion);
    this.star.rotateZ(Math.sin(t * 0.8) * (this.opts.reducedMotion ? 0.03 : 0.12));
    const m = mix.value;
    // Baubles lie along the slope of the tree and sway a little on their hooks.
    // They are opaque and write depth, so needles behind them are hidden and needles in front
    // glow over them — they sit in the tree rather than on top of it.
    const sway = this.opts.reducedMotion ? 0.04 : 0.18;
    for (const b of this.baubles) {
      b.group.position.lerpVectors(b.home, b.burst, m);
      b.group.quaternion.copy(b.tilt);
      b.group.rotateY(Math.sin(t * 1.1 + b.phase) * sway);
      b.group.rotateZ(Math.sin(t * 0.9 + b.phase) * sway * 0.3);
    }

    // Hand-swipe spin: orbit the camera round the trunk (the opposite way, so the
    // tree's front moves with the hand), then let OrbitControls pick up from there.
    if (Math.abs(this.spinVelocity) > 1e-3) {
      const offset = this.camera.position.clone().sub(this.controls.target);
      offset.applyAxisAngle(Y_AXIS, -this.spinVelocity * dt);
      this.camera.position.copy(this.controls.target).add(offset);
      this.spinVelocity *= Math.exp(-dt * 2.2);
    } else {
      this.spinVelocity = 0;
    }

    this.controls.update();
    this.renderer.render(this.scene, this.camera);
  };

  /**
   * Fits the whole tree into the free band of the canvas: the camera distance comes
   * from the band's height (or the canvas width on narrow screens), and a view
   * offset moves the tree's centre to the middle of the band. Runs on resize and
   * when the page's chrome changes size; it resets zoom, not rotation.
   */
  private frame(): void {
    const w = this.container.clientWidth, h = this.container.clientHeight;
    if (!w || !h) return;
    const cam = this.camera;
    cam.aspect = w / h;
    // Wider lens on tall, narrow (phone) screens, so the tree isn't tiny there.
    cam.fov = cam.aspect < 0.8 ? 58 : 42;
    const band = Math.max(h - this.safe.top - this.safe.bottom, h * 0.35);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(cam.fov / 2));
    const byHeight = (FRAME.height * FRAME.margin) / (2 * tanHalf * (band / h));
    const byWidth = (FRAME.width * FRAME.margin) / (2 * tanHalf * cam.aspect);
    const distance = Math.max(byHeight, byWidth);

    const dir = cam.position.clone().sub(this.controls.target).normalize();
    cam.position.copy(this.controls.target).addScaledVector(dir, distance);
    this.controls.minDistance = distance * 0.55;
    this.controls.maxDistance = distance * 1.7;

    // Shift the image so the tree's centre lands in the middle of the free band.
    const bandCenter = this.safe.top + band / 2;
    cam.setViewOffset(w, h, 0, h / 2 - bandCenter, w, h);
    cam.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.controls.update();
  }
}

/**
 * A bauble's rest orientation at a point on the tree: its photo (+Z) along the cone's
 * surface normal — outward and a little up — and its hook (+Y) along the slope
 * towards the tip, so the ornament leans with the tree instead of hanging plumb
 * beside a slanted surface.
 */
function surfacePose(at: THREE.Vector3): THREE.Quaternion {
  const height = TREE.top - TREE.bottom;
  const slant = Math.hypot(TREE.radius, height);
  const outward = new THREE.Vector3(at.x, 0, at.z).normalize();
  const up = new THREE.Vector3(0, 1, 0);
  const normal = outward.clone().multiplyScalar(height / slant).addScaledVector(up, TREE.radius / slant);
  const alongSlope = outward.clone().multiplyScalar(-TREE.radius / slant).addScaledVector(up, height / slant);
  const side = new THREE.Vector3().crossVectors(alongSlope, normal);
  return new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(side, alongSlope, normal));
}
