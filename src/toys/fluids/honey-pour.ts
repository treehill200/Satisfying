import type { ToyModule } from '../../types';
import { clamp, rand } from '../../engines/utils';

/** Honey Pour — thick strands of honey pile up and slowly self-level. */

const toy: ToyModule = {
  settings: [
    { key: 'viscosity', label: 'Thickness', type: 'range', min: 10, max: 95, default: 65 },
    { key: 'flavor', label: 'Syrup', type: 'select', default: 'honey',
      options: [
        { value: 'honey', label: 'Golden honey' },
        { value: 'maple', label: 'Maple syrup' },
        { value: 'berry', label: 'Berry syrup' },
        { value: 'matcha', label: 'Matcha drizzle' },
      ] },
    { key: 'toast', label: 'Toast on plate', type: 'toggle', default: true },
  ],
  create(env) {
    const COLS = 160;
    let heights = new Float32Array(COLS); // honey height per column
    let pouring = false;
    let pourX = 0.5;
    let streamPhase = 0;
    let poured = 0;
    let soundAt = 0;

    const FLAVORS: Record<string, { a: string; b: string }> = {
      honey: { a: '#ffce54', b: '#e8a020' },
      maple: { a: '#d98e4a', b: '#a05c22' },
      berry: { a: '#e06push', b: '#a03060' },
      matcha: { a: '#a8c86a', b: '#6f9440' },
    };
    // fix accidental invalid color
    FLAVORS.berry = { a: '#e068a8', b: '#a03060' };

    const floorY = () => env.height - 60;
    const toastRect = () => ({
      x: env.width / 2 - 110,
      y: floorY() - 46,
      w: 220,
      h: 46,
    });

    const groundAt = (i: number) => {
      const x = (i / COLS) * env.width;
      const t = toastRect();
      if (env.settings.toast && x > t.x && x < t.x + t.w) return t.y;
      return floorY();
    };

    env.setCursor('pointer');

    return {
      update(dt) {
        const visc = Number(env.settings.viscosity) / 100;
        if (pouring) {
          const i = clamp(Math.floor(pourX * COLS), 1, COLS - 2);
          heights[i] += dt * 130;
          heights[i - 1] += dt * 60;
          heights[i + 1] += dt * 60;
          poured += dt;
          streamPhase += dt * 6;
          const now = performance.now();
          if (now - soundAt > 400) {
            soundAt = now;
            env.sound.play('squish', { volume: 0.25, pitch: 0.5 });
            env.caption('honey flowing');
          }
        }
        // Self-leveling: viscous diffusion between columns.
        const flow = (1.05 - visc) * 12 * dt;
        for (let pass = 0; pass < 2; pass++) {
          for (let i = 0; i < COLS - 1; i++) {
            const gA = groundAt(i);
            const gB = groundAt(i + 1);
            const surfA = gA - heights[i];
            const surfB = gB - heights[i + 1];
            const diff = (surfB - surfA) * flow * 0.5;
            const move = clamp(diff, -heights[i + 1] * 0.5, heights[i] * 0.5);
            heights[i] -= move;
            heights[i + 1] += move;
          }
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#282230' : '#f5ecdd';
        ctx.fillRect(0, 0, width, height);
        // Plate
        ctx.fillStyle = dark ? '#39323f' : '#e0d6c8';
        ctx.beginPath();
        ctx.ellipse(width / 2, floorY() + 26, width * 0.42, 26, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = dark ? '#302a36' : '#efe7da';
        ctx.fillRect(0, floorY(), width, height - floorY());
        // Toast
        if (env.settings.toast) {
          const t = toastRect();
          ctx.fillStyle = '#d9a45e';
          ctx.beginPath();
          ctx.roundRect(t.x, t.y, t.w, t.h, 12);
          ctx.fill();
          ctx.fillStyle = '#eec98e';
          ctx.beginPath();
          ctx.roundRect(t.x + 8, t.y + 6, t.w - 16, t.h - 12, 8);
          ctx.fill();
        }

        const F = FLAVORS[String(env.settings.flavor)] ?? FLAVORS.honey;

        // Honey mound
        ctx.beginPath();
        ctx.moveTo(0, groundAt(0));
        for (let i = 0; i < COLS; i++) {
          const x = (i / (COLS - 1)) * width;
          ctx.lineTo(x, groundAt(i) - heights[i]);
        }
        ctx.lineTo(width, groundAt(COLS - 1));
        // trace ground back (handles the toast step)
        for (let i = COLS - 1; i >= 0; i--) {
          ctx.lineTo((i / (COLS - 1)) * width, groundAt(i));
        }
        ctx.closePath();
        const g = ctx.createLinearGradient(0, height * 0.4, 0, height);
        g.addColorStop(0, F.a);
        g.addColorStop(1, F.b);
        ctx.fillStyle = g;
        ctx.globalAlpha = 0.94;
        ctx.fill();
        ctx.globalAlpha = 1;

        // Spout + stream
        const sx = pourX * width;
        ctx.fillStyle = dark ? '#8d8478' : '#a89478';
        ctx.beginPath();
        ctx.roundRect(sx - 30, 8, 60, 26, 10);
        ctx.fill();
        if (pouring) {
          const i = clamp(Math.floor(pourX * COLS), 0, COLS - 1);
          const top = 34;
          const bottom = groundAt(i) - heights[i];
          ctx.strokeStyle = F.a;
          ctx.lineCap = 'round';
          const sw = 9 + Math.sin(streamPhase) * 2;
          ctx.lineWidth = sw;
          ctx.beginPath();
          ctx.moveTo(sx, top);
          // Slight stream wiggle
          ctx.bezierCurveTo(
            sx + Math.sin(streamPhase * 1.3) * 6, top + (bottom - top) * 0.4,
            sx + Math.sin(streamPhase * 0.9) * 5, top + (bottom - top) * 0.75,
            sx, bottom + 4
          );
          ctx.stroke();
          // Coil where it lands
          ctx.fillStyle = F.a;
          ctx.beginPath();
          ctx.ellipse(sx, bottom + 2, sw * 1.4, sw * 0.6, 0, 0, Math.PI * 2);
          ctx.fill();
        }
      },

      pointerDown(p) {
        pouring = true;
        pourX = clamp(p.x / env.width, 0.05, 0.95);
      },
      pointerMove(p) {
        pourX = clamp(p.x / env.width, 0.05, 0.95);
      },
      pointerUp() {
        pouring = false;
      },
      reset() {
        heights = new Float32Array(COLS);
        poured = 0;
      },
      randomize() {
        const keys = ['honey', 'maple', 'berry', 'matcha'];
        env.settings.flavor = keys[Math.floor(Math.random() * keys.length)];
        env.settings.viscosity = Math.round(rand(30, 90));
        heights = new Float32Array(COLS);
      },
    };
  },
};

export default toy;
