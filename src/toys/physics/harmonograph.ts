import type { ToyModule } from '../../types';
import { getPalette, paletteOptions, rand } from '../../engines/utils';

/** Pendulum Harmonograph — decaying pendulums draw evolving geometry. */

const toy: ToyModule = {
  settings: [
    { key: 'freqX', label: 'X frequency', type: 'range', min: 1, max: 8, step: 0.25, default: 3 },
    { key: 'freqY', label: 'Y frequency', type: 'range', min: 1, max: 8, step: 0.25, default: 2 },
    { key: 'decay', label: 'Pendulum decay', type: 'range', min: 1, max: 20, default: 6 },
    { key: 'phase', label: 'Phase shift', type: 'range', min: 0, max: 180, default: 90 },
    { key: 'palette', label: 'Ink', type: 'select', default: 'ocean', options: paletteOptions },
    { key: 'running', label: 'Drawing', type: 'toggle', default: true },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let t = 0;
    let lastPt: { x: number; y: number } | null = null;
    let colorT = 0;
    let ampScale = 1;

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      accCtx.fillStyle = env.theme === 'dark' ? '#1a1922' : '#faf7f0';
      accCtx.fillRect(0, 0, acc.width, acc.height);
      t = 0;
      lastPt = null;
      ampScale = 1;
    };
    build();
    env.setCursor('pointer');

    const penAt = (tt: number) => {
      const fx = Number(env.settings.freqX);
      const fy = Number(env.settings.freqY);
      const decay = Number(env.settings.decay) / 1000;
      const phase = (Number(env.settings.phase) / 180) * Math.PI;
      const ax = env.width * 0.36 * Math.exp(-decay * tt * 8) * ampScale;
      const ay = env.height * 0.36 * Math.exp(-decay * tt * 7) * ampScale;
      return {
        x: env.width / 2 + ax * Math.sin(fx * tt + phase) * Math.exp(-decay * tt * 3),
        y: env.height / 2 + ay * Math.sin(fy * tt),
        amp: Math.max(ax / env.width, ay / env.height),
      };
    };

    return {
      update(dt) {
        if (!env.settings.running) return;
        const colors = getPalette(env.settings.palette);
        const steps = 26;
        const c = accCtx;
        for (let i = 0; i < steps; i++) {
          const nt = t + dt * 2.4 / steps * 8;
          const p = penAt(nt);
          if (p.amp < 0.006) {
            env.settings.running = false;
            env.complete('The pendulums came to rest 📈');
            break;
          }
          if (lastPt) {
            colorT += 0.0016;
            c.strokeStyle = colors[Math.floor(colorT) % colors.length];
            c.globalAlpha = 0.55;
            c.lineWidth = 1.1;
            c.lineCap = 'round';
            c.beginPath();
            c.moveTo(lastPt.x, lastPt.y);
            c.lineTo(p.x, p.y);
            c.stroke();
            c.globalAlpha = 1;
          }
          lastPt = { x: p.x, y: p.y };
          t = nt;
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        ctx.drawImage(acc, 0, 0);
        // Pen indicator
        if (env.settings.running && lastPt) {
          ctx.fillStyle = theme === 'dark' ? '#f2d060' : '#e0803c';
          ctx.beginPath();
          ctx.arc(lastPt.x, lastPt.y, 4, 0, Math.PI * 2);
          ctx.fill();
        }
        if (!env.settings.running && t === 0) {
          ctx.fillStyle = theme === 'dark' ? 'rgba(255,255,255,0.5)' : 'rgba(60,50,60,0.5)';
          ctx.font = '700 14px system-ui, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('tap to swing the pendulums', width / 2, height / 2);
        }
      },

      pointerDown() {
        if (!env.settings.running) {
          env.settings.running = true;
          if (t > 0) build();
          env.settings.running = true;
        }
        env.sound.play('boing', { volume: 0.4, pitch: 0.7 });
        env.caption('pendulums released');
      },
      settingChanged(key) {
        if (key !== 'running' && key !== 'palette') {
          build();
          env.settings.running = true;
        }
      },
      resize() { build(); },
      themeChanged() { build(); },
      reset() {
        build();
        env.settings.running = true;
      },
      randomize() {
        env.settings.freqX = 1 + Math.round(rand(0, 28)) / 4;
        env.settings.freqY = 1 + Math.round(rand(0, 28)) / 4;
        env.settings.phase = Math.round(rand(0, 180));
        env.settings.decay = Math.round(rand(2, 16));
        const keys = paletteOptions.map((o) => o.value);
        env.settings.palette = keys[Math.floor(Math.random() * keys.length)];
        build();
        env.settings.running = true;
      },
    };
  },
};

export default toy;
