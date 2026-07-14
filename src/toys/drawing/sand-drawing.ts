import type { ToyModule } from '../../types';
import { makeNoise2D, rand } from '../../engines/utils';

/** Sand Drawing — carve grooves in soft sand, then shake it smooth. */

const toy: ToyModule = {
  settings: [
    { key: 'finger', label: 'Finger size', type: 'range', min: 6, max: 30, default: 14 },
    { key: 'sandTone', label: 'Sand tone', type: 'select', default: 'beach',
      options: [
        { value: 'beach', label: 'Beach gold' },
        { value: 'white', label: 'Zen white' },
        { value: 'red', label: 'Desert red' },
        { value: 'black', label: 'Volcanic' },
      ] },
  ],
  create(env) {
    let acc: HTMLCanvasElement;
    let accCtx: CanvasRenderingContext2D;
    let last: { x: number; y: number } | null = null;
    let shakeT = 0;
    let soundAt = 0;
    const noise = makeNoise2D(17);

    const TONES: Record<string, { base: string; groove: string; ridge: string }> = {
      beach: { base: '#dcc394', groove: '#a8895c', ridge: '#f0e0bc' },
      white: { base: '#e8e2d4', groove: '#b0a894', ridge: '#faf7ee' },
      red: { base: '#c98a68', groove: '#93583c', ridge: '#e8b494' },
      black: { base: '#4a4844', groove: '#28262a', ridge: '#6c6a64' },
    };

    const paintSand = () => {
      const t = TONES[String(env.settings.sandTone)] ?? TONES.beach;
      accCtx.fillStyle = t.base;
      accCtx.fillRect(0, 0, acc.width, acc.height);
      // Grain speckles
      for (let i = 0; i < acc.width * acc.height * 0.004; i++) {
        const x = rand(acc.width);
        const y = rand(acc.height);
        const n = noise(x * 0.02, y * 0.02);
        accCtx.fillStyle = n > 0 ? `rgba(255,255,255,${0.05 + n * 0.06})` : `rgba(0,0,0,${0.04 - n * 0.05})`;
        accCtx.fillRect(x, y, 2, 2);
      }
    };

    const build = () => {
      acc = document.createElement('canvas');
      acc.width = Math.max(2, env.width);
      acc.height = Math.max(2, env.height);
      accCtx = acc.getContext('2d')!;
      paintSand();
    };
    build();
    env.setCursor('pointer');

    const carve = (x1: number, y1: number, x2: number, y2: number) => {
      const t = TONES[String(env.settings.sandTone)] ?? TONES.beach;
      const w = Number(env.settings.finger);
      const c = accCtx;
      c.lineCap = 'round';
      // Ridge (pushed-up sand on both sides)
      c.strokeStyle = t.ridge;
      c.lineWidth = w * 1.9;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      // Groove
      c.strokeStyle = t.groove;
      c.lineWidth = w;
      c.beginPath();
      c.moveTo(x1, y1);
      c.lineTo(x2, y2);
      c.stroke();
      // Groove inner shadow
      c.strokeStyle = 'rgba(0,0,0,0.14)';
      c.lineWidth = w * 0.45;
      c.beginPath();
      c.moveTo(x1 + 1, y1 + 2);
      c.lineTo(x2 + 1, y2 + 2);
      c.stroke();
    };

    return {
      update(dt) {
        if (shakeT > 0) {
          shakeT -= dt;
          // Progressive smoothing: fade sand back over the drawing.
          accCtx.globalAlpha = 0.16;
          const t = TONES[String(env.settings.sandTone)] ?? TONES.beach;
          accCtx.fillStyle = t.base;
          accCtx.fillRect(0, 0, acc.width, acc.height);
          accCtx.globalAlpha = 1;
          if (shakeT <= 0) paintSand();
        }
      },

      render() {
        const { ctx, width, height } = env;
        const shake = shakeT > 0 ? Math.sin(performance.now() * 0.09) * 5 * shakeT : 0;
        ctx.save();
        ctx.translate(shake, 0);
        ctx.drawImage(acc, 0, 0);
        ctx.restore();
        // Tray frame
        ctx.strokeStyle = env.theme === 'dark' ? '#54432f' : '#a8794e';
        ctx.lineWidth = 14;
        ctx.strokeRect(7, 7, width - 14, height - 14);
      },

      pointerDown(p) {
        last = { x: p.x, y: p.y };
        carve(p.x, p.y, p.x + 0.1, p.y + 0.1);
        env.sound.play('sand', { volume: 0.5 });
      },
      pointerMove(p) {
        if (!p.down || !last) return;
        carve(last.x, last.y, p.x, p.y);
        last = { x: p.x, y: p.y };
        const now = performance.now();
        if (now - soundAt > 190) {
          soundAt = now;
          env.sound.play('sand', { volume: 0.4, pitch: 1.1 });
          env.caption('sand shifting');
        }
      },
      pointerUp() {
        last = null;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'sandTone') build();
      },
      reset() {
        // Shake the tray smooth — the reset animation IS the toy here.
        shakeT = 1;
        env.sound.play('sand', { volume: 0.9, pitch: 0.7 });
        env.caption('shake shake');
      },
      randomize() {
        const keys = Object.keys(TONES);
        env.settings.sandTone = keys[Math.floor(Math.random() * keys.length)];
        build();
      },
    };
  },
};

export default toy;
