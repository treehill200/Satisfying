import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Lava Lamp — drag, split, merge, heat and cool floating wax blobs. */

interface Blob {
  x: number; y: number;
  vx: number; vy: number;
  r: number;
  temp: number; // 0 cold (sinks) .. 1 hot (rises)
  wob: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'heat', label: 'Lamp heat', type: 'range', min: 0, max: 100, default: 60 },
    { key: 'colors', label: 'Lamp style', type: 'select', default: 'sunset',
      options: [
        { value: 'sunset', label: 'Sunset orange' },
        { value: 'magma', label: 'Pink magma' },
        { value: 'emerald', label: 'Emerald' },
        { value: 'violet', label: 'Violet dream' },
      ] },
    { key: 'count', label: 'Wax amount', type: 'range', min: 3, max: 10, default: 6 },
  ],
  create(env) {
    let blobs: Blob[] = [];
    let dragBlob: Blob | null = null;
    let dragId = -1;

    const STYLES: Record<string, { wax: string; waxHi: string; fluid1: string; fluid2: string }> = {
      sunset: { wax: '#ff7a4d', waxHi: '#ffc09a', fluid1: '#5a2a55', fluid2: '#2a1a3e' },
      magma: { wax: '#ff5f9e', waxHi: '#ffc0d8', fluid1: '#3a1a45', fluid2: '#1c1030' },
      emerald: { wax: '#4ed8a0', waxHi: '#baf5dc', fluid1: '#123a45', fluid2: '#0a2030' },
      violet: { wax: '#a97ef5', waxHi: '#dcc8ff', fluid1: '#2a1a55', fluid2: '#140f30' },
    };

    const lampRect = () => {
      const w = Math.min(env.width * 0.5, 320);
      return { x: (env.width - w) / 2, y: 40, w, h: env.height - 100 };
    };

    const build = () => {
      blobs = [];
      const L = lampRect();
      const n = Number(env.settings.count);
      for (let i = 0; i < n; i++) {
        blobs.push({
          x: L.x + rand(0.25, 0.75) * L.w,
          y: L.y + rand(0.2, 0.9) * L.h,
          vx: 0, vy: 0,
          r: rand(24, 48),
          temp: rand(0, 1),
          wob: rand(TAU),
        });
      }
    };
    build();
    env.setCursor('grab');

    return {
      update(dt, t) {
        const L = lampRect();
        const heat = Number(env.settings.heat) / 100;
        for (const b of blobs) {
          if (b === dragBlob) continue;
          // Heat from the bottom, cooling at the top.
          const relY = (b.y - L.y) / L.h; // 0 top, 1 bottom
          b.temp = clamp(b.temp + (relY > 0.75 ? heat * dt * 0.35 : 0) - (relY < 0.25 ? dt * 0.3 : dt * 0.02), 0, 1);
          const buoy = (b.temp - 0.45) * 60;
          b.vy += -buoy * dt * 3;
          b.vy *= 0.985;
          b.vx *= 0.985;
          b.vx += Math.sin(t * 0.6 + b.wob) * 1.4 * dt * 10;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          // Keep inside lamp
          if (b.x < L.x + b.r * 0.7) { b.x = L.x + b.r * 0.7; b.vx = Math.abs(b.vx) * 0.5; }
          if (b.x > L.x + L.w - b.r * 0.7) { b.x = L.x + L.w - b.r * 0.7; b.vx = -Math.abs(b.vx) * 0.5; }
          if (b.y < L.y + b.r * 0.8) { b.y = L.y + b.r * 0.8; b.vy = Math.abs(b.vy) * 0.3; }
          if (b.y > L.y + L.h - b.r * 0.8) { b.y = L.y + L.h - b.r * 0.8; b.vy = -Math.abs(b.vy) * 0.3; }
        }
        // Merge overlapping slow blobs.
        for (let i = 0; i < blobs.length; i++) {
          for (let j = i + 1; j < blobs.length; j++) {
            const a = blobs[i];
            const b = blobs[j];
            if (a === dragBlob || b === dragBlob) continue;
            const d = Math.hypot(a.x - b.x, a.y - b.y);
            if (d < (a.r + b.r) * 0.6 && blobs.length > 2) {
              const area = a.r * a.r + b.r * b.r;
              a.r = Math.min(70, Math.sqrt(area));
              a.x = (a.x + b.x) / 2;
              a.y = (a.y + b.y) / 2;
              a.temp = (a.temp + b.temp) / 2;
              blobs.splice(j, 1);
              env.sound.play('bubble', { volume: 0.5, pitch: 0.7 });
              env.caption('blobs merge');
              j--;
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const S = STYLES[String(env.settings.colors)] ?? STYLES.sunset;
        ctx.fillStyle = dark ? '#1d1a22' : '#ebe4da';
        ctx.fillRect(0, 0, width, height);
        const L = lampRect();

        // Lamp body (tapered glass)
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(L.x + L.w * 0.14, L.y);
        ctx.lineTo(L.x + L.w * 0.86, L.y);
        ctx.lineTo(L.x + L.w, L.y + L.h);
        ctx.lineTo(L.x, L.y + L.h);
        ctx.closePath();
        const fluid = ctx.createLinearGradient(0, L.y, 0, L.y + L.h);
        fluid.addColorStop(0, S.fluid1);
        fluid.addColorStop(1, S.fluid2);
        ctx.fillStyle = fluid;
        ctx.fill();
        ctx.clip();

        // Wax blobs (soft, wobbly)
        for (const b of blobs) {
          const wobX = 1 + Math.sin(performance.now() * 0.002 + b.wob) * 0.08;
          const wobY = 1 + Math.cos(performance.now() * 0.0016 + b.wob) * 0.1;
          const g = ctx.createRadialGradient(b.x - b.r * 0.3, b.y - b.r * 0.3, b.r * 0.1, b.x, b.y, b.r);
          g.addColorStop(0, S.waxHi);
          g.addColorStop(1, S.wax);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(b.x, b.y, b.r * wobX, b.r * wobY, 0, 0, TAU);
          ctx.fill();
        }
        // Glass sheen
        ctx.fillStyle = 'rgba(255,255,255,0.09)';
        ctx.fillRect(L.x + L.w * 0.12, L.y, L.w * 0.1, L.h);
        ctx.restore();

        // Base + cap
        ctx.fillStyle = dark ? '#4d4658' : '#8f8574';
        ctx.beginPath();
        ctx.moveTo(L.x - 14, L.y + L.h);
        ctx.lineTo(L.x + L.w + 14, L.y + L.h);
        ctx.lineTo(L.x + L.w * 0.72, height - 8);
        ctx.lineTo(L.x + L.w * 0.28, height - 8);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(L.x + L.w * 0.14, L.y);
        ctx.lineTo(L.x + L.w * 0.86, L.y);
        ctx.lineTo(L.x + L.w * 0.68, L.y - 26);
        ctx.lineTo(L.x + L.w * 0.32, L.y - 26);
        ctx.closePath();
        ctx.fill();
        // Heat glow at base
        const heat = Number(env.settings.heat) / 100;
        const glow = ctx.createRadialGradient(L.x + L.w / 2, L.y + L.h, 8, L.x + L.w / 2, L.y + L.h, 100);
        glow.addColorStop(0, `rgba(255,150,60,${heat * 0.5})`);
        glow.addColorStop(1, 'rgba(255,150,60,0)');
        ctx.fillStyle = glow;
        ctx.fillRect(L.x, L.y + L.h - 100, L.w, 100);
      },

      pointerDown(p) {
        for (const b of blobs) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < b.r + 8) {
            dragBlob = b;
            dragId = p.id;
            env.sound.play('squish', { volume: 0.5, pitch: 0.8 });
            env.setCursor('grabbing');
            return;
          }
        }
        // Tap empty space near a blob → split the largest nearby blob.
        let biggest: Blob | null = null;
        for (const b of blobs) {
          if (Math.hypot(b.x - p.x, b.y - p.y) < b.r * 2.4 && (!biggest || b.r > biggest.r)) biggest = b;
        }
        if (biggest && biggest.r > 22 && blobs.length < 14) {
          const nr = biggest.r / Math.SQRT2;
          biggest.r = nr;
          blobs.push({
            x: biggest.x + nr, y: biggest.y,
            vx: 40, vy: rand(-20, 20),
            r: nr, temp: biggest.temp, wob: rand(TAU),
          });
          biggest.vx = -40;
          env.sound.play('pop', { volume: 0.6, pitch: 0.6 });
          env.caption('blob splits');
        }
      },
      pointerMove(p) {
        if (dragBlob && p.id === dragId && p.down) {
          dragBlob.x = p.x;
          dragBlob.y = p.y;
          dragBlob.vx = p.dx * 18;
          dragBlob.vy = p.dy * 18;
        }
      },
      pointerUp(p) {
        if (dragBlob && p.id === dragId) {
          dragBlob = null;
          env.setCursor('grab');
        }
      },
      settingChanged(key) {
        if (key === 'count') build();
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const keys = ['sunset', 'magma', 'emerald', 'violet'];
        env.settings.colors = keys[Math.floor(Math.random() * keys.length)];
        env.settings.heat = Math.round(rand(30, 95));
        build();
      },
    };
  },
};

export default toy;
