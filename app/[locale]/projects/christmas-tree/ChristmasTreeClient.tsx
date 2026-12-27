'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { TreeEngine, MAX_PHOTOS } from './engine/TreeEngine';
import { EMPTY_GREETING, GREETING_LIMITS, greetingUrl, hasGreeting, parseGreeting, type Greeting } from './engine/share';
import { fileToPhoto, loadImage, readStoredPhotos, storePhotos } from './engine/photos';
import { PoseFilter, SwipeTracker, classifyPose, palmCenter, type Pose } from './engine/gestures';
import type { HandFrame, HandTracker, HandTrackerError } from './engine/handTracker';
import s from './ui/ChristmasTree.module.css';

// Three.js lives in TreeEngine (./engine). This component owns the page chrome:
// greeting overlay, toolbar, photo and card panels.

type Panel = 'photos' | 'card' | null;
/** Message paths under christmasTree.* */
type ToastKey = 'card.copied' | 'card.copyFailed' | 'screenshotSaved' | 'photos.notImage' | 'photos.tooLarge' | 'photos.storageFull'
  | `gestures.${HandTrackerError}`;
type GestureMode = 'off' | 'starting' | 'on';

// Sideways hand movement (fraction of the camera frame per detection) → spin, rad/s.
const SPIN_GAIN = 10;
// The fingertip only needs to cover the middle of the camera frame to reach the
// canvas edges: reaching for the frame's edge loses the hand.
const POINT_REACH = 0.7;
const toNdc = (v: number) => Math.max(-1, Math.min(1, ((v - (1 - POINT_REACH) / 2) / POINT_REACH) * 2 - 1));

function canUseWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') ?? c.getContext('webgl'));
  } catch {
    return false;
  }
}

function media(query: string) {
  return {
    subscribe: (cb: () => void) => {
      const mq = window.matchMedia(query);
      mq.addEventListener('change', cb);
      return () => mq.removeEventListener('change', cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}
const reducedMotionQuery = media('(prefers-reduced-motion: reduce)');
const coarsePointerQuery = media('(pointer: coarse)');

function isTyping(target: EventTarget | null): boolean {
  const el = target as HTMLElement | null;
  return !!el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
}

export default function ChristmasTreeClient() {
  const t = useTranslations('christmasTree');
  const containerRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const greetingRef = useRef<HTMLDivElement>(null);
  const toolbarRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<TreeEngine | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const linkInputRef = useRef<HTMLInputElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const trackerRef = useRef<HandTracker | null>(null);
  const gestureRun = useRef(0); // bumps on every start/stop, so a late start can tell it was cancelled

  // This component only ever renders in the browser (ssr: false), so reading
  // window in these initialisers is safe.
  const [webgl] = useState(canUseWebGL);
  const [initialGreeting] = useState(() => parseGreeting(window.location.search));
  const [recipientMode, setRecipientMode] = useState(() => hasGreeting(initialGreeting));
  const [greeting, setGreeting] = useState<Greeting>(initialGreeting);
  const [photos, setPhotos] = useState<string[]>(readStoredPhotos);
  const [panel, setPanel] = useState<Panel>(null);
  const [burst, setBurst] = useState(false);
  const [toast, setToast] = useState<ToastKey | null>(null);
  const [gestureMode, setGestureMode] = useState<GestureMode>('off');
  const [handPose, setHandPose] = useState<Pose | null>(null); // null: no hand in view

  const coarse = useSyncExternalStore(coarsePointerQuery.subscribe, coarsePointerQuery.get, () => false);

  const showToast = useCallback((key: ToastKey) => {
    setToast(key);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);
  useEffect(() => () => { if (toastTimer.current) clearTimeout(toastTimer.current); }, []);

  // ── Engine lifecycle ──
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !webgl) return;
    let engine: TreeEngine;
    try {
      engine = new TreeEngine(el, {
        reducedMotion: reducedMotionQuery.get(),
        lowPower: coarsePointerQuery.get() || window.innerWidth < 768,
      });
    } catch (err) {
      console.error('[ChristmasTree] WebGL init failed', err);
      return;
    }
    engineRef.current = engine;
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [webgl]);

  // ── Frame the tree between the greeting and the toolbar ──
  useEffect(() => {
    const stage = stageRef.current, greetingEl = greetingRef.current, toolbar = toolbarRef.current;
    if (!stage || !greetingEl || !toolbar || !webgl) return;
    const HINT_ROOM = 34; // the one-line hint above the toolbar
    const update = () => engineRef.current?.setSafeArea(
      greetingEl.offsetTop + greetingEl.offsetHeight + 16,
      stage.clientHeight - toolbar.offsetTop + HINT_ROOM,
    );
    const ro = new ResizeObserver(update);
    [stage, greetingEl, toolbar].forEach(el => ro.observe(el));
    update();
    return () => ro.disconnect();
  }, [webgl]);

  // ── Photos → baubles ──
  useEffect(() => {
    let cancelled = false;
    Promise.all(photos.map(p => loadImage(p).catch(() => null))).then(imgs => {
      if (!cancelled) engineRef.current?.setPhotos(imgs.filter((i): i is HTMLImageElement => i !== null));
    });
    return () => { cancelled = true; };
  }, [photos]);

  // ── Gesture controls (camera + MediaPipe, loaded on first use) ──
  const stopGestures = useCallback(() => {
    gestureRun.current++;
    trackerRef.current?.stop();
    trackerRef.current = null;
    engineRef.current?.setPointerNdc(null);
    setGestureMode('off');
    setHandPose(null);
  }, []);

  const startGestures = useCallback(async () => {
    const video = videoRef.current;
    if (!video) return;
    const run = ++gestureRun.current;
    setGestureMode('starting');
    const filter = new PoseFilter();
    const swipe = new SwipeTracker();
    let shownPose: Pose | null = null;
    const onFrame = (hand: HandFrame) => {
      const engine = engineRef.current;
      if (!engine) return;
      const changed = filter.push(hand ? classifyPose(hand.world) : 'none');
      if (changed === 'open') { engine.setScatter(true); setBurst(true); }
      if (changed === 'fist') { engine.setScatter(false); setBurst(false); }
      if (hand && filter.current === 'point') {
        // Mirror x: the preview is a mirror, so the fingertip moves the way the hand does.
        const tip = hand.image[8];
        engine.setPointerNdc(toNdc(1 - tip.x), -toNdc(tip.y));
        swipe.push(null);
      } else {
        engine.setPointerNdc(null);
        const dx = swipe.push(hand ? palmCenter(hand.image).x : null);
        if (dx) engine.spin(dx * SPIN_GAIN);
      }
      const pose = hand ? filter.current : null;
      if (pose !== shownPose) { shownPose = pose; setHandPose(pose); }
    };
    try {
      const { HandTracker } = await import('./engine/handTracker');
      const tracker = await HandTracker.start(video, onFrame);
      if (run !== gestureRun.current) { tracker.stop(); return; }
      trackerRef.current = tracker;
      setGestureMode('on');
    } catch (err) {
      if (run !== gestureRun.current) return;
      const reason = (err as { reason?: HandTrackerError }).reason ?? 'load-failed';
      if (reason === 'load-failed') console.error('[ChristmasTree] hand tracking failed to load', err);
      setGestureMode('off');
      showToast(`gestures.${reason}`);
    }
  }, [showToast]);

  const toggleGestures = () => (gestureMode === 'off' ? startGestures() : stopGestures());
  useEffect(() => stopGestures, [stopGestures]);

  const toggleBurst = useCallback(() => {
    const next = engineRef.current?.toggleScatter();
    if (next !== undefined) setBurst(next);
  }, []);

  // ── Keyboard: Space bursts, Esc closes the panel ──
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { setPanel(null); return; }
      if (isTyping(e.target) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === ' ' && !(e.target as HTMLElement).closest('button')) {
        e.preventDefault();
        toggleBurst();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [toggleBurst]);

  // ── Handlers ──
  const addPhotos = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = MAX_PHOTOS - photos.length;
    const added: string[] = [];
    for (const file of Array.from(files).slice(0, room)) {
      try {
        added.push(await fileToPhoto(file));
      } catch (err) {
        showToast((err as Error).message === 'too-large' ? 'photos.tooLarge' : 'photos.notImage');
      }
    }
    if (!added.length) return;
    const next = [...photos, ...added];
    setPhotos(next);
    if (!storePhotos(next)) showToast('photos.storageFull');
  };

  const removePhoto = (index: number) => {
    const next = photos.filter((_, i) => i !== index);
    setPhotos(next);
    storePhotos(next);
  };

  const clearPhotos = () => {
    setPhotos([]);
    storePhotos([]);
  };

  const shareUrl = greetingUrl(window.location.origin + window.location.pathname, greeting);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('card.copied');
    } catch {
      linkInputRef.current?.select();
      showToast('card.copyFailed');
    }
  };

  const makeOwn = () => {
    // The tree was a gift; start a fresh card and drop the sender's greeting from the URL.
    window.history.replaceState(null, '', window.location.pathname);
    setRecipientMode(false);
    setGreeting(EMPTY_GREETING);
    setPanel('card');
  };

  const screenshot = () => {
    const url = engineRef.current?.captureImage();
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = 'christmas-tree.png';
    a.click();
    showToast('screenshotSaved');
  };

  const setField = (key: keyof Greeting) => (e: { target: { value: string } }) =>
    setGreeting(g => ({ ...g, [key]: e.target.value.slice(0, GREETING_LIMITS[key]) }));

  const togglePanel = (p: Exclude<Panel, null>) => setPanel(cur => (cur === p ? null : p));

  return (
    <div className={s.stage} ref={stageRef}>
      {webgl ? (
        <div
          ref={containerRef}
          className={s.canvas}
          onPointerMove={e => { if (e.pointerType === 'mouse') engineRef.current?.setPointer(e.clientX, e.clientY); }}
          onPointerLeave={() => engineRef.current?.setPointer(null)}
        />
      ) : (
        <p className={s.fallback}>{t('noWebgl')}</p>
      )}

      {/* Greeting */}
      <div className={s.greeting} ref={greetingRef} aria-live="polite">
        {greeting.to.trim() && <div className={s.greetingTo}>{t('to', { name: greeting.to.trim() })}</div>}
        <h1 className={s.greetingTitle}>{t('defaultTitle')}</h1>
        <p className={s.greetingMsg}>{greeting.msg.trim() || t('defaultMessage')}</p>
        {greeting.from.trim() && <div className={s.greetingFrom}>{t('from', { name: greeting.from.trim() })}</div>}
      </div>

      {toast && <div className={s.toast} role="status">{t(toast)}</div>}

      {webgl && !panel && (
        <div className={s.hint}>{gestureMode === 'on' ? t('gestures.hint') : coarse ? t('hintTouch') : t('hint')}</div>
      )}

      {/* Camera preview for the gesture controls. Always mounted (the tracker needs the
          element before it starts); hidden while gestures are off. */}
      {webgl && (
        <div className={s.camera} hidden={gestureMode === 'off'} aria-live="polite">
          <video ref={videoRef} className={s.cameraVideo} muted playsInline aria-hidden />
          <div className={s.cameraStatus}>
            {gestureMode === 'starting' ? t('gestures.starting')
              : handPose === null ? t('gestures.showHand')
              : handPose === 'none' ? t('gestures.seen')
              : t(`gestures.${handPose}`)}
          </div>
          <p className={s.cameraNote}>{t('gestures.privacy')}</p>
        </div>
      )}

      {/* Toolbar */}
      {webgl && (
        <div className={s.toolbar} ref={toolbarRef} role="toolbar" aria-label={t('tools.label')}>
          <ToolBtn icon="sparkle" label={burst ? t('tools.gather') : t('tools.burst')} pressed={burst} onClick={toggleBurst} hint="Space" />
          <ToolBtn icon="image" label={t('tools.photos')} expanded={panel === 'photos'} onClick={() => togglePanel('photos')} />
          {recipientMode ? (
            <ToolBtn icon="mail" label={t('tools.makeOwn')} primary onClick={makeOwn} />
          ) : (
            <ToolBtn icon="mail" label={t('tools.card')} expanded={panel === 'card'} onClick={() => togglePanel('card')} />
          )}
          <ToolBtn
            icon="hand"
            label={t('tools.gestures')}
            pressed={gestureMode !== 'off'}
            onClick={toggleGestures}
          />
          <ToolBtn icon="download" label={t('tools.screenshot')} onClick={screenshot} />
        </div>
      )}

      {/* Photos panel */}
      {panel === 'photos' && (
        <Panel title={t('photos.title')} closeLabel={t('close')} onClose={() => setPanel(null)}>
          <div className={s.actions}>
            <button className={s.btn} disabled={photos.length >= MAX_PHOTOS} onClick={() => fileInputRef.current?.click()}>
              {t('photos.add')}
            </button>
            {photos.length > 0 && <button className={s.btnGhost} onClick={clearPhotos}>{t('photos.clear')}</button>}
          </div>
          <input
            ref={fileInputRef}
            className={s.fileInput}
            type="file"
            accept="image/*"
            multiple
            tabIndex={-1}
            aria-hidden
            onChange={e => { addPhotos(e.target.files); e.target.value = ''; }}
          />
          {photos.length > 0 && (
            <div className={s.photoGrid}>
              {photos.map((src, i) => (
                <div className={s.photo} key={src.slice(-32) + i}>
                  {/* eslint-disable-next-line @next/next/no-img-element -- local data URL */}
                  <img src={src} alt="" />
                  <button className={s.photoRemove} aria-label={t('photos.remove', { n: i + 1 })} onClick={() => removePhoto(i)}>
                    <Icon name="close" />
                  </button>
                </div>
              ))}
            </div>
          )}
          <p className={s.note}>{t('photos.limit', { max: MAX_PHOTOS })} · {t('photos.note')}</p>
        </Panel>
      )}

      {/* Card panel */}
      {panel === 'card' && (
        <Panel title={t('card.title')} closeLabel={t('close')} onClose={() => setPanel(null)}>
          <label className={s.field}>
            <span className={s.fieldLabel}>{t('card.to')}</span>
            <input className={s.input} value={greeting.to} maxLength={GREETING_LIMITS.to} placeholder={t('card.toPlaceholder')} onChange={setField('to')} />
          </label>
          <label className={s.field}>
            <span className={s.fieldLabel}>{t('card.msg')}</span>
            <textarea className={s.input} value={greeting.msg} maxLength={GREETING_LIMITS.msg} placeholder={t('card.msgPlaceholder')} onChange={setField('msg')} />
          </label>
          <label className={s.field}>
            <span className={s.fieldLabel}>{t('card.from')}</span>
            <input className={s.input} value={greeting.from} maxLength={GREETING_LIMITS.from} placeholder={t('card.fromPlaceholder')} onChange={setField('from')} />
          </label>
          {/* Not a wrapping <label>: it would fold the button's text into the input's name. */}
          <div className={s.field}>
            <label className={s.fieldLabel} htmlFor="xt-share-link">{t('card.link')}</label>
            <div className={s.linkRow}>
              <input id="xt-share-link" ref={linkInputRef} className={s.input} value={shareUrl} readOnly onFocus={e => e.target.select()} />
              <button className={s.btn} onClick={copyLink}>{t('card.copy')}</button>
            </div>
          </div>
          <p className={s.note}>{t('card.note')}</p>
        </Panel>
      )}
    </div>
  );
}

function Panel({ title, closeLabel, onClose, children }: {
  title: string; closeLabel: string; onClose: () => void; children: ReactNode;
}) {
  return (
    <section className={s.panel} aria-label={title}>
      <div className={s.panelHead}>
        <h2 className={s.panelTitle}>{title}</h2>
        <button className={s.iconBtn} aria-label={closeLabel} onClick={onClose}><Icon name="close" /></button>
      </div>
      {children}
    </section>
  );
}

function ToolBtn({ icon, label, onClick, pressed, expanded, primary, hint }: {
  icon: IconName; label: string; onClick: () => void;
  pressed?: boolean; expanded?: boolean; primary?: boolean; hint?: string;
}) {
  return (
    <button
      className={`${s.toolBtn} ${primary ? s.toolBtnPrimary : ''}`}
      onClick={onClick}
      aria-pressed={pressed}
      aria-expanded={expanded}
      aria-keyshortcuts={hint}
      title={hint ? `${label} (${hint})` : label}
    >
      <Icon name={icon} className={s.toolIcon} />
      <span className={s.toolLabel}>{label}</span>
    </button>
  );
}

const ICONS = {
  sparkle: <path d="M12 3l1.9 5.6L19.5 10.5l-5.6 1.9L12 18l-1.9-5.6L4.5 10.5l5.6-1.9z M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z" />,
  image: <><rect x="3" y="3" width="18" height="18" rx="2" /><circle cx="8.5" cy="8.5" r="1.5" /><polyline points="21 15 16 10 5 21" /></>,
  mail: <><path d="M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2z" /><polyline points="22 6 12 13 2 6" /></>,
  download: <><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="7 10 12 15 17 10" /><line x1="12" y1="15" x2="12" y2="3" /></>,
  // Lucide "hand" (ISC)
  hand: <><path d="M18 11V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2" /><path d="M14 10V4a2 2 0 0 0-2-2a2 2 0 0 0-2 2v2" /><path d="M10 10.5V6a2 2 0 0 0-2-2a2 2 0 0 0-2 2v8" /><path d="M18 8a2 2 0 1 1 4 0v6a8 8 0 0 1-8 8h-2c-2.8 0-4.5-.86-5.99-2.34l-3.6-3.6a2 2 0 0 1 2.83-2.82L7 15" /></>,
  close: <><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></>,
};
type IconName = keyof typeof ICONS;

function Icon({ name, className }: { name: IconName; className?: string }) {
  return (
    <svg className={className} width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden focusable="false">
      {ICONS[name]}
    </svg>
  );
}
