import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
} from 'react';
import type { PointerInfo, SettingValues, ToyEnv, ToyInstance, ToyModule } from '../../types';
import { playSfx } from '../../engines/audio';
import { getApp, prefersReducedMotion, recordInteraction, resolveQuality, resolveTheme } from '../../stores/appStore';

export interface ToyHostHandle {
  reset(): void;
  randomize(): void;
  screenshot(): void;
  updateSetting(key: string, value: number | string | boolean): void;
  getFps(): number;
}

interface Props {
  module: ToyModule;
  toyId: string;
  settings: SettingValues;
  onInteract(): void;
  onComplete(message: string): void;
  onCaption(text: string): void;
  onActivity(active: boolean): void;
}

/** Global count of live animation loops (for the diagnostics page). */
export const liveLoops = { count: 0 };
export const lastFps = { value: 60 };

/**
 * Hosts a toy inside a canvas: owns the rAF loop, DPR-aware sizing,
 * unified pointer events, pausing when hidden, and full cleanup.
 */
const ToyHost = forwardRef<ToyHostHandle, Props>(function ToyHost(
  { module, toyId, settings, onInteract, onComplete, onCaption, onActivity },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const instanceRef = useRef<ToyInstance | null>(null);
  const envRef = useRef<ToyEnv | null>(null);
  const settingsRef = useRef<SettingValues>({ ...settings });
  const fpsRef = useRef(60);

  useImperativeHandle(ref, () => ({
    reset() {
      instanceRef.current?.reset();
      playSfx('swoosh', { volume: 0.7 });
    },
    randomize() {
      instanceRef.current?.randomize();
      playSfx('sparkle', { volume: 0.7 });
    },
    screenshot() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.toBlob((blob) => {
        if (!blob) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(blob);
        a.download = `satisfy-lab-${toyId}.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      });
      playSfx('click');
    },
    updateSetting(key, value) {
      settingsRef.current[key] = value;
      instanceRef.current?.settingChanged?.(key, value);
    },
    getFps: () => fpsRef.current,
  }));

  useEffect(() => {
    const canvas = canvasRef.current!;
    const stage = canvas.parentElement!;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const app = getApp();
    const isMobile = /Mobi|Android/i.test(navigator.userAgent);
    const dpr = Math.min(devicePixelRatio || 1, isMobile ? 2 : 2.5);
    let w = stage.clientWidth;
    let h = stage.clientHeight;
    let raf = 0;
    let destroyed = false;
    let errorCount = 0;

    const size = () => {
      canvas.width = Math.max(1, Math.round(w * dpr));
      canvas.height = Math.max(1, Math.round(h * dpr));
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();

    const env: ToyEnv = {
      canvas,
      ctx,
      width: w,
      height: h,
      dpr,
      theme: resolveTheme(app.theme),
      quality: resolveQuality(app.quality) * (isMobile ? 0.85 : 1),
      reducedMotion: prefersReducedMotion(),
      settings: settingsRef.current,
      sound: {
        play: (name, opts) => playSfx(name, opts),
        get enabled() {
          return true;
        },
      },
      interact() {
        recordInteraction();
        onInteract();
      },
      complete(message = 'Nice! ✨') {
        playSfx('success', { volume: 0.8 });
        onComplete(message);
      },
      caption(text) {
        onCaption(text);
      },
      setCursor(cursor) {
        canvas.style.cursor = cursor;
      },
      vibrate(ms) {
        try {
          navigator.vibrate?.(Math.min(ms, 60));
        } catch { /* unsupported */ }
      },
    };
    envRef.current = env;

    let instance: ToyInstance;
    try {
      instance = module.create(env);
    } catch (err) {
      console.error(`[SatisfyLab] toy "${toyId}" failed to initialize`, err);
      return;
    }
    instanceRef.current = instance;

    // ── Pointer events (mouse / touch / stylus unified) ──────────────────
    const pointers = new Map<number, PointerInfo>();
    let lastActivity = 0;
    let activityShown = false;

    const toInfo = (e: PointerEvent, down: boolean): PointerInfo => {
      const rect = canvas.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      const prev = pointers.get(e.pointerId);
      return {
        id: e.pointerId,
        x,
        y,
        dx: prev ? x - prev.x : 0,
        dy: prev ? y - prev.y : 0,
        pressure: e.pressure || (down ? 0.5 : 0),
        type: e.pointerType,
        down,
      };
    };

    const markActivity = () => {
      lastActivity = performance.now();
      if (!activityShown) {
        activityShown = true;
        onActivity(true);
      }
    };

    const onDown = (e: PointerEvent) => {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      canvas.setPointerCapture?.(e.pointerId);
      const p = toInfo(e, true);
      pointers.set(e.pointerId, p);
      markActivity();
      env.interact();
      try {
        instance.pointerDown?.(p);
      } catch (err) {
        console.error(err);
      }
      e.preventDefault();
    };
    const onMove = (e: PointerEvent) => {
      const down = pointers.has(e.pointerId);
      const p = toInfo(e, down);
      if (down) {
        pointers.set(e.pointerId, p);
        markActivity();
      }
      try {
        instance.pointerMove?.(p);
      } catch (err) {
        console.error(err);
      }
    };
    const endPointer = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      const p = toInfo(e, false);
      pointers.delete(e.pointerId);
      try {
        instance.pointerUp?.(p);
      } catch (err) {
        console.error(err);
      }
    };
    const onWheel = (e: WheelEvent) => {
      if (!instance.wheel) return;
      const rect = canvas.getBoundingClientRect();
      instance.wheel(e.deltaY, e.clientX - rect.left, e.clientY - rect.top);
      e.preventDefault();
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.target !== document.body && e.target !== canvas) return;
      const handled = instance.keyDown?.(e.key);
      if (handled) e.preventDefault();
    };

    canvas.addEventListener('pointerdown', onDown);
    canvas.addEventListener('pointermove', onMove);
    canvas.addEventListener('pointerup', endPointer);
    canvas.addEventListener('pointercancel', endPointer);
    canvas.addEventListener('wheel', onWheel, { passive: false });
    window.addEventListener('keydown', onKey);
    // Block context menu inside toys (long-press on mobile).
    const onCtx = (e: Event) => e.preventDefault();
    canvas.addEventListener('contextmenu', onCtx);

    // ── Resize (debounced) ───────────────────────────────────────────────
    let resizeTimer: number;
    const ro = new ResizeObserver(() => {
      clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        if (destroyed) return;
        w = stage.clientWidth;
        h = stage.clientHeight;
        env.width = w;
        env.height = h;
        size();
        try {
          instance.resize?.(w, h);
          instance.render();
        } catch (err) {
          console.error(err);
        }
      }, 120);
    });
    ro.observe(stage);

    // ── Main loop ────────────────────────────────────────────────────────
    let last = performance.now();
    let fpsAccum = 0;
    let fpsFrames = 0;
    liveLoops.count++;

    const loop = (now: number) => {
      if (destroyed) return;
      raf = requestAnimationFrame(loop);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      fpsAccum += dt;
      fpsFrames++;
      if (fpsAccum >= 1) {
        fpsRef.current = Math.round(fpsFrames / fpsAccum);
        lastFps.value = fpsRef.current;
        fpsAccum = 0;
        fpsFrames = 0;
        const th = resolveTheme(getApp().theme);
        if (th !== env.theme) {
          env.theme = th;
          try {
            instance.themeChanged?.(th);
          } catch { /* ignore */ }
        }
      }
      // Reveal controls again once interaction pauses.
      if (activityShown && performance.now() - lastActivity > 1600 && pointers.size === 0) {
        activityShown = false;
        onActivity(false);
      }
      if (document.hidden) return;
      try {
        instance.update(dt, now / 1000);
        instance.render();
        errorCount = 0;
      } catch (err) {
        if (++errorCount > 10) {
          console.error(`[SatisfyLab] toy "${toyId}" crashed repeatedly; stopping loop`, err);
          cancelAnimationFrame(raf);
        }
      }
    };
    raf = requestAnimationFrame(loop);

    return () => {
      destroyed = true;
      liveLoops.count--;
      cancelAnimationFrame(raf);
      clearTimeout(resizeTimer);
      ro.disconnect();
      canvas.removeEventListener('pointerdown', onDown);
      canvas.removeEventListener('pointermove', onMove);
      canvas.removeEventListener('pointerup', endPointer);
      canvas.removeEventListener('pointercancel', endPointer);
      canvas.removeEventListener('wheel', onWheel);
      canvas.removeEventListener('contextmenu', onCtx);
      window.removeEventListener('keydown', onKey);
      try {
        instance.destroy?.();
      } catch { /* ignore */ }
      instanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [module, toyId]);

  return <canvas ref={canvasRef} className="toy-canvas" />;
});

export default ToyHost;
