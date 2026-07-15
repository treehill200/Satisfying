import type { ToyModule } from '../../types';
import { damp } from '../../engines/utils';

/** Mechanical Keyboard — thocky keys, reactive lighting, real typing. */

const ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

interface Key {
  ch: string;
  x: number;
  y: number;
  w: number;
  press: number;
  glow: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'switchType', label: 'Switch type', type: 'select', default: 'tactile',
      options: [
        { value: 'linear', label: 'Linear (smooth)' },
        { value: 'tactile', label: 'Tactile (bumpy)' },
        { value: 'clicky', label: 'Clicky (loud)' },
        { value: 'thock', label: 'Thocky (deep)' },
      ] },
    { key: 'lighting', label: 'Lighting', type: 'select', default: 'ripple',
      options: [
        { value: 'ripple', label: 'Ripple' },
        { value: 'rainbow', label: 'Rainbow wave' },
        { value: 'off', label: 'Off' },
      ] },
    { key: 'travel', label: 'Key travel', type: 'range', min: 2, max: 8, default: 5 },
  ],
  create(env) {
    let keys: Key[] = [];
    let typed = '';
    let keystrokes = 0;
    let ripples: { x: number; y: number; t: number }[] = [];

    const build = () => {
      keys = [];
      const kw = Math.min(58, (env.width - 60) / 10.6);
      const kh = kw;
      const totalH = 3 * (kh + 8) + kh;
      const oy = Math.max(90, (env.height - totalH) / 2 + 30);
      ROWS.forEach((row, r) => {
        const rowW = row.length * (kw + 6);
        const ox = (env.width - rowW) / 2 + r * kw * 0.3;
        row.forEach((ch, i) => {
          keys.push({ ch, x: ox + i * (kw + 6), y: oy + r * (kh + 8), w: kw, press: 0, glow: 0 });
        });
      });
      // Space bar
      keys.push({
        ch: ' ',
        x: env.width / 2 - kw * 3,
        y: oy + 3 * (kh + 8),
        w: kw * 6,
        press: 0,
        glow: 0,
      });
      typed = '';
      keystrokes = 0;
    };
    build();
    env.setCursor('pointer');

    const pressKey = (k: Key) => {
      k.press = 1;
      k.glow = 1;
      keystrokes++;
      const st = String(env.settings.switchType);
      if (st === 'linear') env.sound.play('tap', { volume: 0.5, pitch: 1.4 });
      else if (st === 'tactile') env.sound.play('key', { volume: 0.6 });
      else if (st === 'clicky') {
        env.sound.play('click', { volume: 0.8, pitch: 1.2 });
        env.sound.play('key', { volume: 0.4, pitch: 1.3 });
      } else env.sound.play('thud', { volume: 0.5, pitch: 1.8 });
      env.caption(st === 'thock' ? 'thock' : 'clack');
      env.vibrate(8);
      typed = (typed + (k.ch === ' ' ? ' ' : k.ch.toLowerCase())).slice(-28);
      if (String(env.settings.lighting) === 'ripple') {
        ripples.push({ x: k.x + k.w / 2, y: k.y + k.w / 2, t: 0 });
        if (ripples.length > 8) ripples.shift();
      }
      env.interact();
      if (keystrokes === 100) env.complete('100 keystrokes of thock! ⌨️');
    };

    return {
      update(dt) {
        for (const k of keys) {
          k.press = damp(k.press, 0, 14, dt);
          k.glow = damp(k.glow, 0, 3, dt);
        }
        for (const r of ripples) r.t += dt * 3;
        ripples = ripples.filter((r) => r.t < 2);
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        ctx.fillStyle = dark ? '#211f26' : '#e6e0d6';
        ctx.fillRect(0, 0, width, height);

        // Typed text display
        ctx.fillStyle = dark ? '#2c2a33' : '#f5f1e8';
        ctx.beginPath();
        ctx.roundRect(width / 2 - 200, 24, 400, 40, 12);
        ctx.fill();
        ctx.fillStyle = dark ? '#c8e0b8' : '#4a6a3a';
        ctx.font = '600 17px ui-monospace, monospace';
        ctx.textAlign = 'center';
        const caret = Math.floor(performance.now() / 500) % 2 === 0 ? '▌' : ' ';
        ctx.fillText((typed || 'type something…') + caret, width / 2, 50);

        // Keyboard deck
        const first = keys[0];
        const last = keys[keys.length - 1];
        ctx.fillStyle = dark ? '#312e3a' : '#c9c2b2';
        ctx.beginPath();
        ctx.roundRect(first.x - 22, first.y - 22, (width - 2 * (first.x - 22)), last.y + last.w * 0.8 - first.y + 44, 20);
        ctx.fill();

        const lighting = String(env.settings.lighting);
        const travel = Number(env.settings.travel);
        for (const k of keys) {
          const py = k.press * travel;
          // Glow underlay
          let glowColor = 'transparent';
          if (lighting === 'rainbow') {
            const hue = ((k.x + performance.now() * 0.05) % width) / width * 360;
            glowColor = `hsla(${hue}, 80%, 60%, 0.55)`;
          } else if (lighting === 'ripple') {
            let intensity = k.glow;
            for (const r of ripples) {
              const d = Math.hypot(k.x + k.w / 2 - r.x, k.y + k.w / 2 - r.y);
              const wave = Math.abs(d - r.t * 220);
              if (wave < 40) intensity = Math.max(intensity, (1 - wave / 40) * (1 - r.t / 2));
            }
            glowColor = `hsla(${(k.x * 0.5 + k.y) % 360}, 85%, 62%, ${intensity * 0.8})`;
          }
          if (glowColor !== 'transparent') {
            ctx.fillStyle = glowColor;
            ctx.beginPath();
            ctx.roundRect(k.x - 3, k.y - 3, k.w + 6, k.w * 0.92 + 6, 12);
            ctx.fill();
          }
          // Key side
          ctx.fillStyle = dark ? '#17151c' : '#a8a090';
          ctx.beginPath();
          ctx.roundRect(k.x, k.y + 4, k.w, k.w * 0.92, 9);
          ctx.fill();
          // Key cap
          ctx.fillStyle = dark ? '#403c4c' : '#f7f3ea';
          ctx.beginPath();
          ctx.roundRect(k.x, k.y + py, k.w, k.w * 0.85, 9);
          ctx.fill();
          ctx.fillStyle = dark ? '#d8d2c8' : '#5c564c';
          ctx.font = `800 ${k.w * 0.34}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(k.ch === ' ' ? '␣' : k.ch, k.x + k.w / 2, k.y + py + k.w * 0.42);
        }
        ctx.textBaseline = 'alphabetic';

        ctx.fillStyle = dark ? '#8d8880' : '#7a7468';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${keystrokes} keystrokes · your real keyboard works too`, width / 2, height - 16);
      },

      pointerDown(p) {
        for (const k of keys) {
          if (p.x > k.x && p.x < k.x + k.w && p.y > k.y - 4 && p.y < k.y + k.w) {
            pressKey(k);
            return;
          }
        }
      },
      keyDown(key) {
        const upper = key.toUpperCase();
        const k = keys.find((kk) => kk.ch === (key === ' ' ? ' ' : upper));
        if (k) {
          pressKey(k);
          return true;
        }
        if (key === 'Backspace') {
          typed = typed.slice(0, -1);
          env.sound.play('key', { volume: 0.4, pitch: 0.8 });
          return true;
        }
      },
      resize() { build(); },
      reset() { build(); },
      randomize() {
        const st = ['linear', 'tactile', 'clicky', 'thock'];
        env.settings.switchType = st[Math.floor(Math.random() * st.length)];
        const lt = ['ripple', 'rainbow', 'off'];
        env.settings.lighting = lt[Math.floor(Math.random() * lt.length)];
      },
    };
  },
};

export default toy;
