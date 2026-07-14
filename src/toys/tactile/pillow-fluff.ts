import type { ToyModule } from '../../types';
import { clamp, rand, TAU } from '../../engines/utils';

/** Pillow Fluffing — punch the lumps, fluff the flat spots, reach evenness. */

const toy: ToyModule = {
  settings: [
    { key: 'segments', label: 'Pillow detail', type: 'range', min: 10, max: 28, default: 18 },
    { key: 'color', label: 'Pillowcase', type: 'select', default: 'cloud',
      options: [
        { value: 'cloud', label: 'Cloud white' },
        { value: 'blush', label: 'Blush' },
        { value: 'sky', label: 'Sky' },
        { value: 'butter', label: 'Butter' },
      ] },
  ],
  create(env) {
    let bumps: number[] = []; // radial offsets, target is 0
    let vel: number[] = [];
    let evenness = 0;
    let done = false;

    const COLORS: Record<string, { a: string; b: string }> = {
      cloud: { a: '#ffffff', b: '#dfe3ea' },
      blush: { a: '#ffe1e8', b: '#f0b9c8' },
      sky: { a: '#ddeeff', b: '#aecdea' },
      butter: { a: '#fff3d0', b: '#eed79a' },
    };

    const N = () => Math.round(Number(env.settings.segments));

    const build = () => {
      const n = N();
      bumps = Array.from({ length: n }, () => rand(-0.45, 0.45));
      vel = Array.from({ length: n }, () => 0);
      done = false;
    };
    build();
    env.setCursor('pointer');

    const center = () => ({ cx: env.width / 2, cy: env.height / 2, rx: Math.min(env.width * 0.34, 280), ry: Math.min(env.height * 0.26, 180) });

    return {
      update(dt) {
        // Springy settle
        for (let i = 0; i < bumps.length; i++) {
          const spring = -bumps[i] * 2.2 - vel[i] * 2.8;
          vel[i] += spring * dt;
          bumps[i] += vel[i] * dt;
        }
        let total = 0;
        for (const b of bumps) total += Math.abs(b);
        evenness = clamp(1 - total / bumps.length / 0.25, 0, 1);
        if (evenness > 0.93 && !done) {
          done = true;
          env.complete('Perfectly fluffed! 🛏️');
        }
        if (evenness < 0.8) done = false;
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#262230' : '#efe8e4';
        ctx.fillRect(0, 0, width, height);
        const { cx, cy, rx, ry } = center();
        const col = COLORS[String(env.settings.color)] ?? COLORS.cloud;
        const n = bumps.length;

        // Shadow
        ctx.fillStyle = 'rgba(0,0,0,0.12)';
        ctx.beginPath();
        ctx.ellipse(cx, cy + ry + 22, rx * 0.9, 18, 0, 0, TAU);
        ctx.fill();

        // Pillow outline with bumpy radius
        ctx.beginPath();
        for (let i = 0; i <= n; i++) {
          const a = (i / n) * TAU;
          const b = bumps[i % n];
          const x = cx + Math.cos(a) * rx * (1 + b * 0.4);
          const y = cy + Math.sin(a) * ry * (1 + b * 0.5);
          if (i === 0) ctx.moveTo(x, y);
          else {
            const pa = ((i - 0.5) / n) * TAU;
            const pb = bumps[(i - 1) % n];
            const px = cx + Math.cos(pa) * rx * (1 + ((pb + b) / 2) * 0.4);
            const py = cy + Math.sin(pa) * ry * (1 + ((pb + b) / 2) * 0.5);
            ctx.quadraticCurveTo(px, py, x, y);
          }
        }
        ctx.closePath();
        const g = ctx.createRadialGradient(cx - rx * 0.3, cy - ry * 0.4, 20, cx, cy, rx * 1.3);
        g.addColorStop(0, col.a);
        g.addColorStop(1, col.b);
        ctx.fillStyle = g;
        ctx.fill();
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : 'rgba(80,70,90,0.25)';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Center seam
        ctx.strokeStyle = 'rgba(0,0,0,0.08)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rx * 0.55, ry * 0.5, 0, 0, TAU);
        ctx.stroke();

        // Evenness meter
        ctx.fillStyle = dark ? '#3a3644' : '#ddd4cc';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 110, 20, 220, 14, 7);
        ctx.fill();
        ctx.fillStyle = evenness > 0.9 ? '#6fce8e' : '#f0a860';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 110, 20, 220 * evenness, 14, 7);
        ctx.fill();
        ctx.fillStyle = dark ? '#c7c2bb' : '#6a645c';
        ctx.font = '700 12px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`evenness ${(evenness * 100) | 0}%`, width / 2, 50);
      },

      pointerDown(p) {
        const { cx, cy, rx, ry } = center();
        const dx = (p.x - cx) / rx;
        const dy = (p.y - cy) / ry;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.6) return;
        const a = Math.atan2(dy, dx);
        const n = bumps.length;
        let i = Math.round(((a + TAU) % TAU) / TAU * n) % n;
        // Punch: press a bump inward; the spring makes neighbors ripple.
        const isLump = bumps[i] > 0.05;
        const strength = isLump ? -1.4 : 1.2;
        vel[i] += strength;
        vel[(i + 1) % n] += strength * 0.5;
        vel[(i - 1 + n) % n] += strength * 0.5;
        env.sound.play(isLump ? 'thud' : 'squish', { volume: 0.7, pitch: isLump ? 1 : 1.4 });
        env.caption(isLump ? 'punch!' : 'fluff');
        env.vibrate(18);
      },

      settingChanged(key) {
        if (key === 'segments') build();
      },
      reset() { build(); },
      randomize() {
        const keys = ['cloud', 'blush', 'sky', 'butter'];
        env.settings.color = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
