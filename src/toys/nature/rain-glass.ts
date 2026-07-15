import type { ToyModule } from '../../types';
import { rand, TAU } from '../../engines/utils';

/** Rain on Glass — drops collect, merge and race down the window. */

interface Drop {
  x: number;
  y: number;
  r: number;
  vy: number;
  wobble: number;
  trail: number; // leaves a wet streak while sliding
}

const toy: ToyModule = {
  settings: [
    { key: 'intensity', label: 'Rain intensity', type: 'range', min: 5, max: 60, default: 24 },
    { key: 'tiltG', label: 'Window tilt', type: 'range', min: -30, max: 30, default: 0 },
    { key: 'scene', label: 'Outside', type: 'select', default: 'city',
      options: [
        { value: 'city', label: 'City lights' },
        { value: 'forest', label: 'Misty forest' },
        { value: 'harbor', label: 'Harbor dusk' },
      ] },
  ],
  create(env) {
    let drops: Drop[] = [];
    let streaks!: HTMLCanvasElement;
    let streakCtx!: CanvasRenderingContext2D;
    let wiped!: HTMLCanvasElement; // wipe layer: transparent = wiped clear
    let wipedCtx!: CanvasRenderingContext2D;
    let lastWipe: { x: number; y: number } | null = null;
    let soundAt = 0;

    const build = () => {
      drops = [];
      streaks = document.createElement('canvas');
      streaks.width = Math.max(2, env.width);
      streaks.height = Math.max(2, env.height);
      streakCtx = streaks.getContext('2d')!;
      wiped = document.createElement('canvas');
      wiped.width = streaks.width;
      wiped.height = streaks.height;
      wipedCtx = wiped.getContext('2d')!;
      // Initial mist over the whole glass.
      wipedCtx.fillStyle = 'rgba(200,215,228,0.16)';
      wipedCtx.fillRect(0, 0, wiped.width, wiped.height);
    };
    build();
    env.setCursor('pointer');

    return {
      update(dt) {
        const intensity = Number(env.settings.intensity);
        const tilt = Number(env.settings.tiltG) / 30;
        // Spawn new drops
        if (Math.random() < intensity * dt * 1.4 && drops.length < 220 * env.quality) {
          drops.push({
            x: rand(env.width),
            y: rand(env.height * 0.4),
            r: rand(1.6, 4.4),
            vy: 0,
            wobble: rand(TAU),
            trail: 0,
          });
          const now = performance.now();
          if (now - soundAt > 900) {
            soundAt = now;
            env.sound.play('drip', { volume: 0.12, pitch: rand(0.8, 1.4) });
            env.caption('rain pattering');
          }
        }
        // Streak layer slowly fades (dries)
        streakCtx.fillStyle = 'rgba(0,0,0,0.012)';
        streakCtx.globalCompositeOperation = 'destination-out';
        streakCtx.fillRect(0, 0, streaks.width, streaks.height);
        streakCtx.globalCompositeOperation = 'source-over';

        for (const d of [...drops]) {
          d.wobble += dt * 3;
          // Big drops slide; small ones cling.
          if (d.r > 3.4) {
            d.vy += (d.r - 3) * 46 * dt;
            d.vy *= 0.96;
            d.y += d.vy * dt;
            d.x += (Math.sin(d.wobble) * 0.5 + tilt * d.vy * 0.03) * (dt * 60) * 0.4;
            d.trail = 1;
            // wet streak behind
            streakCtx.fillStyle = 'rgba(180,200,220,0.16)';
            streakCtx.fillRect(d.x - d.r * 0.4, d.y - d.vy * dt - 2, d.r * 0.8, d.vy * dt + 4);
            d.r = Math.max(2.4, d.r - dt * 0.36); // sheds water while sliding
          } else {
            d.r += dt * 0.16; // slowly grows from mist
          }
          if (d.y > env.height + 10) drops.splice(drops.indexOf(d), 1);
        }
        // Merge close drops
        for (let i = 0; i < drops.length; i++) {
          for (let j = i + 1; j < drops.length; j++) {
            const a = drops[i];
            const b = drops[j];
            const dx = a.x - b.x;
            const dy = a.y - b.y;
            if (dx * dx + dy * dy < (a.r + b.r) * (a.r + b.r) * 0.55) {
              const bigger = a.r >= b.r ? a : b;
              const smaller = bigger === a ? b : a;
              bigger.r = Math.min(9, Math.sqrt(bigger.r * bigger.r + smaller.r * smaller.r));
              bigger.vy = Math.max(bigger.vy, 8);
              drops.splice(drops.indexOf(smaller), 1);
              if (Math.random() < 0.2) env.sound.play('drip', { volume: 0.14, pitch: 1.8 });
              j--;
            }
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        const scene = String(env.settings.scene);
        // Blurred outside scene
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        if (scene === 'city') {
          bg.addColorStop(0, dark ? '#181c30' : '#3a4468');
          bg.addColorStop(1, dark ? '#2a2038' : '#584868');
        } else if (scene === 'forest') {
          bg.addColorStop(0, dark ? '#1c2822' : '#5c7a68');
          bg.addColorStop(1, dark ? '#141e18' : '#3d5a48');
        } else {
          bg.addColorStop(0, dark ? '#20263a' : '#5a6890');
          bg.addColorStop(1, dark ? '#38283a' : '#a86a58');
        }
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);
        // Bokeh lights
        const lightColors = scene === 'city'
          ? ['#f2c86a', '#e88a6a', '#8ac0f2', '#f2f2c8']
          : scene === 'forest'
            ? ['#c8e0a8', '#e8f2c8', '#a8c888']
            : ['#f2b46a', '#e8dca8', '#88b8e0'];
        for (let i = 0; i < 22; i++) {
          const lx = ((i * 173) % width);
          const ly = scene === 'city' ? ((i * 97) % (height * 0.8)) : ((i * 131) % height);
          const lr = 8 + ((i * 37) % 26);
          const g = ctx.createRadialGradient(lx, ly, 1, lx, ly, lr);
          const col = lightColors[i % lightColors.length];
          g.addColorStop(0, col + 'aa');
          g.addColorStop(1, col + '00');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(lx, ly, lr, 0, TAU);
          ctx.fill();
        }

        // Mist + wipes
        ctx.drawImage(wiped, 0, 0);
        // Wet streaks
        ctx.drawImage(streaks, 0, 0);

        // Drops (bright rim + refracted core)
        for (const d of drops) {
          const g = ctx.createRadialGradient(d.x - d.r * 0.3, d.y - d.r * 0.35, 0.4, d.x, d.y, d.r);
          g.addColorStop(0, 'rgba(255,255,255,0.85)');
          g.addColorStop(0.35, 'rgba(210,228,245,0.4)');
          g.addColorStop(1, 'rgba(160,190,215,0.28)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.ellipse(d.x, d.y, d.r, d.r * (1 + Math.min(0.5, d.vy * 0.006)), 0, 0, TAU);
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.32)';
          ctx.lineWidth = 0.8;
          ctx.stroke();
        }
        // Window frame
        ctx.strokeStyle = dark ? '#3a3540' : '#5c5044';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, width - 14, height - 14);
      },

      pointerDown(p) {
        lastWipe = { x: p.x, y: p.y };
      },
      pointerMove(p) {
        if (!p.down || !lastWipe) return;
        // Wipe mist + drops away
        wipedCtx.globalCompositeOperation = 'destination-out';
        wipedCtx.lineCap = 'round';
        wipedCtx.lineWidth = 70;
        wipedCtx.strokeStyle = 'rgba(0,0,0,0.9)';
        wipedCtx.beginPath();
        wipedCtx.moveTo(lastWipe.x, lastWipe.y);
        wipedCtx.lineTo(p.x, p.y);
        wipedCtx.stroke();
        wipedCtx.globalCompositeOperation = 'source-over';
        streakCtx.globalCompositeOperation = 'destination-out';
        streakCtx.lineWidth = 70;
        streakCtx.lineCap = 'round';
        streakCtx.strokeStyle = 'rgba(0,0,0,0.95)';
        streakCtx.beginPath();
        streakCtx.moveTo(lastWipe.x, lastWipe.y);
        streakCtx.lineTo(p.x, p.y);
        streakCtx.stroke();
        streakCtx.globalCompositeOperation = 'source-over';
        drops = drops.filter((d) => {
          const dist = Math.hypot(d.x - p.x, d.y - p.y);
          return dist > 42;
        });
        lastWipe = { x: p.x, y: p.y };
        const now = performance.now();
        if (now - soundAt > 350 && Math.hypot(p.dx, p.dy) > 5) {
          soundAt = now;
          env.sound.play('scrape', { volume: 0.18, pitch: 2.4 });
          env.caption('wiping the glass');
        }
      },
      pointerUp() {
        lastWipe = null;
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const s = ['city', 'forest', 'harbor'];
        env.settings.scene = s[Math.floor(Math.random() * s.length)];
        env.settings.intensity = Math.round(rand(10, 55));
        build();
      },
    };
  },
};

export default toy;
