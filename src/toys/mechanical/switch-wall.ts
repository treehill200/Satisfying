import type { ToyModule } from '../../types';
import { damp, rand, TAU } from '../../engines/utils';

/** Clicky Switch Wall — a panel of toggles, rockers, sliders and buttons. */

type Kind = 'toggle' | 'rocker' | 'slider' | 'button' | 'breaker' | 'knob';

interface Control {
  kind: Kind;
  x: number;
  y: number;
  value: number; // 0/1 or 0..1 for slider/knob
  anim: number;
  hue: number;
}

const toy: ToyModule = {
  settings: [
    { key: 'density', label: 'Panel density', type: 'select', default: 'medium',
      options: [
        { value: 'cozy', label: 'Cozy' },
        { value: 'medium', label: 'Medium' },
        { value: 'packed', label: 'Packed' },
      ] },
    { key: 'clickVolume', label: 'Click volume', type: 'range', min: 20, max: 100, default: 75 },
  ],
  create(env) {
    let controls: Control[] = [];
    let dragging: Control | null = null;
    let flips = 0;

    const build = () => {
      controls = [];
      const density = String(env.settings.density);
      const cell = density === 'cozy' ? 110 : density === 'medium' ? 88 : 70;
      const kinds: Kind[] = ['toggle', 'rocker', 'slider', 'button', 'breaker', 'knob'];
      const cols = Math.max(2, Math.floor((env.width - 40) / cell));
      const rows = Math.max(2, Math.floor((env.height - 60) / cell));
      const ox = (env.width - cols * cell) / 2 + cell / 2;
      const oy = (env.height - rows * cell) / 2 + cell / 2;
      let k = 0;
      for (let r = 0; r < rows; r++) {
        for (let c = 0; c < cols; c++) {
          controls.push({
            kind: kinds[k++ % kinds.length],
            x: ox + c * cell,
            y: oy + r * cell,
            value: Math.random() < 0.3 ? 1 : 0,
            anim: 0,
            hue: rand(0, 360),
          });
        }
      }
      flips = 0;
    };
    build();
    env.setCursor('pointer');

    const vol = () => Number(env.settings.clickVolume) / 100;

    const activate = (c: Control, p?: { y: number; x: number }) => {
      flips++;
      switch (c.kind) {
        case 'toggle':
          c.value = 1 - c.value;
          env.sound.play('click', { volume: vol(), pitch: c.value ? 1.15 : 0.9 });
          env.caption(c.value ? 'click on' : 'click off');
          break;
        case 'rocker':
          c.value = 1 - c.value;
          env.sound.play('clack', { volume: vol() * 0.9, pitch: 0.8 });
          env.caption('clunk');
          break;
        case 'button':
          c.anim = 1;
          c.value = 1 - c.value;
          env.sound.play('tap', { volume: vol(), pitch: 1.3 });
          env.caption('boop');
          break;
        case 'breaker':
          c.value = 1 - c.value;
          env.sound.play('snap', { volume: vol(), pitch: 0.7 });
          env.caption('CHUNK');
          env.vibrate(20);
          break;
        default:
          break;
      }
      void p;
      if (flips === 30) env.complete('Switch symphony! 🎛️');
    };

    return {
      update(dt) {
        for (const c of controls) {
          c.anim = damp(c.anim, 0, 10, dt);
        }
      },

      render() {
        const { ctx, width, height, theme } = env;
        const dark = theme === 'dark';
        // Panel
        ctx.fillStyle = dark ? '#2b2a34' : '#dfd9cd';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(90,80,70,0.14)';
        ctx.lineWidth = 2;
        ctx.strokeRect(12, 12, width - 24, height - 24);

        for (const c of controls) {
          ctx.save();
          ctx.translate(c.x, c.y);
          const on = c.value > 0.5;
          if (c.kind === 'toggle') {
            ctx.fillStyle = dark ? '#211f28' : '#c3bcae';
            ctx.beginPath();
            ctx.roundRect(-16, -26, 32, 52, 10);
            ctx.fill();
            ctx.fillStyle = on ? '#5cb87a' : dark ? '#4d4a58' : '#8d867a';
            ctx.beginPath();
            ctx.roundRect(-11, on ? -21 : 1, 22, 20, 7);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.35)';
            ctx.fillRect(-8, on ? -18 : 4, 16, 4);
          } else if (c.kind === 'rocker') {
            ctx.fillStyle = dark ? '#211f28' : '#c3bcae';
            ctx.beginPath();
            ctx.roundRect(-22, -16, 44, 32, 8);
            ctx.fill();
            ctx.save();
            ctx.rotate(on ? -0.12 : 0.12);
            ctx.fillStyle = on ? '#e8b13c' : dark ? '#55515e' : '#98917f';
            ctx.beginPath();
            ctx.roundRect(-18, -11, 36, 22, 6);
            ctx.fill();
            ctx.restore();
            if (on) {
              ctx.fillStyle = '#ffdf8a';
              ctx.beginPath();
              ctx.arc(12, -6, 3, 0, TAU);
              ctx.fill();
            }
          } else if (c.kind === 'slider') {
            ctx.fillStyle = dark ? '#211f28' : '#c3bcae';
            ctx.beginPath();
            ctx.roundRect(-6, -30, 12, 60, 6);
            ctx.fill();
            const sy = 24 - c.value * 48;
            ctx.fillStyle = `hsl(${c.hue} 55% ${dark ? 60 : 52}%)`;
            ctx.beginPath();
            ctx.roundRect(-15, sy - 7, 30, 14, 6);
            ctx.fill();
            ctx.fillStyle = 'rgba(255,255,255,0.4)';
            ctx.fillRect(-11, sy - 1.5, 22, 3);
          } else if (c.kind === 'button') {
            const press = c.anim;
            ctx.fillStyle = dark ? '#211f28' : '#c3bcae';
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, TAU);
            ctx.fill();
            ctx.fillStyle = `hsl(${c.hue} ${on ? 70 : 25}% ${on ? 58 : dark ? 42 : 62}%)`;
            ctx.beginPath();
            ctx.arc(0, press * 3, 16 - press * 2, 0, TAU);
            ctx.fill();
            if (on) {
              ctx.fillStyle = 'rgba(255,255,255,0.35)';
              ctx.beginPath();
              ctx.arc(-4, press * 3 - 4, 5, 0, TAU);
              ctx.fill();
            }
          } else if (c.kind === 'breaker') {
            ctx.fillStyle = dark ? '#26242e' : '#b5af9f';
            ctx.beginPath();
            ctx.roundRect(-18, -28, 36, 56, 6);
            ctx.fill();
            ctx.fillStyle = on ? '#e05c5c' : dark ? '#4d4a58' : '#87816f';
            ctx.beginPath();
            ctx.roundRect(-10, on ? -24 : 2, 20, 22, 4);
            ctx.fill();
            ctx.fillStyle = dark ? '#c8c2b8' : '#5c574c';
            ctx.font = '800 8px system-ui';
            ctx.textAlign = 'center';
            ctx.fillText(on ? 'ON' : 'OFF', 0, on ? 20 : -14);
          } else {
            // Knob
            ctx.fillStyle = dark ? '#211f28' : '#c3bcae';
            ctx.beginPath();
            ctx.arc(0, 0, 22, 0, TAU);
            ctx.fill();
            ctx.save();
            ctx.rotate(-2.2 + c.value * 4.4);
            ctx.fillStyle = `hsl(${c.hue} 40% ${dark ? 55 : 48}%)`;
            ctx.beginPath();
            ctx.arc(0, 0, 16, 0, TAU);
            ctx.fill();
            ctx.fillStyle = '#fff';
            ctx.fillRect(-2, -15, 4, 9);
            ctx.restore();
            // Tick marks
            ctx.strokeStyle = dark ? 'rgba(255,255,255,0.25)' : 'rgba(70,60,50,0.4)';
            for (let i = 0; i <= 8; i++) {
              const a = -2.2 + (i / 8) * 4.4 - Math.PI / 2;
              ctx.beginPath();
              ctx.moveTo(Math.cos(a) * 19, Math.sin(a) * 19);
              ctx.lineTo(Math.cos(a) * 23, Math.sin(a) * 23);
              ctx.stroke();
            }
          }
          ctx.restore();
        }

        ctx.fillStyle = dark ? '#8d8880' : '#7a7468';
        ctx.font = '700 13px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${flips} satisfying clicks`, width / 2, height - 20);
      },

      pointerDown(p) {
        for (const c of controls) {
          if (Math.abs(p.x - c.x) < 30 && Math.abs(p.y - c.y) < 34) {
            if (c.kind === 'slider' || c.kind === 'knob') {
              dragging = c;
            } else {
              activate(c, p);
            }
            return;
          }
        }
      },
      pointerMove(p) {
        if (!dragging || !p.down) return;
        const c = dragging;
        const prev = c.value;
        if (c.kind === 'slider') {
          c.value = Math.max(0, Math.min(1, (24 - (p.y - c.y)) / 48));
        } else {
          c.value = Math.max(0, Math.min(1, c.value + p.dx * 0.008 - p.dy * 0.008));
        }
        // Detented ticks
        if (Math.floor(prev * 10) !== Math.floor(c.value * 10)) {
          env.sound.play('ratchet', { volume: vol() * 0.5, pitch: 1 + c.value });
          env.caption('tick');
          env.vibrate(5);
          flips++;
        }
      },
      pointerUp() {
        dragging = null;
      },
      resize() { build(); },
      settingChanged(key) {
        if (key === 'density') build();
      },
      reset() { build(); },
      randomize() {
        build();
        for (const c of controls) c.value = Math.random() < 0.5 ? 1 : Math.random();
      },
    };
  },
};

export default toy;
